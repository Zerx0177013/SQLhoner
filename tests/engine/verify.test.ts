/**
 * Règles de rejet du vérificateur (exercise-verifier.md), appliquées à des
 * variantes volontairement fautives de on-vs-where-01, et comportement du
 * script verify-exercises.ts.
 */
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Exercise } from '../../src/engine/content.ts';
import { loadExercises } from '../../src/engine/content.ts';
import { createNodeEngine } from '../../src/engine/node.ts';
import { announcedColumns, containsSolution, verifyExercise, withRandomTieBreak } from '../../src/engine/verify.ts';

const engine = createNodeEngine();
let base: Exercise;

beforeAll(async () => {
  const { exercises } = await loadExercises(engine.source);
  const found = exercises.find((e) => e.id === 'on-vs-where-01');
  if (!found) throw new Error('on-vs-where-01 introuvable');
  base = found;
});
afterAll(async () => {
  await engine.close();
});

const rules = async (ex: Exercise): Promise<string[]> => (await verifyExercise(engine, ex)).issues.map((i) => i.rule);

describe('verifyExercise : règles de rejet', () => {
  it('solution en erreur', async () => {
    expect(await rules({ ...base, solution: 'SELECT nope FROM courses' })).toContain('solution_error');
  });

  it('résultat vide non annoncé', async () => {
    const r = await rules({ ...base, solution: base.solution.replace('GROUP BY', 'WHERE false GROUP BY') });
    expect(r).toContain('solution_empty');
  });

  it("colonnes différentes de l'énoncé", async () => {
    expect(await rules({ ...base, solution: base.solution.replaceAll('course_title', 'title') })).toContain('columns_mismatch');
  });

  it("colonnes non annoncées dans l'énoncé", async () => {
    expect(await rules({ ...base, enonce: 'Le nombre d’inscrits par cours.' })).toContain('columns_not_announced');
  });

  it('piège identique à la solution', async () => {
    expect(await rules({ ...base, requete_piege: base.solution })).toContain('trap_same_result');
  });

  it('piège en erreur', async () => {
    expect(await rules({ ...base, requete_piege: 'SELECT FROM' })).toContain('trap_error');
  });

  it('même résultat sur les données visibles et cachées', async () => {
    const solution =
      "SELECT 'Analyse' AS course_title, 0 AS nb_students ORDER BY nb_students DESC, course_title ASC";
    expect(await rules({ ...base, solution })).toContain('hidden_same_result');
  });

  it('ordre_important sans ORDER BY', async () => {
    const solution = base.solution.replace(/ORDER BY[\s\S]*$/, '');
    expect(await rules({ ...base, solution })).toContain('order_not_deterministic');
  });

  it('ordre_important avec des égalités non départagées', async () => {
    // Plusieurs cours à 0 inscrit : trier seulement par nb_students laisse des égalités.
    const solution = base.solution.replace('ORDER BY nb_students DESC, course_title ASC', 'ORDER BY nb_students DESC');
    expect(await rules({ ...base, solution })).toContain('order_not_deterministic');
  });

  it("solution présente dans l'énoncé ou un indice (sauf le dernier)", async () => {
    expect(await rules({ ...base, enonce: `${base.enonce}\n\n\`\`\`sql\n${base.solution}\`\`\`` })).toContain('solution_leak');
    expect(await rules({ ...base, indices: [base.solution, 'dernier'] })).toContain('solution_leak');
    expect(await rules({ ...base, indices: ['premier', base.solution] })).not.toContain('solution_leak');
  });
});

describe('helpers du vérificateur', () => {
  it('ajoute random() en dernière clé de l’ORDER BY principal', () => {
    expect(withRandomTieBreak('SELECT a FROM t ORDER BY a DESC LIMIT 3;')).toBe('SELECT a FROM t ORDER BY a DESC, random() LIMIT 3;');
    expect(withRandomTieBreak('SELECT a FROM t ORDER BY a')).toBe('SELECT a FROM t ORDER BY a, random()');
    expect(withRandomTieBreak('SELECT a, rank() OVER (ORDER BY a) FROM t')).toBeUndefined();
  });

  it('lit les colonnes annoncées', () => {
    expect(announcedColumns('Bla.\n\nColonnes attendues : `course_title`, `nb_students`.\nTri : …')).toEqual([
      'course_title',
      'nb_students',
    ]);
    expect(announcedColumns('Pas de colonnes ici.')).toBeUndefined();
  });

  it("ne voit pas de fuite dans un texte qui cite seulement des noms de colonnes", () => {
    expect(containsSolution(base.solution, base.enonce)).toBe(false);
    expect(containsSolution(base.solution, 'Utilise COUNT(e.student_id) au lieu de COUNT(*).')).toBe(false);
  });
});

describe('scripts/verify-exercises.ts', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const run = promisify(execFile);
  const tsx = join(root, 'node_modules', '.bin', 'tsx');
  const script = join(root, 'scripts', 'verify-exercises.ts');

  const exec = async (args: string[], env: Record<string, string> = {}) => {
    try {
      const { stdout } = await run(tsx, [script, ...args], { cwd: root, env: { ...process.env, ...env } });
      return { code: 0, out: stdout };
    } catch (err) {
      const e = err as { code?: number; stdout?: string; stderr?: string };
      return { code: e.code ?? 1, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
    }
  };

  it('dit clairement quand aucun exercice n’existe', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'sqlhoner-empty-'));
    try {
      const r = await exec([], { SQLHONER_CONTENT_DIR: empty });
      expect(r.code).toBe(0);
      expect(r.out).toMatch(/Aucun exercice trouvé/);
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });

  it('notion sans exercice : message et code 0', async () => {
    // Contenu temporaire : les schémas et le seul exercice d'exemple, pour que
    // la notion 01 soit vide quel que soit l'avancement de content/exercises/.
    const tmp = mkdtempSync(join(tmpdir(), 'sqlhoner-notion-vide-'));
    try {
      cpSync(join(root, 'content', 'schemas'), join(tmp, 'schemas'), { recursive: true });
      cpSync(
        join(root, 'content', 'exercises', '10-on-vs-where', 'on-vs-where-01.yaml'),
        join(tmp, 'exercises', '10-on-vs-where', 'on-vs-where-01.yaml'),
      );
      const r = await exec(['01-inner-join'], { SQLHONER_CONTENT_DIR: tmp });
      expect(r.code).toBe(0);
      expect(r.out).toMatch(/Aucun exercice dans content\/exercises\/01-inner-join/);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('filtre inconnu : code 1', async () => {
    const r = await exec(['n-existe-pas']);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/Aucun exercice ni notion/);
  });

  it("vérifie l'exercice d'exemple", async () => {
    const r = await exec(['on-vs-where-01']);
    expect(r.out).toMatch(/on-vs-where-01 \| OK \(10 l\.\)\s+\| OK \(13 l\.\)\s+\| piège OK \(7 l\.\) \| OK/);
    expect(r.code).toBe(0);
  });
});
