/**
 * Accès direct à PGlite. Ce module est chargé dans le worker (navigateur ou
 * Node) ; il peut aussi être utilisé dans le thread courant via
 * `createInProcessBackend` (sans délai maximal possible, voir db.ts).
 *
 * Imports avec extension `.ts` : le worker Node est exécuté par Node
 * lui-même (suppression des types native), sans bundler.
 */
import { PGlite, types } from '@electric-sql/pglite';
import type { RawResult, RunReadOnlyRequest, SqlErrorInfo } from './protocol.ts';

/** Nom du curseur utilisé pour lire le résultat par paquets. */
const CURSOR = 'sqlhoner_cursor';
/** Préfixe ajouté devant la requête utilisateur (sert à recaler la position des erreurs). */
export const DECLARE_PREFIX = `DECLARE ${CURSOR} NO SCROLL CURSOR FOR `;

const keepRaw = (value: string): string => value;

/**
 * Les dates et horodatages sont gardés sous leur forme texte PostgreSQL
 * (`2026-01-15`, `2026-01-15 10:00:00`) : affichage fidèle, pas de décalage
 * de fuseau, valeurs clonables entre threads.
 */
const PARSERS = {
  [types.DATE]: keepRaw,
  [types.TIMESTAMP]: keepRaw,
  [types.TIMESTAMPTZ]: keepRaw,
  [types.TIME]: keepRaw,
  [types.TIMETZ]: keepRaw,
  [types.INTERVAL]: keepRaw,
};

const ignoreNotice = (): void => {};

export class PgliteCore {
  private readonly pg: PGlite;

  private constructor(pg: PGlite) {
    this.pg = pg;
  }

  static async create(): Promise<PgliteCore> {
    const pg = await PGlite.create({ parsers: PARSERS });
    return new PgliteCore(pg);
  }

  /** SQL de confiance, plusieurs instructions possibles. Les NOTICE sont ignorés. */
  async exec(sql: string): Promise<void> {
    await this.pg.exec(sql, { onNotice: ignoreNotice });
  }

  /**
   * Exécute une requête de lecture dans une transaction toujours annulée.
   * La requête passe par un curseur : PostgreSQL refuse alors lui-même tout
   * ce qui n'est pas un SELECT (CTE modifiante, SELECT INTO…), et on ne lit
   * que `maxRows` lignes, même si la requête en produirait une infinité.
   */
  async runReadOnly(req: RunReadOnlyRequest): Promise<RawResult> {
    const { pg } = this;
    if (pg.isInTransaction()) await pg.exec('ROLLBACK', { onNotice: ignoreNotice });
    try {
      await pg.exec('BEGIN', { onNotice: ignoreNotice });
      if (req.prelude) await pg.exec(req.prelude, { onNotice: ignoreNotice });
      await pg.exec('SET TRANSACTION READ ONLY', { onNotice: ignoreNotice });
      try {
        await pg.query(DECLARE_PREFIX + req.sql, [], { onNotice: ignoreNotice });
      } catch (err) {
        // Recale la position sur le texte de l'utilisateur.
        const info = toSqlErrorInfo(err);
        if (info.position !== undefined) {
          const shifted = info.position - DECLARE_PREFIX.length;
          if (shifted >= 1) info.position = shifted;
          else delete info.position;
        }
        throw new CoreSqlError(info);
      }
      const res = await pg.query<unknown[]>(`FETCH FORWARD ${Math.max(0, Math.floor(req.maxRows))} FROM ${CURSOR}`, [], {
        rowMode: 'array',
        onNotice: ignoreNotice,
      });
      return {
        columns: res.fields.map((f) => f.name),
        columnTypes: res.fields.map((f) => f.dataTypeID),
        rows: res.rows.map((row) => row.map(toCloneable)),
      };
    } finally {
      await pg.exec('ROLLBACK', { onNotice: ignoreNotice });
    }
  }

  async close(): Promise<void> {
    await this.pg.close();
  }
}

/** Erreur portant un `SqlErrorInfo` déjà normalisé. */
export class CoreSqlError extends Error {
  readonly info: SqlErrorInfo;
  constructor(info: SqlErrorInfo) {
    super(info.message);
    this.info = info;
  }
}

/** Convertit n'importe quelle erreur (DatabaseError de PGlite…) en objet sérialisable. */
export function toSqlErrorInfo(err: unknown): SqlErrorInfo {
  if (err instanceof CoreSqlError) return { ...err.info };
  if (typeof err === 'object' && err !== null) {
    const e = err as { message?: unknown; code?: unknown; position?: unknown; detail?: unknown; hint?: unknown };
    const info: SqlErrorInfo = { message: typeof e.message === 'string' ? e.message : String(err) };
    if (typeof e.code === 'string') info.code = e.code;
    const pos = typeof e.position === 'string' ? Number.parseInt(e.position, 10) : e.position;
    if (typeof pos === 'number' && Number.isFinite(pos)) info.position = pos;
    if (typeof e.detail === 'string') info.detail = e.detail;
    if (typeof e.hint === 'string') info.hint = e.hint;
    return info;
  }
  return { message: String(err) };
}

/** Rend une valeur transmissible par postMessage et stable pour la comparaison. */
function toCloneable(value: unknown): unknown {
  if (typeof value === 'bigint') {
    const n = Number(value);
    return Number.isSafeInteger(n) ? n : value.toString();
  }
  if (value instanceof Uint8Array) {
    return '\\x' + Array.from(value, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return value;
}
