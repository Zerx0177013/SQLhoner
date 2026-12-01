/**
 * Run et Submit d'un exercice (façon LeetCode).
 *
 * - Run : requête de l'utilisateur sur les données visibles, comparée au
 *   résultat de la solution officielle sur ces mêmes données.
 * - Submit : données visibles, puis données cachées. Pour les données
 *   cachées, seul un verdict est renvoyé (réussi / échoué, nombre de lignes
 *   manquantes ou en trop), jamais les lignes elles-mêmes.
 *
 * Le résultat attendu n'est stocké nulle part : il est calculé en exécutant
 * la solution officielle sur chaque jeu de données (puis mis en cache).
 */
import type { CompareResult } from './compare.ts';
import { compareResults } from './compare.ts';
import type { Dataset, Exercise } from './content.ts';
import type { SqlEngine } from './db.ts';
import type { QueryFailure, QueryResult } from './run.ts';
import { COMPARE_MAX_ROWS, DEFAULT_MAX_ROWS, DEFAULT_TIMEOUT_MS, runQuery } from './run.ts';

/** Champs d'un exercice nécessaires à l'exécution. */
export type ExerciseForRun = Pick<Exercise, 'schema' | 'solution' | 'ordre_important'>;

export interface ExerciseRunOptions {
  timeoutMs?: number;
  /** Lignes renvoyées pour l'affichage (défaut 500). La comparaison porte sur tout le résultat. */
  maxRows?: number;
}

export interface RunExerciseResult {
  /** Requête de l'utilisateur sur les données visibles (tronquée à `maxRows` pour l'affichage). */
  result: QueryResult;
  /** Résultat attendu sur les données visibles (tronqué à `maxRows`). */
  expected: QueryResult;
  /** Diff complet ; absent si l'une des deux requêtes a échoué. */
  comparison?: CompareResult;
  /** `true` si le résultat correspond à l'attendu sur les données visibles. */
  ok: boolean;
}

/** Verdict sur les données cachées : aucune ligne n'est exposée. */
export interface HiddenVerdict {
  ok: boolean;
  missingCount: number;
  extraCount: number;
  columnMismatch: boolean;
  orderMismatch: boolean;
  /** Message d'erreur si la requête échoue sur les données cachées. */
  error?: string;
}

export interface SubmitResult {
  /** Réussi sur les deux jeux de données. */
  ok: boolean;
  /** Détail complet sur les données visibles. */
  visible: RunExerciseResult;
  /** Présent seulement si les données visibles sont réussies. */
  hidden?: HiddenVerdict;
  /** Résumé en français pour l'interface. */
  message: string;
}

const tooBig = (): QueryFailure => ({
  ok: false,
  kind: 'validation',
  error: `Le résultat dépasse ${COMPARE_MAX_ROWS} lignes : il ne peut pas être comparé. Il manque sans doute une condition de jointure.`,
});

/** Exécute une requête pour comparaison (résultat complet, ou erreur s'il est trop gros). */
async function runFull(engine: SqlEngine, schema: string, dataset: Dataset, sql: string, timeoutMs: number): Promise<QueryResult> {
  const db = await engine.database(schema, dataset);
  const res = await runQuery(db, sql, { timeoutMs, maxRows: COMPARE_MAX_ROWS });
  return res.ok && res.truncated ? tooBig() : res;
}

// Cache des résultats attendus : moteur → (schéma|jeu|solution) → résultat.
const expectedCache = new WeakMap<SqlEngine, Map<string, Promise<QueryResult>>>();

/** Résultat de la solution officielle sur un jeu de données (mis en cache). */
export function expectedResult(engine: SqlEngine, exercise: ExerciseForRun, dataset: Dataset): Promise<QueryResult> {
  let cache = expectedCache.get(engine);
  if (!cache) {
    cache = new Map();
    expectedCache.set(engine, cache);
  }
  const key = `${exercise.schema}\u0000${dataset}\u0000${exercise.solution}`;
  let p = cache.get(key);
  if (!p) {
    // Délai généreux : la solution officielle est de confiance.
    p = runFull(engine, exercise.schema, dataset, exercise.solution, Math.max(DEFAULT_TIMEOUT_MS, 10_000));
    const stored = p;
    // On ne garde pas en cache une erreur (ex. délai dépassé ponctuel).
    void p.then((r) => {
      if (!r.ok) cache.delete(key);
    });
    cache.set(key, stored);
  }
  return p;
}

function forDisplay(res: QueryResult, maxRows: number): QueryResult {
  if (!res.ok || res.rows.length <= maxRows) return res;
  return { ...res, rows: res.rows.slice(0, maxRows), truncated: true };
}

