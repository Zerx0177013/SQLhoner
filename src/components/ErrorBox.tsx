/** Message d'erreur (SQL ou autre), avec position éventuelle dans la requête. */
import type { QueryFailure } from '../engine/index.ts';
import { lineCol } from './format.ts';

interface ErrorBoxProps {
  title?: string;
  message: string;
  hint?: string;
}

export function ErrorBox({ title = 'Erreur', message, hint }: ErrorBoxProps) {
  return (
    <div className="alert alert-error" role="alert">
      <strong>{title}</strong>
      <p className="pre-wrap">{message}</p>
      {hint && <p className="small">Indice PostgreSQL : {hint}</p>}
    </div>
  );
}

const KIND_TITLE: Record<QueryFailure['kind'], string> = {
  validation: 'Requête refusée',
  sql: 'Erreur SQL',
  timeout: 'Délai dépassé',
  internal: 'Erreur interne',
};

interface SqlErrorProps {
  failure: QueryFailure;
  /** Texte de la requête, pour situer la position. */
  query: string;
  onGoTo?(position: number): void;
}

/** Erreur d'exécution : message, extrait de la ligne fautive avec un repère. */
export function SqlError({ failure, query, onGoTo }: SqlErrorProps) {
  const pos = failure.position;
  const where = pos ? lineCol(query, pos) : null;
  const lineText = where ? (query.split('\n')[where.line - 1] ?? '') : '';
  return (
    <div className="alert alert-error" role="alert">
      <strong>
        {KIND_TITLE[failure.kind]}
        {failure.code ? ` (${failure.code})` : ''}
      </strong>
      <p className="pre-wrap">{failure.error}</p>
      {where && pos && (
        <>
          <p className="small">
            Ligne {where.line}, colonne {where.col}
            {onGoTo && (
              <>
                {' '}
                <button type="button" className="btn btn-small btn-ghost" onClick={() => onGoTo(pos)}>
                  Aller à l'erreur
                </button>
              </>
            )}
          </p>
          <pre className="code-block error-excerpt" aria-hidden="true">
            {lineText}
            {'\n'}
            {' '.repeat(Math.max(0, where.col - 1))}^
          </pre>
        </>
      )}
      {failure.hint && <p className="small">Indice PostgreSQL : {failure.hint}</p>}
    </div>
  );
}
