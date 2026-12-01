/**
 * Vérification d'un exercice (règles de rejet de
 * `.claude/agents/exercise-verifier.md`). Utilise exactement `runQuery`
 * (run.ts) et `compareResults` (compare.ts), comme le site.
 * Utilisé par `scripts/verify-exercises.ts` et par les tests Vitest.
 */
import { compareResults } from './compare.ts';
import type { Dataset, Exercise, Lesson } from './content.ts';
import type { Database, SqlEngine } from './db.ts';
import { describeSchema } from './db.ts';
import { hasTopLevelOrderBy, splitStatements, tokenize } from './lexer.ts';
import type { QueryResult, QuerySuccess } from './run.ts';
import { COMPARE_MAX_ROWS, runQuery } from './run.ts';

/** Délai pour les requêtes officielles (plus large que pour l'utilisateur). */
const VERIFY_TIMEOUT_MS = 10_000;

export interface VerifyIssue {
  /** Règle enfreinte (identifiant stable). */
  rule:
    | 'solution_error'
    | 'solution_empty'
    | 'columns_mismatch'
    | 'columns_not_announced'
    | 'trap_error'
    | 'trap_same_result'
    | 'hidden_same_result'
    | 'order_not_deterministic'
    | 'solution_leak'
    | 'result_too_big';
  /** Explication en français : jeu de données, requête, obtenu / attendu. */
  message: string;
  dataset?: Dataset;
}

export interface QuerySummary {
  ok: boolean;
  rowCount?: number;
  columns?: string[];
  error?: string;
}

export interface VerifyReport {
  id: string;
  notion: string;
  solutionVisible: QuerySummary;
  solutionHidden: QuerySummary;
  trapVisible: QuerySummary;
  /** `true` si la requête piège donne un résultat différent de la solution sur les données visibles. */
  trapDiffers: boolean;
  issues: VerifyIssue[];
  ok: boolean;
}

function summarize(r: QueryResult): QuerySummary {
  return r.ok ? { ok: true, rowCount: r.rows.length, columns: r.columns } : { ok: false, error: r.error };
}

async function runFull(db: Database, sql: string, prelude?: string): Promise<QueryResult> {
  const res = await runQuery(db, sql, {
    timeoutMs: VERIFY_TIMEOUT_MS,
    maxRows: COMPARE_MAX_ROWS,
    ...(prelude ? { prelude } : {}),
  });
  return res;
}

/** Colonnes annoncées dans l'énoncé : ligne « Colonnes attendues : `a`, `b`. » */
export function announcedColumns(enonce: string): string[] | undefined {
  // Les colonnes sont les identifiants entre accents graves sur la même ligne.
  const m = /colonnes?\s+attendues?\s*:([^\n]*)/i.exec(enonce);
  if (!m?.[1]) return undefined;
  const cols = [...m[1].matchAll(/`([^`]+)`/g)].map((x) => (x[1] ?? '').trim()).filter(Boolean);
  return cols.length > 0 ? cols : undefined;
}

/** L'énoncé annonce-t-il explicitement un résultat vide ? */
export function announcesEmptyResult(enonce: string): boolean {
  return /r[ée]sultat[^.\n]*\bvide\b|aucune ligne|0 ligne/i.test(enonce);
}

/**
 * Plus longue suite de tokens consécutifs de `solution` présente telle quelle
 * dans `text` (mots-clés insensibles à la casse, commentaires ignorés).
 */
export function longestSharedRun(solution: string, text: string): { length: number; solutionTokens: number } {
  const a = tokenize(solution).filter((t) => t.text !== ';').map((t) => t.upper);
  const b = tokenize(text).map((t) => t.upper);
  let best = 0;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        const v = (prev[j - 1] ?? 0) + 1;
        cur[j] = v;
        if (v > best) best = v;
      }
    }
    prev = cur;
  }
  return { length: best, solutionTokens: a.length };
}

/** Vrai si `text` contient l'essentiel de la solution (≥ 60 % de ses tokens d'un seul tenant, au moins 8). */
export function containsSolution(solution: string, text: string): boolean {
  const { length, solutionTokens } = longestSharedRun(solution, text);
  if (solutionTokens === 0) return false;
  return length >= Math.max(8, Math.ceil(solutionTokens * 0.6)) || length === solutionTokens;
}

/**
 * SQL de confiance qui réécrit chaque table dans un autre ordre physique,
 * pour révéler un ORDER BY qui ne départage pas toutes les égalités.
 */
function reversePrelude(tables: string[]): string {
  const parts = ['SET LOCAL session_replication_role = replica;'];
  for (const t of tables) {
    const q = `"${t.replace(/"/g, '""')}"`;
    const tmp = `"_sqlhoner_${t.replace(/"/g, '""')}"`;
    parts.push(
      `CREATE TEMP TABLE ${tmp} ON COMMIT DROP AS SELECT * FROM ${q};`,
      `DELETE FROM ${q};`,
      `INSERT INTO ${q} SELECT * FROM ${tmp} ORDER BY ctid DESC;`,
    );
  }
  return parts.join('\n');
}

