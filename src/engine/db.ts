/**
 * Instances PGlite : création, chargement d'un schéma + un jeu de données,
 * exécution avec délai maximal, réinitialisation.
 *
 * Isolation entre deux exécutions : chaque requête tourne dans une
 * transaction READ ONLY toujours annulée (ROLLBACK). L'instance n'est donc
 * jamais modifiée et n'a pas besoin d'être recréée entre deux Run.
 *
 * Délai maximal : `statement_timeout` n'a aucun effet dans PGlite (pas de
 * signaux en WebAssembly, vérifié : `pg_sleep(3)` dure 3 s malgré un délai
 * de 1 s). PGlite tourne donc dans un worker ; si le délai est dépassé, le
 * worker est terminé puis recréé, et le schéma rechargé.
 */
import type { ContentSource, Dataset } from './content.ts';
import { loadDatasetSql } from './content.ts';
import type { RawResult, RunReadOnlyRequest, SqlErrorInfo } from './protocol.ts';

export type { RawResult, SqlErrorInfo } from './protocol.ts';

/** Exécuteur SQL bas niveau (worker ou PGlite dans le thread courant). */
export interface SqlBackend {
  /** SQL de confiance (chargement du schéma), plusieurs instructions possibles. */
  exec(sql: string): Promise<void>;
  /** Requête de lecture dans une transaction annulée, lue via un curseur. */
  runReadOnly(req: RunReadOnlyRequest): Promise<RawResult>;
  /** `true` si `terminate()` interrompt réellement une requête en cours. */
  readonly canInterrupt: boolean;
  /** Arrêt brutal (délai dépassé). L'instance devient inutilisable. */
  terminate(): void;
  close(): Promise<void>;
}

export type BackendFactory = () => SqlBackend | Promise<SqlBackend>;

/** Erreur SQL renvoyée par PostgreSQL. */
export class SqlExecutionError extends Error {
  readonly info: SqlErrorInfo;
  constructor(info: SqlErrorInfo) {
    super(info.message);
    this.name = 'SqlExecutionError';
    this.info = info;
  }
}

/** Délai maximal dépassé. */
export class SqlTimeoutError extends Error {
  readonly timeoutMs: number;
  constructor(timeoutMs: number) {
    super(`La requête a dépassé le délai maximal de ${formatSeconds(timeoutMs)} et a été interrompue.`);
    this.name = 'SqlTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

function formatSeconds(ms: number): string {
  const s = ms / 1000;
  return `${Number.isInteger(s) ? s : s.toFixed(1).replace('.', ',')} s`;
}

export interface DatabaseRunOptions extends RunReadOnlyRequest {
  timeoutMs: number;
}

/**
 * Une base PGlite chargée avec un schéma et un jeu de données.
 * Les appels sont sérialisés (une seule requête à la fois).
 */
export class Database {
  readonly label: string;
  private readonly factory: BackendFactory;
  private readonly initSql: string;
  private backend: Promise<SqlBackend> | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(factory: BackendFactory, initSql: string, label: string) {
    this.factory = factory;
    this.initSql = initSql;
    this.label = label;
  }

  /** Crée l'instance et exécute `initSql` (schema.sql + seed). */
  static async open(factory: BackendFactory, initSql: string, label = 'database'): Promise<Database> {
    const db = new Database(factory, initSql, label);
    await db.getBackend();
    return db;
  }

  private getBackend(): Promise<SqlBackend> {
    if (!this.backend) {
      const created = (async () => {
        const backend = await this.factory();
        try {
          await backend.exec(this.initSql);
        } catch (err) {
          backend.terminate();
          const msg = err instanceof Error ? err.message : String(err);
          throw new Error(`Chargement de « ${this.label} » impossible : ${msg}`);
        }
        return backend;
      })();
      // En cas d'échec, on retentera à l'appel suivant.
      created.catch(() => {
        if (this.backend === created) this.backend = null;
      });
      this.backend = created;
    }
    return this.backend;
  }

  private serialize<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task, task);
    this.queue = result.catch(() => undefined);
    return result;
  }

