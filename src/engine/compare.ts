/**
 * Comparaison d'un résultat avec le résultat attendu (façon LeetCode / SQLZoo).
 *
 * - Colonnes : même nombre, mêmes noms (casse ignorée), dans le même ordre.
 * - Lignes : comparaison en multiset (les doublons comptent) ; l'ordre n'est
 *   vérifié que si `orderMatters`.
 * - Valeurs normalisées : nombres (`1` = `1.0` = `'1.00'` pour un numeric),
 *   NULL, dates ISO, espaces de fin ignorés.
 */

/** Résultat tabulaire minimal (compatible avec `QuerySuccess`). */
export interface ResultSet {
  columns: string[];
  rows: unknown[][];
  /** OID PostgreSQL par colonne. Si absent, toute chaîne numérique est lue comme un nombre. */
  columnTypes?: number[];
}

export interface CompareOptions {
  /** `ordre_important` de l'exercice. */
  orderMatters: boolean;
}

export type ColumnMismatchReason = 'count' | 'names';

export interface ColumnMismatch {
  reason: ColumnMismatchReason;
  expected: string[];
  actual: string[];
  /** Message lisible en français. */
  message: string;
}

export interface OrderMismatch {
  /** Index 0-based de la première ligne mal placée. */
  index: number;
  expectedRow: unknown[];
  actualRow: unknown[];
  message: string;
}

export interface CompareResult {
  ok: boolean;
  columnMismatch?: ColumnMismatch;
  /** Lignes attendues absentes du résultat (avec répétition si doublons). */
  missingRows: unknown[][];
  /** Lignes du résultat qui ne sont pas attendues. */
  extraRows: unknown[][];
  /** Mêmes lignes, mais pas dans l'ordre demandé (seulement si `orderMatters`). */
  orderMismatch?: OrderMismatch;
}

/** OID des types numériques PostgreSQL dont la valeur peut arriver en chaîne. */
const NUMERIC_TYPE_OIDS = new Set([20, 21, 23, 26, 700, 701, 790, 1700]);

const DECIMAL_RE = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const DATETIME_RE = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)([+-]\d{2}(?::?\d{2})?|Z)?)?$/;

/** Arrondi pour absorber les écarts flottants (AVG en float vs numeric…). */
function canonicalNumber(n: number): string {
  if (Number.isNaN(n)) return 'n:NaN';
  if (!Number.isFinite(n)) return n > 0 ? 'n:Infinity' : 'n:-Infinity';
  const rounded = Math.round(n * 1e9) / 1e9;
  return 'n:' + String(Object.is(rounded, -0) ? 0 : rounded);
}

function canonicalDateTime(m: RegExpExecArray): string {
  const date = m[1] ?? '';
  let time = m[2];
  const tz = m[3];
  if (!time) return 'd:' + date;
  if (time.length === 5) time += ':00';
  if (time.includes('.')) time = time.replace(/0+$/, '').replace(/\.$/, '');
  if (time === '00:00:00' && !tz) return 'd:' + date;
  return 'd:' + date + 'T' + time + (tz ? normalizeTz(tz) : '');
}

function normalizeTz(tz: string): string {
  if (tz === 'Z' || tz === '+00' || tz === '+00:00' || tz === '+0000') return 'Z';
  return tz.length === 3 ? tz + ':00' : tz.includes(':') ? tz : tz.slice(0, 3) + ':' + tz.slice(3);
}

/**
 * Forme canonique d'une valeur, utilisée comme clé de comparaison.
 * @param numericColumn si `true`, une chaîne numérique est lue comme un nombre.
 */
export function normalizeValue(value: unknown, numericColumn = true): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') return canonicalNumber(value);
  if (typeof value === 'bigint') {
    const n = Number(value);
    return Number.isSafeInteger(n) ? canonicalNumber(n) : 'n:' + value.toString();
  }
  if (typeof value === 'boolean') return value ? 'b:true' : 'b:false';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return 's:Invalid Date';
    // Un objet Date (horodatage sans fuseau lu en UTC) est traité comme le
    // texte PostgreSQL équivalent, sans fuseau.
    const m = DATETIME_RE.exec(value.toISOString().replace('Z', ''));
    return m ? canonicalDateTime(m) : 'd:' + value.toISOString();
  }
  if (typeof value === 'string') {
    const s = value.replace(/\s+$/, '');
    if (numericColumn && DECIMAL_RE.test(s)) return canonicalNumber(Number(s));
    const dt = DATETIME_RE.exec(s);
    if (dt) return canonicalDateTime(dt);
    return 's:' + s;
  }
  if (Array.isArray(value)) return 'a:[' + value.map((v) => normalizeValue(v, numericColumn)).join(',') + ']';
  if (value instanceof Uint8Array) {
    return 'x:' + Array.from(value, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return 'o:{' + entries.map(([k, v]) => JSON.stringify(k) + ':' + normalizeValue(v, true)).join(',') + '}';
  }
  return 's:' + String(value);
}

