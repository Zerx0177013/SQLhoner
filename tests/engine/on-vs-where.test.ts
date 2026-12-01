/**
 * Intégration : schéma `university` + exercice on-vs-where-01 de CLAUDE.md.
 * Résultats de référence contrôlés à l'étape 1 (README du schéma).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compareResults } from '../../src/engine/compare.ts';
import type { Exercise } from '../../src/engine/content.ts';
import { loadExercises } from '../../src/engine/content.ts';
import { createNodeEngine } from '../../src/engine/node.ts';
import type { QueryResult, QuerySuccess } from '../../src/engine/run.ts';
import { runQuery } from '../../src/engine/run.ts';
import { runExercise, submitExercise } from '../../src/engine/submit.ts';
import { verifyExercise } from '../../src/engine/verify.ts';

const engine = createNodeEngine();
let ex: Exercise;

function success(r: QueryResult): QuerySuccess {
  if (!r.ok) throw new Error(r.error);
  return r;
}

const zeros = (r: QuerySuccess): number => r.rows.filter((row) => Number(row[1]) === 0).length;

beforeAll(async () => {
  const { exercises, errors } = await loadExercises(engine.source);
  expect(errors).toEqual([]);
  const found = exercises.find((e) => e.id === 'on-vs-where-01');
  if (!found) throw new Error('on-vs-where-01 introuvable');
  ex = found;
});
afterAll(async () => {
  await engine.close();
});

describe('on-vs-where-01 sur university', () => {
  it('solution : 10 lignes dont 3 à 0 (visible), 13 dont 5 à 0 (caché)', async () => {
    const v = success(await runQuery(await engine.database('university', 'visible'), ex.solution));
    const h = success(await runQuery(await engine.database('university', 'hidden'), ex.solution));
    expect(v.columns).toEqual(['course_title', 'nb_students']);
    expect(v.rows).toHaveLength(10);
    expect(zeros(v)).toBe(3);
    expect(v.rows.filter((r) => r[1] === 0).map((r) => r[0]).sort()).toEqual([
      'Analyse', 'Intelligence artificielle', 'Probabilités',
    ]);
    expect(h.rows).toHaveLength(13);
    expect(zeros(h)).toBe(5);
  });

  it('requête piège : 7 et 8 lignes, déclarée fausse par compare', async () => {
    for (const [dataset, expectedRows] of [['visible', 7], ['hidden', 8]] as const) {
      const db = await engine.database('university', dataset);
      const sol = success(await runQuery(db, ex.solution));
      const trap = success(await runQuery(db, ex.requete_piege));
      expect(trap.rows).toHaveLength(expectedRows);
      const cmp = compareResults(sol, trap, { orderMatters: ex.ordre_important });
      expect(cmp.ok).toBe(false);
      expect(cmp.columnMismatch).toBeUndefined();
      expect(cmp.missingRows).toHaveLength(sol.rows.length - expectedRows);
      expect(cmp.extraRows).toHaveLength(0);
    }
  });

  it('Run avec la requête piège : diff lisible (3 cours à 0 manquants)', async () => {
    const r = await runExercise(engine, ex, ex.requete_piege);
    expect(r.ok).toBe(false);
    expect(r.result.ok && r.result.rows).toHaveLength(7);
    expect(r.expected.ok && r.expected.rows).toHaveLength(10);
    expect(r.comparison?.missingRows.map((row) => row[0]).sort()).toEqual([
      'Analyse', 'Intelligence artificielle', 'Probabilités',
    ]);
  });

  it('Submit avec la solution : réussi sur les deux jeux', async () => {
    const r = await submitExercise(engine, ex, ex.solution);
    expect(r.ok).toBe(true);
    expect(r.hidden).toEqual({ ok: true, missingCount: 0, extraCount: 0, columnMismatch: false, orderMismatch: false });
  });

  it('Submit avec une réponse codée en dur : échoue sur les données cachées sans exposer de ligne', async () => {
    const v = success(await runQuery(await engine.database('university', 'visible'), ex.solution));
    const values = v.rows.map(([t, n]) => `('${String(t).replace(/'/g, "''")}', ${Number(n)})`).join(', ');
    const hardcoded =
      `SELECT course_title, nb_students FROM (VALUES ${values}) AS v(course_title, nb_students) ` +
      'ORDER BY nb_students DESC, course_title ASC';
    const r = await submitExercise(engine, ex, hardcoded);
    expect(r.visible.ok).toBe(true);
    expect(r.ok).toBe(false);
    expect(r.hidden?.ok).toBe(false);
    expect((r.hidden?.missingCount ?? 0) + (r.hidden?.extraCount ?? 0)).toBeGreaterThan(0);
    // Aucune ligne cachée dans le verdict.
    expect(Object.keys(r.hidden ?? {}).sort()).toEqual(['columnMismatch', 'extraCount', 'missingCount', 'ok', 'orderMismatch']);
    expect(r.message).toMatch(/données cachées/);
  });

  it('Submit avec le bon résultat dans le mauvais ordre : échoue (ordre_important)', async () => {
    const r = await submitExercise(engine, ex, ex.solution.replace('ORDER BY nb_students DESC', 'ORDER BY nb_students ASC'));
    expect(r.ok).toBe(false);
    expect(r.visible.comparison?.orderMismatch).toBeDefined();
  });

  it('Submit avec une mauvaise colonne : échoue avec un message sur les colonnes', async () => {
    const r = await submitExercise(engine, ex, ex.solution.replaceAll('course_title', 'title'));
    expect(r.ok).toBe(false);
    expect(r.visible.comparison?.columnMismatch?.reason).toBe('names');
    expect(r.message).toMatch(/title/);
  });

  it('verifyExercise accepte l’exercice', async () => {
    const report = await verifyExercise(engine, ex);
    expect(report.issues).toEqual([]);
    expect(report.ok).toBe(true);
  });
});
