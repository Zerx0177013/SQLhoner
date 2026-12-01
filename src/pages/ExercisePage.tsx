/**
 * Page d'exercice : énoncé, résultat attendu, indices, solution (colonne
 * gauche) ; schéma, éditeur, Run / Submit, résultat et diff (colonne droite).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DiffView } from '../components/DiffView.tsx';
import { DifficultyBadge } from '../components/DifficultyBadge.tsx';
import { ErrorBox, SqlError } from '../components/ErrorBox.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { ResultTable } from '../components/ResultTable.tsx';
import { SchemaPanel } from '../components/SchemaPanel.tsx';
import type { SqlEditorHandle } from '../components/SqlEditor.tsx';
import { SqlEditor } from '../components/SqlEditor.tsx';
import { getBrowserEngine } from '../engine/browser.ts';
import type { Exercise, QueryResult, RunExerciseResult, SubmitResult, TableDescription } from '../engine/index.ts';
import { describeSchema, expectedResult, NOTIONS, runExercise, runQuery, submitExercise } from '../engine/index.ts';
import type { Content } from '../store/hooks.ts';
import { href, progressStore, useProgress } from '../store/hooks.ts';
import { getExercise, recordSubmit, revealSolution, saveQuery, unlockHint } from '../store/progress.ts';

type Outcome =
  | { type: 'run'; query: string; res: RunExerciseResult }
  | { type: 'submit'; query: string; res: SubmitResult }
  | { type: 'crash'; message: string };

const errMsg = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function ExercisePage({ content, exercise }: { content: Content; exercise: Exercise }) {
  const engine = getBrowserEngine();
  const progress = useProgress();
  const p = getExercise(progress, exercise.id);
  const editor = useRef<SqlEditorHandle>(null);
  const [initialQuery] = useState(() => getExercise(progressStore.get(), exercise.id).lastQuery ?? '');
  const query = useRef(initialQuery);
  const [busy, setBusy] = useState<'run' | 'submit' | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [tables, setTables] = useState<TableDescription[] | null>(null);
  const [schemaError, setSchemaError] = useState<string>();
  const [expected, setExpected] = useState<QueryResult | null>(null);
  const [confirmSolution, setConfirmSolution] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Chargement : bases visible + cachée, description du schéma, résultat attendu.
  useEffect(() => {
    let alive = true;
    engine.preload(exercise.schema, ['visible', 'hidden']);
    engine
      .database(exercise.schema, 'visible')
      .then((db) => describeSchema(db))
      .then(
        (t) => alive && setTables(t),
        (err: unknown) => alive && setSchemaError(errMsg(err)),
      );
    expectedResult(engine, exercise, 'visible').then(
      (r) => alive && setExpected(r),
      (err: unknown) => alive && setExpected({ ok: false, kind: 'internal', error: errMsg(err) }),
    );
    return () => {
      alive = false;
    };
  }, [engine, exercise]);

  // Sauvegarde (différée) de la requête saisie.
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flushSave = useCallback(() => {
    clearTimeout(saveTimer.current);
    progressStore.apply((s) => saveQuery(s, exercise.id, query.current));
  }, [exercise.id]);
  const onChange = useCallback(
    (v: string) => {
      query.current = v;
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(flushSave, 400);
    },
    [flushSave],
  );
  useEffect(() => flushSave, [flushSave]);

  const execute = useCallback(
    async (kind: 'run' | 'submit') => {
      if (busy) return;
      const sql = query.current;
      if (!sql.trim()) {
        setOutcome({ type: 'crash', message: 'L’éditeur est vide : écris une requête SELECT avant de lancer.' });
        return;
      }
      flushSave();
      setBusy(kind);
      try {
        if (kind === 'run') {
          const res = await runExercise(engine, exercise, sql);
          setOutcome({ type: 'run', query: sql, res });
        } else {
          const res = await submitExercise(engine, exercise, sql);
          progressStore.apply((s) => recordSubmit(s, exercise.id, res.ok));
          setOutcome({ type: 'submit', query: sql, res });
        }
      } catch (err) {
        setOutcome({ type: 'crash', message: errMsg(err) });
      } finally {
        setBusy(null);
        requestAnimationFrame(() => resultsRef.current?.focus({ preventScroll: false }));
      }
    },
    [busy, engine, exercise, flushSave],
  );

  const completion = useMemo(
    () => Object.fromEntries((tables ?? []).map((t) => [t.name, t.columns.map((c) => c.name)])),
    [tables],
  );
  const preview = useCallback(
    async (table: string) => runQuery(await engine.database(exercise.schema, 'visible'), `SELECT * FROM ${table} ORDER BY 1`, { maxRows: 50 }),
    [engine, exercise.schema],
  );

  const notionIdx = NOTIONS.findIndex((n) => n.id === exercise.notion);
  const siblings = content.exercises.filter((e) => e.notion === exercise.notion);
  const pos = siblings.findIndex((e) => e.id === exercise.id);
  const allIdx = content.exercises.findIndex((e) => e.id === exercise.id);
  const prev = content.exercises[allIdx - 1];
  const next = content.exercises[allIdx + 1];
  const solutionVisible = p.solved || p.solutionRevealed;
  const hints = exercise.indices;

  return (
    <article className="exercise-page">
      <nav className="breadcrumb" aria-label="Fil d’Ariane">
        <a href={href.home()}>Parcours</a> <span aria-hidden="true">›</span>{' '}
        <a href={href.notion(exercise.notion)}>
          {notionIdx + 1}. {NOTIONS[notionIdx]?.titre}
        </a>{' '}
        <span aria-hidden="true">›</span> Exercice {pos + 1}/{siblings.length}
      </nav>

      <div className="exercise-layout">
        {/* ------------------------------------------------ Colonne gauche */}
        <div className="exercise-left">
          <header className="exercise-header">
            <h1>{exercise.titre}</h1>
            <div className="exercise-meta">
              <DifficultyBadge level={exercise.difficulte} />
              {p.solved && <span className="badge badge-solved">Réussi</span>}
              <span className="small muted">
                {p.attempts} tentative{p.attempts > 1 ? 's' : ''} · {exercise.ordre_important ? 'ordre des lignes vérifié' : 'ordre des lignes libre'}
              </span>
            </div>
          </header>

          <section className="panel statement" aria-label="Énoncé">
            <Markdown source={exercise.enonce} />
          </section>

          <details className="panel">
            <summary>
              <span className="panel-title">Résultat attendu</span> <span className="small muted">(données visibles)</span>
            </summary>
            {!expected && <p className="muted">Calcul…</p>}
            {expected && (expected.ok ? <ResultTable columns={expected.columns} rows={expected.rows} /> : <ErrorBox message={expected.error} />)}
            <p className="small muted">Submit vérifie aussi ta requête sur un jeu de données caché, avec d’autres valeurs et d’autres cas limites.</p>
          </details>

          <section className="panel" aria-labelledby="hints-title">
            <h2 id="hints-title">
              Indices{' '}
              <span className="small muted">
                ({Math.min(p.hintsUnlocked, hints.length)}/{hints.length})
              </span>
            </h2>
            {p.hintsUnlocked > 0 && (
              <ol className="hints" aria-live="polite">
                {hints.slice(0, p.hintsUnlocked).map((h, i) => (
                  <li key={i}>
                    <Markdown source={h} />
                  </li>
                ))}
              </ol>
            )}
            {p.hintsUnlocked < hints.length ? (
              <button type="button" className="btn btn-small" onClick={() => progressStore.apply((s) => unlockHint(s, exercise.id, hints.length))}>
                {p.hintsUnlocked === 0 ? 'Afficher un indice' : 'Indice suivant'}
              </button>
            ) : (
              <p className="small muted">Tous les indices sont affichés.</p>
            )}
          </section>

          <section className="panel" aria-labelledby="sol-title">
            <h2 id="sol-title">Solution</h2>
            {solutionVisible ? (
              <>
                <pre className="code-block">
                  <code>{exercise.solution.trim()}</code>
                </pre>
                <button type="button" className="btn btn-small btn-ghost" onClick={() => editor.current?.setValue(exercise.solution.trim())}>
                  Copier dans l’éditeur
                </button>
                <h3>Explication</h3>
                <Markdown source={exercise.explication} />
              </>
            ) : confirmSolution ? (
              <div className="confirm">
                <p>Afficher la solution maintenant ? Tu peux encore essayer avec les indices.</p>
                <button
                  type="button"
                  className="btn btn-small btn-danger"
                  onClick={() => progressStore.apply((s) => revealSolution(s, exercise.id))}
                >
                  Oui, voir la solution
                </button>{' '}
                <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmSolution(false)}>
                  Annuler
                </button>
              </div>
            ) : (
              <>
                <p className="small muted">La solution commentée s’affiche automatiquement après une réussite.</p>
                <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmSolution(true)}>
                  Voir la solution
                </button>
              </>
            )}
          </section>
        </div>

        {/* ------------------------------------------------ Colonne droite */}
        <div className="exercise-right">
          <SchemaPanel schemaName={exercise.schema} tables={tables} {...(schemaError ? { error: schemaError } : {})} preview={preview} />

          <section className="panel editor-panel" aria-label="Requête">
            <SqlEditor
              ref={editor}
              initialValue={initialQuery}
              onChange={onChange}
              onRun={() => void execute('run')}
              onSubmit={() => void execute('submit')}
              schema={completion}
              label="Requête SQL"
            />
            <div className="editor-actions">
              <button type="button" className="btn" disabled={busy !== null} onClick={() => void execute('run')}>
                {busy === 'run' ? 'Exécution…' : 'Run'}
              </button>
              <button type="button" className="btn btn-primary" disabled={busy !== null} onClick={() => void execute('submit')}>
                {busy === 'submit' ? 'Vérification…' : 'Submit'}
              </button>
              <span className="small muted kbd-help">
                <kbd>Ctrl</kbd>+<kbd>Entrée</kbd> Run · <kbd>Ctrl</kbd>+<kbd>Maj</kbd>+<kbd>Entrée</kbd> Submit
              </span>
            </div>
          </section>

          <div className="results" ref={resultsRef} tabIndex={-1} aria-live="polite" aria-busy={busy !== null}>
            {busy && <p className="muted">{busy === 'run' ? 'Exécution sur les données visibles…' : 'Vérification sur les données visibles puis cachées…'}</p>}
            {!busy && outcome && <OutcomeView outcome={outcome} onGoTo={(pos) => editor.current?.goTo(pos)} />}
            {!busy && !outcome && <p className="muted small">Lance ta requête avec Run pour voir le résultat et les différences avec l’attendu.</p>}
          </div>
        </div>
      </div>

      <nav className="pager" aria-label="Exercices voisins">
        {prev ? <a href={href.exercise(prev.id)}>← {prev.titre}</a> : <span />}
        {next ? <a href={href.exercise(next.id)}>{next.titre} →</a> : <span />}
      </nav>
    </article>
  );
}

