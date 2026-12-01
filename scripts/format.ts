/** Affichage texte des résultats pour les scripts Node. */

export function formatValue(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'string') return v;
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Tableau aligné façon psql. */
export function formatTable(columns: string[], rows: unknown[][]): string {
  const cells = rows.map((r) => r.map(formatValue));
  const widths = columns.map((c, i) => Math.max(c.length, ...cells.map((r) => (r[i] ?? '').length)));
  const line = (vals: string[]): string => ' ' + vals.map((v, i) => v.padEnd(widths[i] ?? 0)).join(' | ');
  return [line(columns), '-' + widths.map((w) => '-'.repeat(w)).join('-+-') + '-', ...cells.map(line)].join('\n');
}
