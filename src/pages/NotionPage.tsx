/** Page de notion : leçon, visualisation, liste des exercices. */
import { DifficultyBadge } from '../components/DifficultyBadge.tsx';
import { JoinViz } from '../components/joinViz/JoinViz.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { StatusIcon } from '../components/StatusIcon.tsx';
import type { NotionId } from '../engine/index.ts';
import { NOTIONS } from '../engine/index.ts';
import type { Content } from '../store/hooks.ts';
import { href, useProgress } from '../store/hooks.ts';
import { getExercise, statsFor } from '../store/progress.ts';

export function NotionPage({ content, notion }: { content: Content; notion: NotionId }) {
  const progress = useProgress();
  const idx = NOTIONS.findIndex((n) => n.id === notion);
  const meta = NOTIONS[idx];
  const lesson = content.lessons.find((l) => l.notion === notion);
  const exercises = content.exercises.filter((e) => e.notion === notion);
  const st = statsFor(
    progress,
    exercises.map((e) => e.id),
  );
  const prev = NOTIONS[idx - 1];
  const next = NOTIONS[idx + 1];

  return (
    <article className="notion-page">
      <nav className="breadcrumb" aria-label="Fil d’Ariane">
        <a href={href.home()}>Parcours</a> <span aria-hidden="true">›</span> Notion {idx + 1}
      </nav>
      <h1>{lesson?.titre ?? meta?.titre}</h1>

      <div className="notion-stack">
        <section className="panel lesson" aria-label="Leçon">
          {lesson ? <Markdown source={lesson.markdown} skipTitle headingOffset={0} /> : <p className="muted">Pas de leçon pour cette notion.</p>}
        </section>

        <JoinViz notion={notion} />

        <section className="panel" aria-labelledby="ex-title">
            <h2 id="ex-title">Exercices</h2>
            <ProgressBar solved={st.solved} total={st.total} label="Exercices réussis dans cette notion" />
            <ol className="exercise-list">
              {exercises.map((e) => {
                const p = getExercise(progress, e.id);
                return (
                  <li key={e.id}>
                    <a href={href.exercise(e.id)} className="exercise-row">
                      <StatusIcon progress={p} />
                      <span className="exercise-row-title">{e.titre}</span>
                      <DifficultyBadge level={e.difficulte} />
                    </a>
                    {p.attempts > 0 && (
                      <span className="small muted exercise-row-meta">
                        {p.attempts} tentative{p.attempts > 1 ? 's' : ''}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
        </section>
      </div>

      <nav className="pager" aria-label="Notions voisines">
        {prev ? <a href={href.notion(prev.id)}>← {prev.titre}</a> : <span />}
        {next ? <a href={href.notion(next.id)}>{next.titre} →</a> : <span />}
      </nav>
    </article>
  );
}