function internalError(expected: QueryFailure): QueryFailure {
  return {
    ok: false,
    kind: 'internal',
    error: `La solution officielle n'a pas pu être exécutée (${expected.error}). Signale ce problème.`,
  };
}

async function evaluate(
  engine: SqlEngine,
  exercise: ExerciseForRun,
  userSql: string,
  dataset: Dataset,
  timeoutMs: number,
): Promise<{ user: QueryResult; expected: QueryResult; comparison?: CompareResult }> {
  const expected = await expectedResult(engine, exercise, dataset);
  const user = await runFull(engine, exercise.schema, dataset, userSql, timeoutMs);
  if (!expected.ok) return { user, expected: internalError(expected) };
  if (!user.ok) return { user, expected };
  const comparison = compareResults(expected, user, { orderMatters: exercise.ordre_important });
  return { user, expected, comparison };
}

/** Bouton Run : données visibles, diff complet. */
export async function runExercise(
  engine: SqlEngine,
  exercise: ExerciseForRun,
  userSql: string,
  options: ExerciseRunOptions = {},
): Promise<RunExerciseResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;
  const { user, expected, comparison } = await evaluate(engine, exercise, userSql, 'visible', timeoutMs);
  return {
    result: forDisplay(user, maxRows),
    expected: forDisplay(expected, maxRows),
    ...(comparison ? { comparison } : {}),
    ok: comparison?.ok ?? false,
  };
}

/** Bouton Submit : données visibles puis cachées. */
export async function submitExercise(
  engine: SqlEngine,
  exercise: ExerciseForRun,
  userSql: string,
  options: ExerciseRunOptions = {},
): Promise<SubmitResult> {
  const visible = await runExercise(engine, exercise, userSql, options);
  if (!visible.ok) {
    return { ok: false, visible, message: visibleFailureMessage(visible) };
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const { user, expected, comparison } = await evaluate(engine, exercise, userSql, 'hidden', timeoutMs);
  let hidden: HiddenVerdict;
  if (!expected.ok) {
    hidden = { ok: false, missingCount: 0, extraCount: 0, columnMismatch: false, orderMismatch: false, error: expected.error };
  } else if (!user.ok) {
    hidden = { ok: false, missingCount: 0, extraCount: 0, columnMismatch: false, orderMismatch: false, error: user.error };
  } else {
    const c = comparison ?? { ok: false, missingRows: [], extraRows: [] };
    hidden = {
      ok: c.ok,
      missingCount: c.missingRows.length,
      extraCount: c.extraRows.length,
      columnMismatch: c.columnMismatch !== undefined,
      orderMismatch: c.orderMismatch !== undefined,
    };
  }
  return { ok: hidden.ok, visible, hidden, message: hiddenMessage(hidden) };
}

function visibleFailureMessage(v: RunExerciseResult): string {
  if (!v.result.ok) return `Erreur sur les données visibles : ${v.result.error}`;
  if (!v.expected.ok) return v.expected.error;
  const c = v.comparison;
  if (c?.columnMismatch) return c.columnMismatch.message;
  if (c?.orderMismatch) return c.orderMismatch.message;
  return `Résultat incorrect sur les données visibles : ${countPhrase(c?.missingRows.length ?? 0, c?.extraRows.length ?? 0)}.`;
}

function hiddenMessage(h: HiddenVerdict): string {
  if (h.ok) return 'Réussi : ta requête donne le bon résultat sur les données visibles et sur les données cachées.';
  if (h.error) return `Réussi sur les données visibles, mais erreur sur les données cachées : ${h.error}`;
  if (h.columnMismatch) return 'Réussi sur les données visibles, mais les colonnes diffèrent sur les données cachées.';
  if (h.orderMismatch) {
    return "Réussi sur les données visibles, mais l'ordre des lignes est incorrect sur les données cachées. Vérifie que ton ORDER BY départage toutes les égalités.";
  }
  return (
    `Réussi sur les données visibles, mais échec sur les données cachées : ${countPhrase(h.missingCount, h.extraCount)}. ` +
    'Ta requête dépend peut-être de valeurs précises des données visibles, ou oublie un cas limite (NULL, ligne sans correspondance, doublon…).'
  );
}

function countPhrase(missing: number, extra: number): string {
  const parts: string[] = [];
  if (missing > 0) parts.push(`${missing} ligne${missing > 1 ? 's' : ''} manquante${missing > 1 ? 's' : ''}`);
  if (extra > 0) parts.push(`${extra} ligne${extra > 1 ? 's' : ''} en trop`);
  return parts.length > 0 ? parts.join(', ') : 'résultat différent';
}
