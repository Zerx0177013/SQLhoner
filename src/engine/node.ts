/**
 * Point d'entrée Node (scripts, tests) : PGlite dans un `worker_threads`,
 * contenu lu sur le disque. Ne pas importer depuis le code navigateur.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import type { ContentFile, ContentSource } from './content.ts';
import type { SqlBackend } from './db.ts';
import { SqlEngine } from './db.ts';
import type { WorkerResponse } from './protocol.ts';
import { WorkerBackend } from './worker-client.ts';

/** Dossier `content/` : variable d'environnement `SQLHONER_CONTENT_DIR`, sinon celui du dépôt. */
export const DEFAULT_CONTENT_DIR =
  process.env['SQLHONER_CONTENT_DIR'] ?? fileURLToPath(new URL('../../content/', import.meta.url));

/** Lit `content/` avec fs. */
export function nodeContentSource(rootDir: string = DEFAULT_CONTENT_DIR): ContentSource {
  const toPosix = (p: string): string => p.split(sep).join('/');
  return {
    async list(prefix: string): Promise<ContentFile[]> {
      let entries: string[];
      try {
        entries = await readdir(rootDir, { recursive: true });
      } catch {
        return [];
      }
      const files: ContentFile[] = [];
      for (const entry of entries.map(toPosix).sort()) {
        if (!entry.startsWith(prefix) || !/\.(sql|ya?ml|md)$/.test(entry)) continue;
        files.push({ path: entry, text: await readFile(join(rootDir, entry), 'utf8') });
      }
      return files;
    },
    async read(path: string): Promise<string | undefined> {
      const full = join(rootDir, path);
      if (toPosix(relative(rootDir, full)).startsWith('..')) return undefined;
      try {
        return await readFile(full, 'utf8');
      } catch {
        return undefined;
      }
    },
  };
}

/** Lance PGlite dans un worker_threads (interruptible en cas de délai dépassé). */
export function createNodeWorkerBackend(): SqlBackend {
  const worker = new Worker(new URL('./pglite.node-worker.ts', import.meta.url));
  return new WorkerBackend({
    postMessage: (msg) => worker.postMessage(msg),
    onMessage: (listener) => worker.on('message', (msg: WorkerResponse) => listener(msg)),
    onFatal: (listener) => {
      worker.on('error', (err: unknown) => listener(err instanceof Error ? err.message : String(err)));
      worker.on('exit', (code) => listener(`worker terminé (code ${code})`));
    },
    terminate: () => {
      void worker.terminate();
    },
  });
}

export function createNodeEngine(options: { contentDir?: string } = {}): SqlEngine {
  return new SqlEngine({ source: nodeContentSource(options.contentDir), backendFactory: createNodeWorkerBackend });
}
