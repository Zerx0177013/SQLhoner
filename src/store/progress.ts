/**
 * Progression de l'étudiant, persistée dans localStorage.
 *
 * Fonctions pures sur `ProgressState` + un petit magasin observable
 * (`progressStore`) utilisé par l'interface via `useSyncExternalStore`.
 * Tout accès au stockage est protégé par try/catch (navigation privée,
 * quota dépassé, stockage désactivé…) : en cas d'échec, la progression
 * reste simplement en mémoire.
 */

export const STORAGE_KEY = 'sqlhoner.progress.v1';

export interface ExerciseProgress {
  /** Réussi au moins une fois (Submit sur données visibles + cachées). */
  solved: boolean;
  /** Nombre de Submit. */
  attempts: number;
  /** Dernière requête saisie. */
  lastQuery?: string;
  /** Nombre d'indices débloqués (0 = aucun). */
  hintsUnlocked: number;
  /** Solution affichée à la demande (avant ou après réussite). */
  solutionRevealed: boolean;
  /** Date ISO de la première réussite. */
  solvedAt?: string;
}

export interface ProgressState {
  version: 1;
  exercises: Record<string, ExerciseProgress>;
}

/** Sous-ensemble de `Storage` utilisé (injectable dans les tests). */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const emptyProgress = (): ProgressState => ({ version: 1, exercises: {} });

export const emptyExercise = (): ExerciseProgress => ({
  solved: false,
  attempts: 0,
  hintsUnlocked: 0,
  solutionRevealed: false,
});

export function getExercise(state: ProgressState, id: string): ExerciseProgress {
  return state.exercises[id] ?? emptyExercise();
}

function update(state: ProgressState, id: string, patch: (p: ExerciseProgress) => ExerciseProgress): ProgressState {
  return { ...state, exercises: { ...state.exercises, [id]: patch(getExercise(state, id)) } };
}

/** Enregistre un Submit (réussi ou non). */
export function recordSubmit(state: ProgressState, id: string, ok: boolean, now: Date = new Date()): ProgressState {
  return update(state, id, (p) => ({
    ...p,
    attempts: p.attempts + 1,
    solved: p.solved || ok,
    ...(ok && !p.solvedAt ? { solvedAt: now.toISOString() } : {}),
  }));
}

export function saveQuery(state: ProgressState, id: string, query: string): ProgressState {
  if (getExercise(state, id).lastQuery === query) return state;
  return update(state, id, (p) => ({ ...p, lastQuery: query }));
}

/** Débloque l'indice suivant, sans dépasser `total`. */
export function unlockHint(state: ProgressState, id: string, total: number): ProgressState {
  return update(state, id, (p) => ({ ...p, hintsUnlocked: Math.min(total, p.hintsUnlocked + 1) }));
}

export function revealSolution(state: ProgressState, id: string): ProgressState {
  return update(state, id, (p) => ({ ...p, solutionRevealed: true }));
}

export interface ProgressStats {
  solved: number;
  total: number;
  /** Entre 0 et 1. */
  ratio: number;
}

export function statsFor(state: ProgressState, ids: readonly string[]): ProgressStats {
  const solved = ids.filter((id) => state.exercises[id]?.solved).length;
  return { solved, total: ids.length, ratio: ids.length === 0 ? 0 : solved / ids.length };
}

const nonNegInt = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** Valide (sans faire confiance) des données lues depuis le stockage. */
export function sanitize(data: unknown): ProgressState {
  const state = emptyProgress();
  if (typeof data !== 'object' || data === null) return state;
  const exercises = (data as { exercises?: unknown }).exercises;
  if (typeof exercises !== 'object' || exercises === null) return state;
  for (const [id, raw] of Object.entries(exercises)) {
    if (typeof raw !== 'object' || raw === null) continue;
    const r = raw as Record<string, unknown>;
    const p: ExerciseProgress = {
      solved: r.solved === true,
      attempts: nonNegInt(r.attempts),
      hintsUnlocked: nonNegInt(r.hintsUnlocked),
      solutionRevealed: r.solutionRevealed === true,
    };
    if (typeof r.lastQuery === 'string') p.lastQuery = r.lastQuery;
    if (typeof r.solvedAt === 'string') p.solvedAt = r.solvedAt;
    state.exercises[id] = p;
  }
  return state;
}

function defaultStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function loadProgress(storage: KeyValueStorage | null = defaultStorage()): ProgressState {
  if (!storage) return emptyProgress();
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text ? sanitize(JSON.parse(text)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

/** @returns `false` si l'écriture a échoué. */
export function persistProgress(state: ProgressState, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Magasin observable
// ---------------------------------------------------------------------------

export interface ProgressStore {
  get(): ProgressState;
  subscribe(listener: () => void): () => void;
  apply(change: (s: ProgressState) => ProgressState): void;
  reset(): void;
}

export function createProgressStore(storage: KeyValueStorage | null = defaultStorage()): ProgressStore {
  let state = loadProgress(storage);
  const listeners = new Set<() => void>();
  const set = (next: ProgressState) => {
    if (next === state) return;
    state = next;
    persistProgress(state, storage);
    for (const l of listeners) l();
  };
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    apply: (change) => set(change(state)),
    reset() {
      try {
        storage?.removeItem(STORAGE_KEY);
      } catch {
        // stockage indisponible : on réinitialise au moins la mémoire
      }
      set(emptyProgress());
    },
  };
}
