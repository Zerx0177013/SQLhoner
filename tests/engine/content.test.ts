import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { loadDatasetSql, loadExercises, loadLessons, memoryContentSource, NOTION_IDS, parseExercise } from '../../src/engine/content.ts';

const examplePath = 'exercises/10-on-vs-where/on-vs-where-01.yaml';
const exampleText = readFileSync(new URL(`../../content/${examplePath}`, import.meta.url), 'utf8');
const example = (() => {
  const r = parseExercise(exampleText, examplePath);
  if (!r.ok) throw new Error(r.errors.join('\n'));
  return r.exercise;
})();

describe('parseExercise', () => {
  it("valide l'exemple de CLAUDE.md", () => {
    expect(example.id).toBe('on-vs-where-01');
    expect(example.notion).toBe('10-on-vs-where');
    expect(example.difficulte).toBe('moyen');
    expect(example.ordre_important).toBe(true);
    expect(example.indices).toHaveLength(3);
  });

  it('connaît les 14 notions du programme', () => {
    expect(NOTION_IDS).toHaveLength(14);
    expect(NOTION_IDS[0]).toBe('01-inner-join');
    expect(NOTION_IDS[13]).toBe('14-combined');
  });

  it('refuse une notion hors programme', () => {
    const r = parseExercise(stringify({ ...example, notion: '15-bonus' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join()).toMatch(/notion/);
  });

  it('refuse une clé inconnue (ex. accentuée) et une clé manquante', () => {
    const { requete_piege: _omit, ...rest } = example;
    const r = parseExercise(stringify({ ...rest, difficulté: 'moyen' }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const all = r.errors.join('\n');
      expect(all).toMatch(/requete_piege/);
      expect(all).toMatch(/difficulté/);
    }
  });

  it('refuse une difficulté inconnue et un ordre_important non booléen', () => {
    const r = parseExercise(stringify({ ...example, difficulte: 'expert', ordre_important: 'oui' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(2);
  });

  it("vérifie que l'id et la notion correspondent au chemin", () => {
    const r = parseExercise(exampleText, 'exercises/01-inner-join/autre-id.yaml');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(2);
  });

  it('signale un YAML invalide', () => {
    const r = parseExercise('id: [oups');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/YAML invalide/);
  });
});

describe('loadExercises / loadLessons / loadDatasetSql', () => {
  const source = memoryContentSource({
    'schemas/university/schema.sql': 'CREATE TABLE t (id int);',
    'schemas/university/seed.sql': 'INSERT INTO t VALUES (1);',
    'schemas/university/seed_hidden.sql': 'INSERT INTO t VALUES (2);',
    [examplePath]: exampleText,
    'exercises/01-inner-join/bad.yaml': 'id: bad\n',
    'exercises/01-inner-join/shop-01.yaml': stringify({ ...example, id: 'shop-01', notion: '01-inner-join', schema: 'cinema' }),
    'lessons/10-on-vs-where.md': '# ON ou WHERE ?\n\nTexte.',
    'lessons/notes.md': '# Hors programme',
  });

  it('sépare exercices valides et fichiers rejetés', async () => {
    const { exercises, errors } = await loadExercises(source);
    expect(exercises.map((e) => e.id)).toEqual(['on-vs-where-01']);
    expect(errors.map((e) => e.path).sort()).toEqual([
      'exercises/01-inner-join/bad.yaml',
      'exercises/01-inner-join/shop-01.yaml',
    ]);
    expect(errors.find((e) => e.path.endsWith('shop-01.yaml'))?.errors.join()).toMatch(/cinema/);
  });

  it('charge les leçons des notions du programme', async () => {
    const lessons = await loadLessons(source);
    expect(lessons).toEqual([{ notion: '10-on-vs-where', titre: 'ON ou WHERE ?', markdown: '# ON ou WHERE ?\n\nTexte.' }]);
  });

  it('assemble schema.sql + un seul seed', async () => {
    const visible = await loadDatasetSql(source, 'university', 'visible');
    expect(visible).toContain('VALUES (1)');
    expect(visible).not.toContain('VALUES (2)');
    const hidden = await loadDatasetSql(source, 'university', 'hidden');
    expect(hidden).toContain('VALUES (2)');
    expect(hidden).not.toContain('VALUES (1)');
    await expect(loadDatasetSql(source, 'cinema', 'visible')).rejects.toThrow(/cinema/);
  });
});