function rowKeys(set: ResultSet): string[] {
  const numeric = set.columns.map((_, i) => {
    const oid = set.columnTypes?.[i];
    return oid === undefined || NUMERIC_TYPE_OIDS.has(oid);
  });
  return set.rows.map((row) =>
    JSON.stringify(row.map((v, i) => normalizeValue(v, numeric[i] ?? true))),
  );
}

/** Normalisation d'un nom de colonne : casse et espaces ignorés. */
function columnKey(name: string): string {
  return name.trim().toLowerCase();
}

/** Compare `actual` (résultat de l'utilisateur) à `expected` (résultat de la solution). */
export function compareResults(expected: ResultSet, actual: ResultSet, options: CompareOptions): CompareResult {
  // 1. Colonnes
  if (expected.columns.length !== actual.columns.length) {
    return {
      ok: false,
      columnMismatch: {
        reason: 'count',
        expected: expected.columns,
        actual: actual.columns,
        message:
          `Nombre de colonnes incorrect : ${expected.columns.length} attendue(s) ` +
          `(${expected.columns.join(', ')}), ${actual.columns.length} obtenue(s) (${actual.columns.join(', ')}).`,
      },
      missingRows: [],
      extraRows: [],
    };
  }
  const wrong = expected.columns
    .map((name, i) => ({ name, got: actual.columns[i] ?? '', i }))
    .filter(({ name, got }) => columnKey(name) !== columnKey(got));
  if (wrong.length > 0) {
    const sameSet =
      [...expected.columns].map(columnKey).sort().join('\u0000') ===
      [...actual.columns].map(columnKey).sort().join('\u0000');
    const details = wrong.map(({ name, got, i }) => `colonne ${i + 1} : « ${got} » au lieu de « ${name} »`).join(' ; ');
    return {
      ok: false,
      columnMismatch: {
        reason: 'names',
        expected: expected.columns,
        actual: actual.columns,
        message: sameSet
          ? `Les colonnes ne sont pas dans l'ordre attendu (${expected.columns.join(', ')}) : ${details}.`
          : `Noms de colonnes incorrects (pense aux alias avec AS) : ${details}.`,
      },
      missingRows: [],
      extraRows: [],
    };
  }

  // 2. Lignes, en multiset. Les types numériques sont fusionnés colonne par
  //    colonne : si l'une des deux colonnes est numérique, on lit des nombres.
  const mergedTypes = mergeNumericTypes(expected, actual);
  const expectedKeys = rowKeys({ ...expected, ...(mergedTypes ? { columnTypes: mergedTypes } : {}) });
  const actualKeys = rowKeys({ ...actual, ...(mergedTypes ? { columnTypes: mergedTypes } : {}) });

  const remaining = new Map<string, number[]>();
  actualKeys.forEach((k, i) => {
    const list = remaining.get(k);
    if (list) list.push(i);
    else remaining.set(k, [i]);
  });
  const missingRows: unknown[][] = [];
  expectedKeys.forEach((k, i) => {
    const list = remaining.get(k);
    if (list && list.length > 0) list.shift();
    else missingRows.push(expected.rows[i] ?? []);
  });
  const extraIdx = [...remaining.values()].flat().sort((a, b) => a - b);
  const extraRows = extraIdx.map((i) => actual.rows[i] ?? []);

  if (missingRows.length > 0 || extraRows.length > 0) return { ok: false, missingRows, extraRows };

  // 3. Ordre
  if (options.orderMatters) {
    const index = expectedKeys.findIndex((k, i) => k !== actualKeys[i]);
    if (index !== -1) {
      return {
        ok: false,
        missingRows: [],
        extraRows: [],
        orderMismatch: {
          index,
          expectedRow: expected.rows[index] ?? [],
          actualRow: actual.rows[index] ?? [],
          message: `Les lignes sont correctes mais pas dans l'ordre demandé (première différence à la ligne ${index + 1}). Vérifie ton ORDER BY.`,
        },
      };
    }
  }
  return { ok: true, missingRows: [], extraRows: [] };
}

/**
 * Types utilisés pour décider si une chaîne est un nombre : une colonne est
 * numérique si elle l'est d'un côté ou de l'autre (`'1.50'` numeric = `1.5`
 * float). Sans information de type, renvoie `undefined` (tout est numérique).
 */
function mergeNumericTypes(a: ResultSet, b: ResultSet): number[] | undefined {
  if (!a.columnTypes && !b.columnTypes) return undefined;
  return a.columns.map((_, i) => {
    const ta = a.columnTypes?.[i];
    const tb = b.columnTypes?.[i];
    if (ta === undefined || tb === undefined) return 1700;
    return NUMERIC_TYPE_OIDS.has(ta) || NUMERIC_TYPE_OIDS.has(tb) ? 1700 : 25;
  });
}
