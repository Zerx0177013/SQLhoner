/**
 * Panneau schéma repliable : tables, colonnes, types, clés, mini diagramme
 * relationnel et aperçu des données visibles de chaque table.
 */
import { useState } from 'react';
import type { QueryResult, TableDescription } from '../engine/index.ts';
import { ErrorBox } from './ErrorBox.tsx';
import { ResultTable } from './ResultTable.tsx';

interface SchemaPanelProps {
  schemaName: string;
  tables: TableDescription[] | null;
  error?: string;
  /** Aperçu des données visibles d'une table. */
  preview(table: string): Promise<QueryResult>;
}

export function SchemaPanel({ schemaName, tables, error, preview }: SchemaPanelProps) {
  return (
    <details className="panel schema-panel" open>
      <summary>
        <span className="panel-title">Schéma</span> <code>{schemaName}</code>
      </summary>
      {error && <ErrorBox title="Schéma indisponible" message={error} />}
      {!tables && !error && <p className="muted">Chargement du schéma…</p>}
      {tables && (
        <>
          <RelationDiagram tables={tables} />
          <ul className="schema-tables">
            {tables.map((t) => (
              <SchemaTable key={t.name} table={t} preview={preview} />
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

function SchemaTable({ table, preview }: { table: TableDescription; preview: SchemaPanelProps['preview'] }) {
  const [data, setData] = useState<QueryResult | 'loading' | null>(null);
  const toggle = () => {
    if (data) return setData(null);
    setData('loading');
    preview(table.name).then(setData, (err: unknown) =>
      setData({ ok: false, kind: 'internal', error: err instanceof Error ? err.message : String(err) }),
    );
  };
  return (
    <li className="schema-table">
      <div className="schema-table-head">
        <code className="table-name">{table.name}</code>
        <button type="button" className="btn btn-small btn-ghost" onClick={toggle} aria-expanded={data !== null}>
          {data ? 'Masquer les données' : 'Voir les données'}
        </button>
      </div>
      <ul className="schema-columns">
        {table.columns.map((c) => (
          <li key={c.name}>
            <code className={c.primaryKey ? 'pk' : undefined}>{c.name}</code>{' '}
            <span className="col-type">{c.type}</span>
            {c.primaryKey && (
              <span className="tag tag-pk" title="Clé primaire">
                PK
              </span>
            )}
            {c.references && (
              <span className="tag tag-fk" title={`Clé étrangère vers ${c.references.table}.${c.references.column}`}>
                → {c.references.table}.{c.references.column}
              </span>
            )}
            {c.nullable && !c.primaryKey && <span className="col-null">NULL possible</span>}
          </li>
        ))}
      </ul>
      {data === 'loading' && <p className="muted small">Chargement…</p>}
      {data && data !== 'loading' &&
        (data.ok ? (
          <ResultTable columns={data.columns} rows={data.rows} caption={`${table.name} (données visibles)`} limit={50} />
        ) : (
          <ErrorBox message={data.error} />
        ))}
    </li>
  );
}

/** Mini diagramme : tables en cercle, une flèche par clé étrangère. */
function RelationDiagram({ tables }: { tables: TableDescription[] }) {
  const W = 360;
  const H = 230;
  const cx = W / 2;
  const cy = H / 2;
  const rx = W / 2 - 60;
  const ry = H / 2 - 24;
  const pos = new Map(
    tables.map((t, i) => {
      const a = (2 * Math.PI * i) / tables.length - Math.PI / 2;
      return [t.name, { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) }];
    }),
  );
  const edges = tables.flatMap((t) =>
    t.columns.filter((c) => c.references).map((c) => ({ from: t.name, to: c.references?.table ?? '', col: c.name })),
  );
  const desc = edges.map((e) => `${e.from}.${e.col} → ${e.to}`).join(', ');
  return (
    <figure className="relation-diagram">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Relations : ${desc || 'aucune clé étrangère'}`}>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
          </marker>
        </defs>
        {edges.map((e, i) => {
          const a = pos.get(e.from);
          const b = pos.get(e.to);
          if (!a || !b) return null;
          if (e.from === e.to) {
            return (
              <path
                key={i}
                d={`M${a.x + 20},${a.y - 8} c 30,-30 40,10 6,16`}
                fill="none"
                stroke="var(--muted)"
                markerEnd="url(#arrow)"
              >
                <title>{`${e.from}.${e.col} → ${e.to}`}</title>
              </path>
            );
          }
          // Raccourcit la ligne pour ne pas passer sous les étiquettes.
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const k = 22 / len;
          return (
            <line
              key={i}
              x1={a.x + dx * k}
              y1={a.y + dy * k}
              x2={b.x - dx * k}
              y2={b.y - dy * k}
              stroke="var(--muted)"
              markerEnd="url(#arrow)"
            >
              <title>{`${e.from}.${e.col} → ${e.to}`}</title>
            </line>
          );
        })}
        {tables.map((t) => {
          const p = pos.get(t.name);
          if (!p) return null;
          const w = t.name.length * 7.2 + 14;
          return (
            <g key={t.name}>
              <rect x={p.x - w / 2} y={p.y - 11} width={w} height={22} rx={5} fill="var(--surface)" stroke="var(--accent)" />
              <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12" fill="var(--text-h)" fontFamily="var(--mono)">
                {t.name}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="small muted">Flèche : clé étrangère vers la table référencée.</figcaption>
    </figure>
  );
}
