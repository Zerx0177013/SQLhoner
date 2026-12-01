import { describe, expect, it } from 'vitest';
import { compareResults, normalizeValue } from '../../src/engine/compare.ts';
import type { ResultSet } from '../../src/engine/compare.ts';

const set = (columns: string[], rows: unknown[][], columnTypes?: number[]): ResultSet =>
  columnTypes ? { columns, rows, columnTypes } : { columns, rows };

const unordered = { orderMatters: false };
const ordered = { orderMatters: true };

describe('compareResults : ordre des lignes', () => {
  const expected = set(['id', 'name'], [[1, 'a'], [2, 'b'], [3, 'c']]);
  const shuffled = set(['id', 'name'], [[3, 'c'], [1, 'a'], [2, 'b']]);

  it("accepte un ordre différent quand l'ordre n'est pas important", () => {
    const r = compareResults(expected, shuffled, unordered);
    expect(r.ok).toBe(true);
    expect(r.missingRows).toEqual([]);
    expect(r.extraRows).toEqual([]);
  });

  it("refuse un ordre différent quand l'ordre est important, sans lignes manquantes ni en trop", () => {
    const r = compareResults(expected, shuffled, ordered);
    expect(r.ok).toBe(false);
    expect(r.missingRows).toEqual([]);
    expect(r.extraRows).toEqual([]);
    expect(r.orderMismatch?.index).toBe(0);
    expect(r.orderMismatch?.message).toMatch(/ORDER BY/);
  });

  it("accepte le bon ordre quand l'ordre est important", () => {
    expect(compareResults(expected, set(['id', 'name'], [[1, 'a'], [2, 'b'], [3, 'c']]), ordered).ok).toBe(true);
  });
});

describe('compareResults : doublons (multiset)', () => {
  it('compte les doublons manquants', () => {
    const r = compareResults(set(['x'], [['a'], ['a'], ['b']]), set(['x'], [['a'], ['b']]), unordered);
    expect(r.ok).toBe(false);
    expect(r.missingRows).toEqual([['a']]);
    expect(r.extraRows).toEqual([]);
  });

  it('compte les doublons en trop (ex. fan-out)', () => {
    const r = compareResults(set(['x'], [['a'], ['b']]), set(['x'], [['b'], ['a'], ['a'], ['b']]), unordered);
    expect(r.ok).toBe(false);
    expect(r.missingRows).toEqual([]);
    expect(r.extraRows).toEqual([['a'], ['b']]);
  });

  it('accepte les mêmes doublons dans un autre ordre', () => {
    expect(compareResults(set(['x'], [['a'], ['b'], ['a']]), set(['x'], [['a'], ['a'], ['b']]), unordered).ok).toBe(true);
  });

  it('signale à la fois des lignes manquantes et en trop', () => {
    const r = compareResults(set(['c', 'n'], [['A', 1], ['B', 0]]), set(['c', 'n'], [['A', 1], ['C', 2]]), unordered);
    expect(r.missingRows).toEqual([['B', 0]]);
    expect(r.extraRows).toEqual([['C', 2]]);
  });
});

describe('compareResults : NULL', () => {
  it('NULL est égal à NULL (undefined aussi)', () => {
    expect(compareResults(set(['x'], [[null]]), set(['x'], [[undefined]]), unordered).ok).toBe(true);
  });

  it("NULL n'est égal ni à 0, ni à la chaîne vide, ni à 'NULL'", () => {
    for (const v of [0, '', 'NULL', 'null']) {
      const r = compareResults(set(['x'], [[null]]), set(['x'], [[v]]), unordered);
      expect(r.ok, `NULL vs ${JSON.stringify(v)}`).toBe(false);
    }
  });

  it('un COUNT(*) à 1 au lieu de 0 est détecté', () => {
    const r = compareResults(set(['c', 'n'], [['Analyse', 0]]), set(['c', 'n'], [['Analyse', 1]]), unordered);
    expect(r.missingRows).toEqual([['Analyse', 0]]);
    expect(r.extraRows).toEqual([['Analyse', 1]]);
  });
});

