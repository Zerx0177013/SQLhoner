/** Tableau de résultat SQL (lignes renvoyées par le moteur). */
import { formatCell } from './format.ts';

export type RowTone = 'missing' | 'extra' | undefined;

interface ResultTableProps {
  columns: string[];
  rows: unknown[][];
  caption?: string;
  /** Classe de couleur par ligne (diff). */
  tone?: RowTone;
  /** Nombre maximal de lignes affichées (le reste est signalé). */
  limit?: number;
  emptyMessage?: string;
}

export function ResultTable({ columns, rows, caption, tone, limit = 200, emptyMessage = 'Aucune ligne.' }: ResultTableProps) {
  const shown = rows.slice(0, limit);
  return (
    <div className="table-scroll">
      <table className={`data-table${tone ? ` tone-${tone}` : ''}`}>
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            {tone && (
              <th scope="col" className="tone-col">
                <span className="sr-only">Statut</span>
              </th>
            )}
            {columns.map((c, i) => (
              <th key={i} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (tone ? 1 : 0)} className="empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            shown.map((row, r) => (
              <tr key={r}>
                {tone && (
                  <td className="tone-col" aria-label={tone === 'missing' ? 'manquante' : 'en trop'}>
                    {tone === 'missing' ? '+' : '−'}
                  </td>
                )}
                {row.map((v, c) => (
                  <td key={c} className={v === null || v === undefined ? 'null' : typeof v === 'number' || typeof v === 'bigint' ? 'num' : undefined}>
                    {formatCell(v)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {rows.length > limit && <p className="muted small">… {rows.length - limit} ligne(s) supplémentaire(s) non affichée(s).</p>}
    </div>
  );
}