/**
 * Ajoute `, random()` comme dernière clé de l'ORDER BY principal : si l'ordre
 * du résultat change, c'est que des lignes sont à égalité sur toutes les clés.
 * Renvoie `undefined` si la requête n'a pas d'ORDER BY principal.
 */
export function withRandomTieBreak(sql: string): string | undefined {
  const statement = splitStatements(tokenize(sql))[0] ?? [];
  let orderIdx = -1;
  for (let k = 0; k + 1 < statement.length; k++) {
    const t = statement[k];
    if (t && t.depth === 0 && t.upper === 'ORDER' && statement[k + 1]?.upper === 'BY') orderIdx = k;
  }
  if (orderIdx === -1) return undefined;
  const stop = statement.slice(orderIdx + 2).find(
    (t) => t.depth === 0 && ['LIMIT', 'OFFSET', 'FETCH', 'FOR'].includes(t.upper),
  );
  const last = statement[statement.length - 1];
  const insertAt = stop ? stop.start : (last?.end ?? sql.length);
  return `${sql.slice(0, insertAt).trimEnd()}, random() ${sql.slice(insertAt)}`.trimEnd();
}

const tableCache = new WeakMap<Database, Promise<string[]>>();
function tablesOf(db: Database): Promise<string[]> {
  let p = tableCache.get(db);
  if (!p) {
    p = describeSchema(db).then((ts) => ts.map((t) => t.name));
    tableCache.set(db, p);
  }
  return p;
}

function rowsPreview(r: QuerySuccess, max = 5): string {
  const head = r.rows.slice(0, max).map((row) => JSON.stringify(row)).join(', ');
  return `${r.rows.length} ligne(s)${r.rows.length > 0 ? ` : ${head}${r.rows.length > max ? ', …' : ''}` : ''}`;
}