function OutcomeView({ outcome, onGoTo }: { outcome: Outcome; onGoTo(pos: number): void }) {
  if (outcome.type === 'crash') return <ErrorBox message={outcome.message} />;
  const visible = outcome.type === 'run' ? outcome.res : outcome.res.visible;
  return (
    <>
      {outcome.type === 'submit' && (
        <div className={`alert ${outcome.res.ok ? 'alert-success' : 'alert-error'}`} role="status">
          <strong>{outcome.res.ok ? 'Exercice réussi' : 'Pas encore'}</strong>
          <p>{outcome.res.message}</p>
          {outcome.res.hidden && !outcome.res.hidden.ok && (
            <p className="small">
              Données cachées :{' '}
              {outcome.res.hidden.error
                ? 'erreur à l’exécution'
                : outcome.res.hidden.columnMismatch
                  ? 'colonnes différentes'
                  : outcome.res.hidden.orderMismatch
                    ? 'ordre incorrect'
                    : `${outcome.res.hidden.missingCount} ligne(s) manquante(s), ${outcome.res.hidden.extraCount} en trop`}
              . Les lignes cachées ne sont pas affichées.
            </p>
          )}
        </div>
      )}
      <VisibleView res={visible} query={outcome.query} onGoTo={onGoTo} isRun={outcome.type === 'run'} />
    </>
  );
}

