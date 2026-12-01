import { describe, expect, it } from 'vitest';
import { validateQuery } from '../../src/engine/run.ts';

function refused(sql: string): { error: string; position?: number } {
  const r = validateQuery(sql);
  expect(r.ok, sql).toBe(false);
  if (r.ok) throw new Error(`requête acceptée à tort : ${sql}`);
  return r;
}

describe('validateQuery : requêtes acceptées', () => {
  it.each([
    'SELECT 1',
    'select * from students;',
    '  SELECT id FROM students ;  -- commentaire final',
    'WITH t AS (SELECT 1 AS x) SELECT x FROM t',
    '(SELECT 1) UNION (SELECT 2)',
    "SELECT 'a;b' AS s, 'DELETE FROM x' AS t",
    'SELECT "delete" FROM (SELECT 1 AS "delete") q',
    'SELECT $$ DROP TABLE x; $$ AS s',
    'SELECT /* ; DELETE */ 1 -- ; DROP\n',
    'SELECT updated_at, created_at FROM (SELECT 1 AS updated_at, 2 AS created_at) q',
  ])('%s', (sql) => {
    expect(validateQuery(sql).ok).toBe(true);
  });

  it('retire le point-virgule et le commentaire final', () => {
    expect(validateQuery('SELECT 1;  -- fin')).toEqual({ ok: true, sql: 'SELECT 1' });
  });
});

describe('validateQuery : requêtes refusées', () => {
  it('refuse DELETE avec un message en français', () => {
    const r = refused('DELETE FROM students');
    expect(r.error).toMatch(/Seules les requêtes de lecture/);
    expect(r.error).toMatch(/DELETE/);
    expect(r.position).toBe(1);
  });

  it('refuse deux instructions, avec la position de la seconde', () => {
    const sql = 'SELECT 1; SELECT 2';
    const r = refused(sql);
    expect(r.error).toMatch(/Une seule instruction/);
    expect(r.position).toBe(sql.indexOf('SELECT 2') + 1);
  });

  it('refuse un SELECT suivi d’un DROP', () => {
    expect(refused('SELECT 1; DROP TABLE students').error).toMatch(/Une seule instruction/);
  });

  it.each([
    ['INSERT INTO students VALUES (1)', /INSERT/],
    ['UPDATE students SET id = 1', /UPDATE/],
    ['DROP TABLE students', /DROP/],
    ['TRUNCATE students', /TRUNCATE/],
    ['CREATE TABLE x (id int)', /CREATE/],
    ['ALTER TABLE students ADD COLUMN x int', /ALTER/],
    ['BEGIN', /BEGIN/],
    ['SET statement_timeout = 0', /SET/],
    ['COPY students TO STDOUT', /COPY/],
  ])('%s', (sql, pattern) => {
    expect(refused(sql).error).toMatch(pattern);
  });

  it('refuse une CTE qui modifie des données', () => {
    const sql = 'WITH d AS (DELETE FROM students RETURNING *) SELECT * FROM d';
    const r = refused(sql);
    expect(r.error).toMatch(/DELETE/);
    expect(r.position).toBe(sql.indexOf('DELETE') + 1);
  });

  it('refuse SELECT … INTO', () => {
    expect(refused('SELECT * INTO copy FROM students').error).toMatch(/INTO/);
  });

  it('refuse SELECT … FOR UPDATE', () => {
    expect(refused('SELECT * FROM students FOR UPDATE').error).toMatch(/UPDATE/);
  });

  it('refuse une requête vide ou faite de commentaires', () => {
    expect(refused('').error).toMatch(/vide/);
    expect(refused('  -- rien\n /* non plus */ ;').error).toMatch(/vide/);
  });
});
