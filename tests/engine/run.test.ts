/**
 * Exécution réelle sur PGlite (worker Node) : délai maximal, limite de
 * lignes, garde-fous (transaction annulée, refus des écritures), erreurs.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../../src/engine/db.ts';
import { describeSchema } from '../../src/engine/db.ts';
import { createNodeEngine } from '../../src/engine/node.ts';
import { runQuery } from '../../src/engine/run.ts';

const engine = createNodeEngine();
let db: Database;

beforeAll(async () => {
  db = await engine.database('university', 'visible');
});
afterAll(async () => {
  await engine.close();
});

describe('runQuery', () => {
  it('renvoie colonnes, lignes et durée', async () => {
    const r = await runQuery(db, 'SELECT id, title FROM courses ORDER BY id LIMIT 2');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.columns).toEqual(['id', 'title']);
    expect(r.rows).toHaveLength(2);
    expect(r.truncated).toBe(false);
    expect(r.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('renvoie numeric en chaîne et date en texte ISO', async () => {
    const r = await runQuery(db, "SELECT 12.50::numeric(4,2) AS g, DATE '2026-01-15' AS d, NULL::int AS n");
    expect(r.ok && r.rows[0]).toEqual(['12.50', '2026-01-15', null]);
  });

  it('limite le nombre de lignes affichées', async () => {
    const r = await runQuery(db, 'SELECT g FROM generate_series(1, 2000) g', { maxRows: 500 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows).toHaveLength(500);
    expect(r.truncated).toBe(true);
  });

  it("lit un résultat infini par curseur sans tout calculer", async () => {
    const r = await runQuery(db, 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT i FROM n', {
      maxRows: 10,
    });
    expect(r.ok && r.rows.length).toBe(10);
    expect(r.ok && r.truncated).toBe(true);
  });

  it('renvoie une erreur SQL avec sa position dans le texte saisi', async () => {
    const sql = '  SELECT nope FROM students';
    const r = await runQuery(db, sql);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.kind).toBe('sql');
    expect(r.error).toMatch(/nope/);
    expect(r.position).toBe(sql.indexOf('nope') + 1);
  });

  it('refuse DELETE sans toucher aux données', async () => {
    const r = await runQuery(db, 'DELETE FROM enrollments');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.kind).toBe('validation');
    const count = await runQuery(db, 'SELECT count(*) FROM enrollments');
    expect(count.ok && count.rows[0]?.[0]).toBe(22);
  });

  it('refuse deux instructions', async () => {
    const r = await runQuery(db, 'SELECT 1; DROP TABLE students');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Une seule instruction/);
  });

  it('annule toujours la transaction (set_config ne persiste pas)', async () => {
    await runQuery(db, "SELECT set_config('application_name', 'pirate', false)");
    const r = await runQuery(db, "SELECT current_setting('application_name')");
    expect(r.ok && r.rows[0]?.[0]).not.toBe('pirate');
  });

  it('transaction en lecture seule : une fonction qui écrit échoue', async () => {
    // Le prélude (réservé au vérificateur) peut écrire ; la requête elle-même non.
    const r = await runQuery(db, "SELECT nextval('seq_test')", {
      prelude: 'CREATE SEQUENCE seq_test',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/read-only/);
  });

  it('décrit le schéma (tables, colonnes, clés)', async () => {
    const tables = await describeSchema(db);
    expect(tables.map((t) => t.name)).toEqual([
      'departments', 'teachers', 'students', 'courses', 'enrollments', 'exams', 'grade_bands',
    ]);
    const enrollments = tables.find((t) => t.name === 'enrollments');
    const studentId = enrollments?.columns.find((c) => c.name === 'student_id');
    expect(studentId).toMatchObject({ primaryKey: true, references: { table: 'students', column: 'id' } });
    const grade = enrollments?.columns.find((c) => c.name === 'grade');
    expect(grade).toMatchObject({ type: 'numeric(4,2)', nullable: true });
  });
});

describe('délai maximal', () => {
  it('interrompt une requête trop longue, puis la base redevient utilisable', async () => {
    const started = Date.now();
    const r = await runQuery(db, 'SELECT pg_sleep(10)', { timeoutMs: 1000 });
    const elapsed = Date.now() - started;
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.kind).toBe('timeout');
      expect(r.error).toMatch(/délai maximal de 1 s/);
    }
    expect(elapsed).toBeLessThan(3000);

    const after = await runQuery(db, 'SELECT count(*) FROM students');
    expect(after.ok && after.rows[0]?.[0]).toBe(12);
  });

  it('interrompt un produit cartésien géant', async () => {
    const r = await runQuery(
      db,
      'SELECT count(*) FROM generate_series(1, 100000) a CROSS JOIN generate_series(1, 100000) b',
      { timeoutMs: 1000 },
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.kind).toBe('timeout');
  });
});
