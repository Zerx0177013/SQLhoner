import { describe, expect, it } from 'vitest';
import type { Difficulte, NotionId } from '../../src/engine/index.ts';
import { DIFFICULTES, groupByNotion, loadExercises } from '../../src/engine/index.ts';
import { nodeContentSource } from '../../src/engine/node.ts';
import { sortExercises } from '../../src/store/order.ts';

const ex = (id: string, difficulte: Difficulte, notion: NotionId = '10-on-vs-where') => ({ id, difficulte, notion });

describe('sortExercises', () => {
  it('trie par notion, puis difficulté, puis id (numérique)', () => {
    const input = [
      ex('b-10', 'facile'),
      ex('a-01', 'moyen'),
      ex('a-04', 'difficile'),
      ex('a-02', 'facile'),
      ex('a-03', 'moyen'),
      ex('z-01', 'difficile', '01-inner-join'),
      ex('b-2', 'facile'),
    ];
    const copy = [...input];
    expect(sortExercises(input).map((e) => e.id)).toEqual(['z-01', 'a-02', 'b-2', 'b-10', 'a-01', 'a-03', 'a-04']);
    expect(input).toEqual(copy); // pas de modification en place
  });

  it('le vrai contenu : difficulté croissante dans chaque notion', async () => {
    const { exercises } = await loadExercises(nodeContentSource());
    for (const [notion, list] of groupByNotion(sortExercises(exercises))) {
      const ranks = list.map((e) => DIFFICULTES.indexOf(e.difficulte));
      expect(ranks, notion).toEqual([...ranks].sort((a, b) => a - b));
    }
  });
});