  /**
   * Exécute une requête de lecture avec délai maximal. `durationMs` mesure
   * l'exécution seule (sans l'attente d'un éventuel rechargement du worker).
   * @throws SqlExecutionError | SqlTimeoutError
   */
  run(options: DatabaseRunOptions): Promise<RawResult & { durationMs: number }> {
    return this.serialize(async () => {
      const backend = await this.getBackend();
      const { timeoutMs, ...req } = options;
      const started = now();
      if (!backend.canInterrupt) {
        const result = await backend.runReadOnly(req);
        const durationMs = now() - started;
        if (durationMs > timeoutMs) throw new SqlTimeoutError(timeoutMs);
        return { ...result, durationMs };
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SqlTimeoutError(timeoutMs)), timeoutMs);
      });
      try {
        const result = await Promise.race([backend.runReadOnly(req), timeout]);
        return { ...result, durationMs: now() - started };
      } catch (err) {
        if (err instanceof SqlTimeoutError) {
          backend.terminate();
          this.backend = null;
          // Relance immédiate en arrière-plan pour que la requête suivante soit rapide.
          this.getBackend().catch(() => undefined);
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    });
  }

  /** Recrée l'instance et recharge le schéma (rarement utile : tout est annulé). */
  reset(): Promise<void> {
    return this.serialize(async () => {
      const old = this.backend;
      this.backend = null;
      if (old) (await old.catch(() => null))?.terminate();
      await this.getBackend();
    });
  }

  close(): Promise<void> {
    return this.serialize(async () => {
      const old = this.backend;
      this.backend = null;
      const backend = old ? await old.catch(() => null) : null;
      if (backend) await backend.close().catch(() => backend.terminate());
    });
  }
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** Accès aux bases (schéma × jeu de données), créées à la demande et mises en cache. */
export class SqlEngine {
  readonly source: ContentSource;
  private readonly factory: BackendFactory;
  private readonly databases = new Map<string, Promise<Database>>();

  constructor(options: { source: ContentSource; backendFactory: BackendFactory }) {
    this.source = options.source;
    this.factory = options.backendFactory;
  }

  database(schema: string, dataset: Dataset): Promise<Database> {
    const key = `${schema}/${dataset}`;
    let db = this.databases.get(key);
    if (!db) {
      db = (async () => {
        const sql = await loadDatasetSql(this.source, schema, dataset);
        return Database.open(this.factory, sql, key);
      })();
      db.catch(() => this.databases.delete(key));
      this.databases.set(key, db);
    }
    return db;
  }

  /** Démarre le chargement à l'avance (ex. à l'ouverture d'une page d'exercice). */
  preload(schema: string, datasets: Dataset[] = ['visible']): void {
    for (const d of datasets) this.database(schema, d).catch(() => undefined);
  }

  async close(): Promise<void> {
    const all = [...this.databases.values()];
    this.databases.clear();
    await Promise.all(all.map(async (p) => (await p.catch(() => null))?.close()));
  }
}

// ---------------------------------------------------------------------------
// Description du schéma (panneau schéma, autocomplétion)
// ---------------------------------------------------------------------------

export interface ColumnDescription {
  name: string;
  /** Type PostgreSQL lisible, ex. `integer`, `numeric(4,2)`, `text`. */
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  /** Clé étrangère éventuelle. */
  references?: { table: string; column: string };
}

export interface TableDescription {
  name: string;
  columns: ColumnDescription[];
}

const DESCRIBE_SQL = `
SELECT c.relname::text AS table_name,
       a.attname::text AS column_name,
       format_type(a.atttypid, a.atttypmod) AS data_type,
       NOT a.attnotnull AS nullable,
       EXISTS (SELECT 1 FROM pg_constraint pk
               WHERE pk.conrelid = c.oid AND pk.contype = 'p'
                 AND a.attnum = ANY (pk.conkey)) AS is_pk,
       (SELECT rc.relname::text FROM pg_constraint fk
          JOIN pg_class rc ON rc.oid = fk.confrelid
         WHERE fk.conrelid = c.oid AND fk.contype = 'f'
           AND array_length(fk.conkey, 1) = 1 AND fk.conkey[1] = a.attnum
         LIMIT 1) AS ref_table,
       (SELECT ra.attname::text FROM pg_constraint fk
          JOIN pg_attribute ra ON ra.attrelid = fk.confrelid AND ra.attnum = fk.confkey[1]
         WHERE fk.conrelid = c.oid AND fk.contype = 'f'
           AND array_length(fk.conkey, 1) = 1 AND fk.conkey[1] = a.attnum
         LIMIT 1) AS ref_column
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY c.oid, a.attnum`;

/** Tables et colonnes du schéma chargé, dans l'ordre de création. */
export async function describeSchema(db: Database): Promise<TableDescription[]> {
  const raw = await db.run({ sql: DESCRIBE_SQL, maxRows: 10_000, timeoutMs: 10_000 });
  const tables: TableDescription[] = [];
  for (const row of raw.rows) {
    const [table, column, type, nullable, pk, refTable, refColumn] = row as [
      string, string, string, boolean, boolean, string | null, string | null,
    ];
    let t = tables.at(-1);
    if (!t || t.name !== table) {
      t = { name: table, columns: [] };
      tables.push(t);
    }
    const col: ColumnDescription = { name: column, type, nullable, primaryKey: pk };
    if (refTable && refColumn) col.references = { table: refTable, column: refColumn };
    t.columns.push(col);
  }
  return tables;
}
