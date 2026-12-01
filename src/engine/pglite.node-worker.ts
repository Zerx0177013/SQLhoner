/**
 * Worker Node (worker_threads) : même rôle que pglite.worker.ts, pour les
 * scripts et les tests. Exécuté directement par Node (≥ 22.18, suppression
 * des types native) : imports avec extension `.ts`, syntaxe effaçable seulement.
 */
import { parentPort } from 'node:worker_threads';
import { createWorkerHandler } from './worker-handler.ts';
import type { WorkerRequest } from './protocol.ts';

const port = parentPort;
if (!port) throw new Error('pglite.node-worker.ts doit être lancé comme worker.');

const handle = createWorkerHandler((msg) => port.postMessage(msg));
port.on('message', (req: WorkerRequest) => handle(req));
