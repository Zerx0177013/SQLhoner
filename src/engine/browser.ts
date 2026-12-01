/**
 * Point d'entrée navigateur : PGlite dans un Web Worker, contenu embarqué
 * par Vite (`import.meta.glob`, `?raw`). Ne pas importer depuis Node.
 */
import type { ContentSource } from './content.ts';
import { memoryContentSource } from './content.ts';
import type { SqlBackend } from './db.ts';
import { SqlEngine } from './db.ts';
import type { WorkerResponse } from './protocol.ts';
import { WorkerBackend } from './worker-client.ts';

const rawFiles = import.meta.glob<string>('/content/**/*.{sql,yaml,yml,md}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Tout `content/`, embarqué dans le bundle (chemins relatifs à `content/`). */
export const browserContentSource: ContentSource = memoryContentSource(
  Object.fromEntries(Object.entries(rawFiles).map(([path, text]) => [path.replace(/^\/content\//, ''), text])),
);

/** Lance PGlite dans un Web Worker (interruptible en cas de délai dépassé). */
export function createBrowserWorkerBackend(): SqlBackend {
  const worker = new Worker(new URL('./pglite.worker.ts', import.meta.url), { type: 'module' });
  return new WorkerBackend({
    postMessage: (msg) => worker.postMessage(msg),
    onMessage: (listener) => worker.addEventListener('message', (ev: MessageEvent<WorkerResponse>) => listener(ev.data)),
    onFatal: (listener) => worker.addEventListener('error', (ev) => listener(ev.message || 'erreur du worker')),
    terminate: () => worker.terminate(),
  });
}

let shared: SqlEngine | null = null;

/** Moteur partagé de l'application (une instance PGlite par schéma × jeu de données). */
export function getBrowserEngine(): SqlEngine {
  shared ??= new SqlEngine({ source: browserContentSource, backendFactory: createBrowserWorkerBackend });
  return shared;
}
