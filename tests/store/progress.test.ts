import { describe, expect, it } from 'vitest';
import { computeJoin, SCENARIOS } from '../../src/components/joinViz/model.ts';
import type { KeyValueStorage } from '../../src/store/progress.ts';
import {
  STORAGE_KEY,
  createProgressStore,
  emptyProgress,
  getExercise,
  loadProgress,
  persistProgress,
  recordSubmit,
  revealSolution,
  sanitize,
  saveQuery,
  statsFor,
  unlockHint,
} from '../../src/store/progress.ts';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const throwing: KeyValueStorage = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
  removeItem: () => {
    throw new Error('SecurityError');
  },
};

describe('progress : fonctions pures', () => {
  it('compte les tentatives et garde la réussite', () => {
    let s = emptyProgress();
    s = recordSubmit(s, 'ex-1', false);
    s = recordSubmit(s, 'ex-1', true, new Date('2026-01-02T03:04:05Z'));
    s = recordSubmit(s, 'ex-1', false);
    const p = getExercise(s, 'ex-1');
    expect(p.attempts).toBe(3);
    expect(p.solved).toBe(true);
    expect(p.solvedAt).toBe('2026-01-02T03:04:05.000Z');
  });

  it('ne modifie pas l’état d’origine', () => {
    const s = emptyProgress();
    const s2 = saveQuery(s, 'ex-1', 'SELECT 1');
    expect(s.exercises).toEqual({});
    expect(getExercise(s2, 'ex-1').lastQuery).toBe('SELECT 1');
    expect(saveQuery(s2, 'ex-1', 'SELECT 1')).toBe(s2);
  });

  it('débloque les indices un par un sans dépasser le total', () => {
    let s = emptyProgress();
    for (let i = 0; i < 5; i++) s = unlockHint(s, 'ex-1', 3);
    expect(getExercise(s, 'ex-1').hintsUnlocked).toBe(3);
  });

  it('mémorise la solution affichée et calcule les statistiques', () => {
    let s = revealSolution(emptyProgress(), 'a');
    s = recordSubmit(s, 'b', true);
    expect(getExercise(s, 'a').solutionRevealed).toBe(true);
    expect(statsFor(s, ['a', 'b', 'c'])).toEqual({ solved: 1, total: 3, ratio: 1 / 3 });
    expect(statsFor(s, []).ratio).toBe(0);
  });

  it('nettoie des données corrompues', () => {
    expect(sanitize(null)).toEqual(emptyProgress());
    expect(sanitize({ exercises: 'x' })).toEqual(emptyProgress());
    const s = sanitize({ exercises: { a: { solved: 'oui', attempts: -4, hintsUnlocked: 2.7, lastQuery: 12 }, b: null } });
    expect(s.exercises).toEqual({ a: { solved: false, attempts: 0, hintsUnlocked: 2, solutionRevealed: false } });
  });
});

describe('progress : stockage', () => {
  it('fait un aller-retour par le stockage', () => {
    const st = memoryStorage();
    const s = recordSubmit(saveQuery(emptyProgress(), 'ex-1', 'SELECT 1'), 'ex-1', true);
    expect(persistProgress(s, st)).toBe(true);
    expect(loadProgress(st)).toEqual(s);
  });

  it('résiste au JSON invalide et au stockage indisponible', () => {
    const st = memoryStorage();
    st.data.set(STORAGE_KEY, '{pas du json');
    expect(loadProgress(st)).toEqual(emptyProgress());
    expect(loadProgress(throwing)).toEqual(emptyProgress());
    expect(loadProgress(null)).toEqual(emptyProgress());
    expect(persistProgress(emptyProgress(), throwing)).toBe(false);
  });

  it('le magasin notifie, persiste et se réinitialise', () => {
    const st = memoryStorage();
    const store = createProgressStore(st);
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.apply((s) => recordSubmit(s, 'ex-1', true));
    expect(calls).toBe(1);
    expect(JSON.parse(st.data.get(STORAGE_KEY) ?? '{}').exercises['ex-1'].solved).toBe(true);
    store.apply((s) => s); // pas de changement : pas de notification
    expect(calls).toBe(1);
    store.reset();
    expect(store.get()).toEqual(emptyProgress());
    unsubscribe();
    store.apply((s) => recordSubmit(s, 'ex-2', false));
    expect(calls).toBe(2);
    expect(createProgressStore(st).get().exercises['ex-2']?.attempts).toBe(1);
  });

  it('fonctionne en mémoire si le stockage lève des exceptions', () => {
    const store = createProgressStore(throwing);
    store.apply((s) => unlockHint(s, 'ex-1', 3));
    expect(getExercise(store.get(), 'ex-1').hintsUnlocked).toBe(1);
    expect(() => store.reset()).not.toThrow();
  });
});

describe('visualisation des jointures', () => {
  const run = (id: string) => {
    const s = SCENARIOS.find((x) => x.id === id);
    if (!s) throw new Error(id);
    return computeJoin(s);
  };

  it('INNER / LEFT / RIGHT / FULL donnent le bon nombre de lignes', () => {
    expect(run('inner').rows).toHaveLength(3);
    expect(run('left').rows).toHaveLength(4);
    expect(run('right').rows).toHaveLength(4);
    expect(run('full').rows).toHaveLength(5);
    expect(run('inner').leftKept).toEqual([true, true, false]);
    expect(run('inner').rightKept).toEqual([true, true, true, false]);
  });

  it('anti, semi, cross, auto-jointure et non-équi', () => {
    expect(run('anti').rows.map((r) => r.cells[1])).toEqual(['Zola']);
    expect(run('semi').rows.map((r) => r.cells[1])).toEqual(['Hugo', 'Sand']);
    expect(run('cross').rows).toHaveLength(6);
    expect(run('self').rows).toHaveLength(3);
    const ne = run('nonequi');
    expect(ne.rows.find((r) => r.cells[0] === 4)?.ri).toBeNull();
  });
});
