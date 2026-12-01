/**
 * Logique commune aux deux workers (navigateur et Node) : reçoit une
 * requête, l'exécute sur PGlite, renvoie le résultat ou l'erreur.
 * PGlite traite une requête à la fois : les messages sont donc chaînés.
 */
import { PgliteCore, toSqlErrorInfo } from './pglite-core.ts';
import type { WorkerRequest, WorkerResponse } from './protocol.ts';

export function createWorkerHandler(post: (msg: WorkerResponse) => void): (req: WorkerRequest) => void {
  const corePromise = PgliteCore.create();
  let queue: Promise<void> = Promise.resolve();

  const handle = async (req: WorkerRequest): Promise<void> => {
    try {
      const core = await corePromise;
      switch (req.type) {
        case 'exec':
          await core.exec(req.sql);
          post({ id: req.id, ok: true, result: null });
          return;
        case 'run': {
          const result = await core.runReadOnly(req);
          post({ id: req.id, ok: true, result });
          return;
        }
        case 'close':
          await core.close();
          post({ id: req.id, ok: true, result: null });
          return;
      }
    } catch (err) {
      post({ id: req.id, ok: false, error: toSqlErrorInfo(err) });
    }
  };

  return (req) => {
    queue = queue.then(() => handle(req));
  };
}