function VisibleView({ res, query, onGoTo, isRun }: { res: RunExerciseResult; query: string; onGoTo(pos: number): void; isRun: boolean }) {
  if (!res.result.ok) return <SqlError failure={res.result} query={query} onGoTo={onGoTo} />;
  const r = res.result;
  return (
    <>
      {isRun && (
        <div className={`alert ${res.ok ? 'alert-success' : 'alert-warn'}`} role="status">
          <strong>{res.ok ? 'Correct sur les données visibles' : 'Résultat différent de l’attendu'}</strong>
          <p className="small">
            {res.ok ? 'Clique sur Submit pour valider sur les données cachées.' : 'Regarde les différences ci-dessous.'}
          </p>
        </div>
      )}
      {!res.expected.ok && <ErrorBox title="Résultat attendu indisponible" message={res.expected.error} />}
      {res.comparison && res.expected.ok && <DiffView comparison={res.comparison} expectedColumns={res.expected.columns} actualColumns={r.columns} />}
      <h3 className="result-title">
        Ton résultat{' '}
        <span className="small muted">
          ({r.rows.length}
          {r.truncated ? '+' : ''} ligne{r.rows.length > 1 ? 's' : ''}, {Math.round(r.durationMs)} ms, données visibles)
        </span>
      </h3>
      <ResultTable columns={r.columns} rows={r.rows} />
      {r.truncated && <p className="small muted">Résultat tronqué pour l’affichage.</p>}
    </>
  );
}
