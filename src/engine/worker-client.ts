/**
 * Côté thread principal : un `SqlBackend` qui parle à un worker PGlite.
 * Indépendant de l'environnement : le navigateur et Node fournissent
 * chacun un `WorkerPort`.
 */
import type { SqlBackend } from './db.ts';
import { SqlExecutionError } from './db.ts';
import type { RawResult, RunReadOnlyRequest, WorkerRequest, WorkerResponse } from './protocol.ts';

/** Ce dont le client a besoin d'un worker, quel que soit l'environnement. */
export interface WorkerPort {
  postMessage(msg: WorkerRequest): void;
  onMessage(listener: (msg: WorkerResponse) => void): void;
  /** Appelé si le worker plante (erreur non rattrapée, sortie inattendue). */
  onFatal(listener: (message: string) => void): void;
  terminate(): void;
}

interface Pending {
  resolve: (value: RawResult | null) => void;
  reject: (err: Error) => void;
}

/** Distributive Omit : conserve l'union discriminée de WorkerRequest. */
type WorkerRequestBody = WorkerRequest extends infer R ? (R extends WorkerRequest ? Omit<R, 'id'> : never) : never;

export class WorkerBackend implements SqlBackend {
  private readonly port: WorkerPort;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private dead: string | null = null;

  constructor(port: WorkerPort) {
    this.port = port;
    port.onMessage((msg) => {
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (msg.ok) p.resolve(msg.result);
      else p.reject(new SqlExecutionError(msg.error));
    });
    port.onFatal((message) => this.fail(`Le moteur SQL s'est arrêté : ${message}`));
  }

  private fail(message: string): void {
    if (this.dead) return;
    this.dead = message;
    for (const p of this.pending.values()) p.reject(new Error(message));
    this.pending.clear();
  }

  private send(body: WorkerRequestBody): Promise<RawResult | null> {
    if (this.dead) return Promise.reject(new Error(this.dead));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.port.postMessage({ ...body, id } as WorkerRequest);
    });
  }

  async exec(sql: string): Promise<void> {
    await this.send({ type: 'exec', sql });
  }

  async runReadOnly(req: RunReadOnlyRequest): Promise<RawResult> {
    const result = await this.send({ type: 'run', ...req });
    if (!result) throw new Error('Réponse vide du moteur SQL.');
    return result;
  }

  readonly canInterrupt = true;

  terminate(): void {
    this.fail('Le moteur SQL a été interrompu.');
    this.port.terminate();
  }

  async close(): Promise<void> {
    if (this.dead) return;
    try {
      await this.send({ type: 'close' });
    } finally {
      this.fail('Le moteur SQL est fermé.');
      this.port.terminate();
    }
  }
}