describe('compareResults : nombres et numeric', () => {
  it('1 = 1.0 = "1.00" (numeric renvoyé en chaîne)', () => {
    const numeric = set(['n'], [['1.00'], ['12.50']], [1700]);
    expect(compareResults(numeric, set(['n'], [[1], [12.5]], [23]), unordered).ok).toBe(true);
    expect(compareResults(set(['n'], [[1]]), set(['n'], [[1.0]]), unordered).ok).toBe(true);
    expect(compareResults(set(['n'], [['3.10']]), set(['n'], [['3.1']]), unordered).ok).toBe(true);
  });

  it('absorbe les écarts flottants (AVG en float vs numeric)', () => {
    const r = compareResults(set(['avg'], [['3.3333333333333333']], [1700]), set(['avg'], [[10 / 3]], [701]), unordered);
    expect(r.ok).toBe(true);
  });

  it('distingue des nombres différents', () => {
    expect(compareResults(set(['n'], [['12.50']], [1700]), set(['n'], [['12.05']], [1700]), unordered).ok).toBe(false);
  });

  it('ne lit pas comme nombres deux colonnes texte ("007" ≠ "7")', () => {
    expect(compareResults(set(['code'], [['007']], [25]), set(['code'], [['7']], [25]), unordered).ok).toBe(false);
  });

  it('bigint = number', () => {
    expect(normalizeValue(12n)).toBe(normalizeValue(12));
  });
});

describe('compareResults : colonnes', () => {
  it('ignore la casse des noms de colonnes', () => {
    expect(compareResults(set(['course_title'], [['A']]), set(['COURSE_TITLE'], [['A']]), unordered).ok).toBe(true);
  });

  it('refuse un mauvais nom de colonne', () => {
    const r = compareResults(set(['course_title', 'nb_students'], [['A', 1]]), set(['title', 'nb_students'], [['A', 1]]), unordered);
    expect(r.ok).toBe(false);
    expect(r.columnMismatch?.reason).toBe('names');
    expect(r.columnMismatch?.message).toMatch(/« title » au lieu de « course_title »/);
    expect(r.missingRows).toEqual([]);
    expect(r.extraRows).toEqual([]);
  });

  it('refuse un nombre de colonnes différent', () => {
    const r = compareResults(set(['a', 'b'], [[1, 2]]), set(['a'], [[1]]), unordered);
    expect(r.ok).toBe(false);
    expect(r.columnMismatch?.reason).toBe('count');
  });

  it('refuse des colonnes dans le désordre et le dit', () => {
    const r = compareResults(set(['a', 'b'], [[1, 2]]), set(['b', 'a'], [[2, 1]]), unordered);
    expect(r.ok).toBe(false);
    expect(r.columnMismatch?.message).toMatch(/ordre attendu/);
  });
});

describe('compareResults : dates et espaces', () => {
  it('date ISO, objet Date et horodatage à minuit sont équivalents', () => {
    const expected = set(['d'], [['2026-01-15']], [1082]);
    expect(compareResults(expected, set(['d'], [[new Date('2026-01-15T00:00:00Z')]]), unordered).ok).toBe(true);
    expect(compareResults(expected, set(['d'], [['2026-01-15 00:00:00']], [1114]), unordered).ok).toBe(true);
    expect(compareResults(expected, set(['d'], [['2026-01-16']], [1082]), unordered).ok).toBe(false);
  });

  it('horodatages : espace ou T, secondes facultatives', () => {
    expect(normalizeValue('2026-01-15 10:30:00')).toBe(normalizeValue('2026-01-15T10:30'));
    expect(normalizeValue('2026-01-15 10:30:00.000')).toBe(normalizeValue(new Date('2026-01-15T10:30:00Z')));
  });

  it('ignore les espaces de fin (char(n))', () => {
    expect(compareResults(set(['l'], [['A']]), set(['l'], [['A   ']]), unordered).ok).toBe(true);
    expect(compareResults(set(['l'], [['A']]), set(['l'], [['  A']]), unordered).ok).toBe(false);
  });
});