/** Vérifie un exercice sur les deux jeux de données. */
export async function verifyExercise(engine: SqlEngine, exercise: Exercise, lesson?: Lesson): Promise<VerifyReport> {
  const issues: VerifyIssue[] = [];
  const dbV = await engine.database(exercise.schema, 'visible');
  const dbH = await engine.database(exercise.schema, 'hidden');

  const solV = await runFull(dbV, exercise.solution);
  const solH = await runFull(dbH, exercise.solution);
  const trapV = await runFull(dbV, exercise.requete_piege);

  // 1. La solution s'exécute sur les deux jeux.
  for (const [dataset, r] of [['visible', solV], ['hidden', solH]] as const) {
    if (!r.ok) {
      issues.push({
        rule: 'solution_error',
        dataset,
        message: `La solution provoque une erreur sur les données ${dataset === 'visible' ? 'visibles' : 'cachées'} : ${r.error}`,
      });
    } else if (r.truncated) {
      issues.push({ rule: 'result_too_big', dataset, message: `La solution renvoie plus de ${COMPARE_MAX_ROWS} lignes.` });
    }
  }

  // 2. Résultat vide non annoncé.
  if (!announcesEmptyResult(exercise.enonce)) {
    for (const [dataset, r] of [['visible', solV], ['hidden', solH]] as const) {
      if (r.ok && r.rows.length === 0) {
        issues.push({
          rule: 'solution_empty',
          dataset,
          message: `La solution renvoie 0 ligne sur les données ${dataset === 'visible' ? 'visibles' : 'cachées'}, alors que l'énoncé n'annonce pas de résultat vide.`,
        });
      }
    }
  }

  // 3. Colonnes annoncées dans l'énoncé.
  const announced = announcedColumns(exercise.enonce);
  if (!announced) {
    issues.push({
      rule: 'columns_not_announced',
      message: "L'énoncé n'annonce pas les colonnes de sortie (ligne attendue : « Colonnes attendues : `a`, `b`. »).",
    });
  } else if (solV.ok) {
    const cmp = compareResults({ columns: announced, rows: [] }, { columns: solV.columns, rows: [] }, { orderMatters: false });
    if (cmp.columnMismatch) {
      issues.push({
        rule: 'columns_mismatch',
        dataset: 'visible',
        message: `Colonnes de la solution (${solV.columns.join(', ')}) différentes de celles de l'énoncé (${announced.join(', ')}).`,
      });
    }
  }

  // 4. La requête piège doit s'exécuter et donner un résultat faux sur les données visibles.
  let trapDiffers = false;
  if (!trapV.ok) {
    issues.push({
      rule: 'trap_error',
      dataset: 'visible',
      message: `La requête piège provoque une erreur SQL au lieu d'un résultat faux : ${trapV.error}`,
    });
  } else if (solV.ok) {
    const cmp = compareResults(solV, trapV, { orderMatters: exercise.ordre_important });
    trapDiffers = !cmp.ok;
    if (cmp.ok) {
      issues.push({
        rule: 'trap_same_result',
        dataset: 'visible',
        message: `La requête piège donne le même résultat que la solution sur les données visibles (${rowsPreview(trapV)}) : le piège ne piège rien.`,
      });
    }
  }

  // 5. Les données cachées doivent donner un autre résultat.
  if (solV.ok && solH.ok) {
    const cmp = compareResults(solV, solH, { orderMatters: exercise.ordre_important });
    if (cmp.ok) {
      issues.push({
        rule: 'hidden_same_result',
        dataset: 'hidden',
        message: `La solution donne le même résultat sur les données visibles et cachées (${rowsPreview(solV)}) : une réponse codée en dur passerait.`,
      });
    }
  }

  // 6. ordre_important : ORDER BY présent et déterministe.
  if (exercise.ordre_important) {
    const statement = splitStatements(tokenize(exercise.solution))[0] ?? [];
    if (!hasTopLevelOrderBy(statement)) {
      issues.push({
        rule: 'order_not_deterministic',
        message: "ordre_important: true mais la solution n'a pas d'ORDER BY principal.",
      });
    } else {
      const shuffled = withRandomTieBreak(exercise.solution);
      outer: for (const [dataset, db, base] of [['visible', dbV, solV], ['hidden', dbH, solH]] as const) {
        if (!base.ok) continue;
        const tables = await tablesOf(db);
        // a) départage aléatoire des égalités (plusieurs graines), b) ordre physique inversé.
        const variants: { sql: string; prelude: string }[] = [];
        if (shuffled) {
          for (const seed of [0.11, 0.42, 0.73, -0.5]) variants.push({ sql: shuffled, prelude: `SELECT setseed(${seed});` });
        }
        variants.push({ sql: exercise.solution, prelude: reversePrelude(tables) });
        for (const v of variants) {
          const alt = await runFull(db, v.sql, v.prelude);
          if (!alt.ok) continue;
          const cmp = compareResults(base, alt, { orderMatters: true });
          if (!cmp.ok) {
            const where = cmp.orderMismatch
              ? ` (ligne ${cmp.orderMismatch.index + 1} : ${JSON.stringify(cmp.orderMismatch.expectedRow)} ou ${JSON.stringify(cmp.orderMismatch.actualRow)})`
              : '';
            issues.push({
              rule: 'order_not_deterministic',
              dataset,
              message:
                `ordre_important: true mais l'ORDER BY de la solution ne départage pas toutes les égalités ` +
                `sur les données ${dataset === 'visible' ? 'visibles' : 'cachées'}${where}. Ajoute une clé de tri.`,
            });
            break outer;
          }
        }
      }
    }
  }

  // 7. La solution ne doit apparaître ni dans l'énoncé, ni dans les indices (sauf le dernier), ni dans la leçon.
  const places: [string, string][] = [['énoncé', exercise.enonce]];
  exercise.indices.slice(0, -1).forEach((h, i) => places.push([`indice ${i + 1}`, h]));
  if (lesson) places.push([`leçon ${lesson.notion}`, lesson.markdown]);
  for (const [where, text] of places) {
    if (containsSolution(exercise.solution, text)) {
      issues.push({ rule: 'solution_leak', message: `La solution apparaît (presque) telle quelle dans : ${where}.` });
    }
  }

  return {
    id: exercise.id,
    notion: exercise.notion,
    solutionVisible: summarize(solV),
    solutionHidden: summarize(solH),
    trapVisible: summarize(trapV),
    trapDiffers,
    issues,
    ok: issues.length === 0,
  };
}
