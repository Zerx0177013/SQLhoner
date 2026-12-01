/** Ordre d'affichage des exercices : notion (programme), difficulté, puis id. */
import type { Difficulte, Exercise } from '../engine/index.ts';
import { DIFFICULTES, NOTION_IDS } from '../engine/index.ts';

const notionRank = (id: string): number => (NOTION_IDS as readonly string[]).indexOf(id);
const difficultyRank = (d: Difficulte): number => DIFFICULTES.indexOf(d);

export function compareExercises(
  a: Pick<Exercise, 'notion' | 'difficulte' | 'id'>,
  b: Pick<Exercise, 'notion' | 'difficulte' | 'id'>,
): number {
  return (
    notionRank(a.notion) - notionRank(b.notion) ||
    difficultyRank(a.difficulte) - difficultyRank(b.difficulte) ||
    a.id.localeCompare(b.id, 'en', { numeric: true })
  );
}

/** Copie triée (ne modifie pas le tableau reçu). */
export function sortExercises<T extends Pick<Exercise, 'notion' | 'difficulte' | 'id'>>(exercises: readonly T[]): T[] {
  return [...exercises].sort(compareExercises);
}
