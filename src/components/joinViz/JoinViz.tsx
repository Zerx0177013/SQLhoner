/**
 * Visualisation d'une jointure sur de vraies lignes : lignes gardées / perdues
 * de chaque table, et résultat. Survoler ou sélectionner une ligne du
 * résultat met en évidence les lignes sources.
 */
import { useMemo, useState } from 'react';
import type { NotionId } from '../../engine/index.ts';
import type { Cell, VizTable } from './model.ts';
import { computeJoin, defaultScenario, SCENARIOS } from './model.ts';

const show = (c: Cell | undefined) => (c === null || c === undefined ? 'NULL' : String(c));

export function JoinViz({ notion }: { notion: NotionId }) {
  const [id, setId] = useState(() => defaultScenario(notion));
  const [active, setActive] = useState<number | null>(null);
  const scenario = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
  const result = useMemo(() => (scenario ? computeJoin(scenario) : null), [scenario]);
  if (!scenario || !result) return null;
  const activeRow = active === null ? undefined : result.rows[active];

  return (
    <section className="panel join-viz" aria-labelledby="viz-title">
      <h2 id="viz-title">Visualiser la jointure</h2>
      <div className="viz-tabs" role="group" aria-label="Type de jointure">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`btn btn-small${s.id === id ? ' btn-primary' : ' btn-ghost'}`}
            aria-pressed={s.id === id}
            onClick={() => {
              setId(s.id);
              setActive(null);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <pre className="code-block viz-sql">
        <code>{`SELECT *\n${scenario.sql};`}</code>
      </pre>
      <div className="viz-sources">
        <SourceTable table={scenario.left} kept={result.leftKept} highlight={activeRow?.li ?? null} role="gauche" />
        <SourceTable
          table={scenario.right}
          kept={result.rightKept}
          highlight={activeRow?.ri ?? null}
          role="droite"
          filterOnly={result.rightIsFilter}
          sameAs={scenario.left.name === scenario.right.name}
        />
      </div>
      <div className="viz-legend small" aria-hidden="true">
        <span className="viz-chip kept">gardée</span>
        <span className="viz-chip lost">perdue</span>
        {result.rightIsFilter && <span className="viz-chip filter">sert de filtre</span>}
      </div>
      <h3 className="viz-result-title">
        Résultat : {result.rows.length} ligne{result.rows.length > 1 ? 's' : ''}
      </h3>
      <div className="table-scroll">
        <table className="data-table viz-table">
          <thead>
            <tr>
              {result.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody onMouseLeave={() => setActive(null)}>
            {result.rows.map((r, i) => (
              <tr
                key={i}
                tabIndex={0}
                className={i === active ? 'viz-active' : undefined}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {r.cells.map((c, j) => (
                  <td key={j} className={c === null ? 'null' : undefined}>
                    {show(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="viz-note">{scenario.note}</p>
    </section>
  );
}

interface SourceTableProps {
  table: VizTable;
  kept: boolean[];
  highlight: number | null;
  role: 'gauche' | 'droite';
  filterOnly?: boolean;
  sameAs?: boolean;
}

function SourceTable({ table, kept, highlight, role, filterOnly, sameAs }: SourceTableProps) {
  return (
    <div className="viz-source">
      <p className="viz-source-title">
        <code>
          {table.name} {table.alias}
        </code>{' '}
        <span className="small muted">
          (table de {role}
          {sameAs ? ', même table' : ''})
        </span>
      </p>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {table.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Statut</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => {
              const state = filterOnly ? 'filter' : kept[i] ? 'kept' : 'lost';
              return (
                <tr key={i} className={`viz-row ${state}${highlight === i ? ' viz-active' : ''}`}>
                  {row.map((c, j) => (
                    <td key={j} className={c === null ? 'null' : undefined}>
                      {show(c)}
                    </td>
                  ))}
                  <td className="viz-state small">{state === 'kept' ? 'gardée' : state === 'lost' ? 'perdue' : 'filtre'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
