/** Diff entre le résultat obtenu et le résultat attendu (données visibles). */
import type { CompareResult } from '../engine/index.ts';
import { formatCell } from './format.ts';
import { ResultTable } from './ResultTable.tsx';

interface DiffViewProps {
  comparison: CompareResult;
  expectedColumns: string[];
  actualColumns: string[];
}

export function DiffView({ comparison: c, expectedColumns, actualColumns }: DiffViewProps) {
  if (c.ok) return null;
  return (
    <section className="diff" aria-label="Différences avec le résultat attendu">
      {c.columnMismatch && (
        <div className="alert alert-warn">
          <strong>Colonnes différentes</strong>
          <p>{c.columnMismatch.message}</p>
          <dl className="col-compare">
            <dt>Attendu</dt>
            <dd>{c.columnMismatch.expected.map((n) => <code key={n}>{n}</code>)}</dd>
            <dt>Obtenu</dt>
            <dd>{c.columnMismatch.actual.map((n, i) => <code key={i}>{n}</code>)}</dd>
          </dl>
        </div>
      )}
      {!c.columnMismatch && c.orderMismatch && (
        <div className="alert alert-warn">
          <strong>Bonnes lignes, mauvais ordre</strong>
          <p>{c.orderMismatch.message}</p>
          <p className="small">
            Ligne {c.orderMismatch.index + 1} : attendu <code>({c.orderMismatch.expectedRow.map(formatCell).join(', ')})</code>, obtenu{' '}
            <code>({c.orderMismatch.actualRow.map(formatCell).join(', ')})</code>.
          </p>
        </div>
      )}
      {!c.columnMismatch && c.missingRows.length > 0 && (
        <div className="diff-block">
          <h4 className="diff-title diff-missing">
            {c.missingRows.length} ligne{c.missingRows.length > 1 ? 's' : ''} manquante{c.missingRows.length > 1 ? 's' : ''}{' '}
            <span className="small muted">(attendues, absentes de ton résultat)</span>
          </h4>
          <ResultTable columns={expectedColumns} rows={c.missingRows} tone="missing" limit={50} />
        </div>
      )}
      {!c.columnMismatch && c.extraRows.length > 0 && (
        <div className="diff-block">
          <h4 className="diff-title diff-extra">
            {c.extraRows.length} ligne{c.extraRows.length > 1 ? 's' : ''} en trop{' '}
            <span className="small muted">(dans ton résultat, mais pas attendues)</span>
          </h4>
          <ResultTable columns={actualColumns} rows={c.extraRows} tone="extra" limit={50} />
        </div>
      )}
    </section>
  );
}
