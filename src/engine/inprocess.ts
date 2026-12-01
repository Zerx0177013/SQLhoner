/**
 * PGlite dans le thread courant, sans worker. Plus simple mais le délai
 * maximal ne peut pas interrompre une requête (elle est seulement signalée
 * comme trop longue une fois terminée). À réserver au débogage.
 */
import type { SqlBackend } from './db.ts';
import { SqlExecutionError } from './db.ts';
import { PgliteCore, toSqlErrorInfo } from './pglite-core.ts';

export async function createInProcessBackend(): Promise<SqlBackend> {
  const core = await PgliteCore.create();
  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      throw new SqlExecutionError(toSqlErrorInfo(err));
    }
  };
  return {
    canInterrupt: false,
    exec: (sql) => wrap(() => core.exec(sql)),
    runReadOnly: (req) => wrap(() => core.runReadOnly(req)),
    terminate: () => {
      void core.close().catch(() => undefined);
    },
    close: () => core.close(),
  };
}
