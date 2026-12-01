/// <reference lib="webworker" />
/**
 * Worker navigateur : héberge PGlite hors du thread de l'interface, ce qui
 * permet d'interrompre une requête trop longue en terminant le worker.
 */
import { createWorkerHandler } from './worker-handler.ts';
import type { WorkerRequest, WorkerResponse } from './protocol.ts';

const scope = self as unknown as {
  postMessage(msg: WorkerResponse): void;
  onmessage: ((ev: MessageEvent<WorkerRequest>) => void) | null;
};

const handle = createWorkerHandler((msg) => scope.postMessage(msg));
scope.onmessage = (ev) => handle(ev.data);
