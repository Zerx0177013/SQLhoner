/**
 * Un test par exercice de content/exercises/, généré dynamiquement.
 *
 * Chaque test appelle `verifyExercise` (src/engine/verify.ts), la même
 * vérification que `npm run verify` : la solution passe sur les données
 * visibles et cachées, la requête piège échoue sur les données visibles,
 * et toutes les autres règles de rejet de exercise-verifier sont tenues.
 * Un nouvel exercice ajouté dans content/exercises/ est couvert sans
 * modifier ce fichier.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { loadExercises, loadLessons, NOTION_IDS } from '../src/engine/content.ts';
import { createNodeEngine } from '../src/engine/node.ts';
import { verifyExercise } from '../src/engine/verify.ts';

const engine = createNodeEngine();
afterAll(async () => {
  await engine.close();
});

// Chargement au moment de la collecte : il faut connaître les exercices pour créer les tests.
const { exercises, errors } = await loadExercises(engine.source);
const lessons = await loadLessons(engine.source);

describe('contenu des exercices', () => {
  it('tous les fichiers YAML sont valides', () => {
    expect(errors.map((e) => `${e.path} : ${e.errors.join(' ; ')}`)).toEqual([]);
  });

  it('au moins un exercice est présent', () => {
    expect(exercises.length).toBeGreaterThan(0);
  });
});

for (const notion of NOTION_IDS) {
  const inNotion = exercises.filter((e) => e.notion === notion);
  if (inNotion.length === 0) continue;

  describe(notion, () => {
    for (const exercise of inNotion) {
      it(exercise.id, async () => {
        const lesson = lessons.find((l) => l.notion === exercise.notion);
        const report = await verifyExercise(engine, exercise, lesson);

        // Messages détaillés (jeu de données, obtenu / attendu) en cas d'échec.
        const issues = report.issues.map((i) => `[${i.rule}${i.dataset ? `, ${i.dataset}` : ''}] ${i.message}`);

        // La solution passe sur les deux jeux de données.
        expect(report.solutionVisible, 'solution sur les données visibles').toMatchObject({ ok: true });
        expect(report.solutionHidden, 'solution sur les données cachées').toMatchObject({ ok: true });
        // La requête piège s'exécute et donne un résultat faux sur les données visibles.
        expect(report.trapVisible, 'requête piège sur les données visibles').toMatchObject({ ok: true });
        expect(report.trapDiffers, 'la requête piège doit échouer sur les données visibles').toBe(true);
        // Toutes les autres règles de rejet.
        expect(issues).toEqual([]);
        expect(report.ok).toBe(true);
      });
    }
  });
}
