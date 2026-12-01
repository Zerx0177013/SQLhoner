/**
 * Exécution d'une requête utilisateur : validation (une seule instruction
 * SELECT / WITH … SELECT), exécution dans une transaction READ ONLY annulée,
 * délai maximal et limite de lignes.
 */
import type { Database } from './db.ts';
import { SqlExecutionError, SqlTimeoutError } from './db.ts';
import { splitStatements, tokenize } from './lexer.ts';

export const DEFAULT_TIMEOUT_MS = 3000;
/** Lignes renvoyées pour l'affichage. */
export const DEFAULT_MAX_ROWS = 500;
/** Lignes lues au maximum pour une comparaison avec le résultat attendu. */
export const COMPARE_MAX_ROWS = 10_000;

export interface QuerySuccess {
  ok: true;
  columns: string[];
  /** OID PostgreSQL du type de chaque colonne. */
  columnTypes: number[];
  /** Au plus `maxRows` lignes. */
  rows: unknown[][];
  /** `true` si la requête produit plus de `maxRows` lignes. */
  truncated: boolean;
  durationMs: number;
}

export type QueryErrorKind = 'validation' | 'sql' | 'timeout' | 'internal';

export interface QueryFailure {
  ok: false;
  /** Message en français (validation, délai) ou message de PostgreSQL. */
  error: string;
  /** Position 1-based (en caractères) dans le texte saisi, si connue. */
  position?: number;
  kind: QueryErrorKind;
  /** Code SQLSTATE pour les erreurs `sql`. */
  code?: string;
  hint?: string;
}

export type QueryResult = QuerySuccess | QueryFailure;

export type ValidationResult =
  | { ok: true; /** Requête nettoyée (sans `;` ni commentaire final), à exécuter telle quelle. */ sql: string }
  | { ok: false; error: string; position?: number };

/** Mots qui n'ont rien à faire dans une requête de lecture. */
const FORBIDDEN: Record<string, string> = {
  INSERT: 'insérerait des lignes',
  UPDATE: 'modifierait des lignes (ou poserait un verrou FOR UPDATE)',
  DELETE: 'supprimerait des lignes',
  MERGE: 'modifierait des lignes',
  TRUNCATE: 'viderait une table',
  CREATE: 'créerait un objet',
  DROP: 'supprimerait un objet',
  ALTER: 'modifierait la structure',
  GRANT: 'modifierait des droits',
  REVOKE: 'modifierait des droits',
  COPY: 'lirait ou écrirait des fichiers',
  INTO: 'créerait une table (SELECT … INTO)',
};

/**
 * Vérifie qu'il s'agit d'une seule instruction `SELECT` ou `WITH … SELECT`.
 * Les positions renvoyées sont 1-based, comme celles de PostgreSQL.
 */
export function validateQuery(sql: string): ValidationResult {
  const tokens = tokenize(sql);
  if (tokens.length === 0) return { ok: false, error: 'La requête est vide.' };

  const statements = splitStatements(tokens);
  if (statements.length === 0) return { ok: false, error: 'La requête est vide.' };
  if (statements.length > 1) {
    const second = statements[1]?.[0];
    return {
      ok: false,
      error:
        'Une seule instruction est autorisée : la requête contient plusieurs instructions séparées par « ; ». ' +
        'Garde uniquement ton SELECT.',
      ...(second ? { position: second.start + 1 } : {}),
    };
  }

  const statement = statements[0] ?? [];
  const first = statement.find((t) => !(t.kind === 'punct' && t.text === '('));
  if (!first || (first.upper !== 'SELECT' && first.upper !== 'WITH')) {
    const word = first?.kind === 'word' ? first.upper : first?.text;
    return {
      ok: false,
      error:
        `Seules les requêtes de lecture sont autorisées : SELECT ou WITH … SELECT` +
        (word ? ` (la requête commence par « ${word} »).` : '.'),
      ...(first ? { position: first.start + 1 } : {}),
    };
  }

  for (const t of statement) {
    if (t.kind !== 'word') continue;
    const reason = FORBIDDEN[t.upper];
    if (reason) {
      return {
        ok: false,
        error: `Seules les requêtes de lecture sont autorisées : « ${t.upper} » ${reason}.`,
        position: t.start + 1,
      };
    }
  }

  const last = statement[statement.length - 1];
  return { ok: true, sql: sql.slice(0, last ? last.end : sql.length) };
}

export interface RunOptions {
  /** Délai maximal en millisecondes (défaut 3000). */
  timeoutMs?: number;
  /** Nombre maximal de lignes renvoyées (défaut 500). */
  maxRows?: number;
  /**
   * SQL de confiance exécuté avant la requête dans la même transaction
   * annulée. Réservé au vérificateur d'exercices ; jamais de saisie utilisateur.
   */
  prelude?: string;
}

/** Valide puis exécute une requête utilisateur. Ne lève jamais d'exception. */
export async function runQuery(db: Database, sql: string, options: RunOptions = {}): Promise<QueryResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;

  const validation = validateQuery(sql);
  if (!validation.ok) {
    return {
      ok: false,
      kind: 'validation',
      error: validation.error,
      ...(validation.position !== undefined ? { position: validation.position } : {}),
    };
  }

  try {
    const raw = await db.run({
      sql: validation.sql,
      maxRows: maxRows + 1,
      timeoutMs,
      ...(options.prelude ? { prelude: options.prelude } : {}),
    });
    const truncated = raw.rows.length > maxRows;
    return {
      ok: true,
      columns: raw.columns,
      columnTypes: raw.columnTypes,
      rows: truncated ? raw.rows.slice(0, maxRows) : raw.rows,
      truncated,
      durationMs: Math.round(raw.durationMs * 10) / 10,
    };
  } catch (err) {
    if (err instanceof SqlTimeoutError) return { ok: false, kind: 'timeout', error: err.message };
    if (err instanceof SqlExecutionError) {
      const { message, position, code, hint } = err.info;
      return {
        ok: false,
        kind: 'sql',
        error: message,
        ...(position !== undefined ? { position } : {}),
        ...(code ? { code } : {}),
        ...(hint ? { hint } : {}),
      };
    }
    return { ok: false, kind: 'internal', error: err instanceof Error ? err.message : String(err) };
  }
}
