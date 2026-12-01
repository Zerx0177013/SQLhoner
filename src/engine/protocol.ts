/**
 * Types partagés entre le thread principal et le worker qui héberge PGlite.
 * Ce fichier ne contient que des types : il est importable partout
 * (navigateur, Node, worker) sans effet de bord.
 */

/** Résultat brut d'une requête, tel que renvoyé par PGlite (mode tableau). */
export interface RawResult {
  /** Noms des colonnes, dans l'ordre de sortie. */
  columns: string[];
  /** OID PostgreSQL du type de chaque colonne (23 = int4, 1700 = numeric…). */
  columnTypes: number[];
  /** Lignes lues (au plus `maxRows + 1`, pour détecter la troncature). */
  rows: unknown[][];
}

/** Erreur SQL sérialisable (traverse la frontière du worker). */
export interface SqlErrorInfo {
  message: string;
  /** Code SQLSTATE (ex. 42P01). */
  code?: string;
  /** Position 1-based dans le texte SQL envoyé à PostgreSQL. */
  position?: number;
  detail?: string;
  hint?: string;
}

export interface RunReadOnlyRequest {
  /** Une seule instruction SELECT, sans point-virgule final. */
  sql: string;
  /** Nombre maximal de lignes lues depuis le curseur. */
  maxRows: number;
  /**
   * SQL de confiance exécuté dans la même transaction avant la requête
   * (utilisé par le vérificateur pour perturber l'ordre physique des lignes).
   * Jamais alimenté par une saisie utilisateur.
   */
  prelude?: string;
}

export type WorkerRequest =
  | { id: number; type: 'exec'; sql: string }
  | ({ id: number; type: 'run' } & RunReadOnlyRequest)
  | { id: number; type: 'close' };

export type WorkerResponse =
  | { id: number; ok: true; result: RawResult | null }
  | { id: number; ok: false; error: SqlErrorInfo };
