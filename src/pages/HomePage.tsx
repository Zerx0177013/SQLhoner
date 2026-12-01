/** Accueil : le parcours des 14 notions, avec progression. */
import { DifficultyBadge } from '../components/DifficultyBadge.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { StatusIcon } from '../components/StatusIcon.tsx';
import { groupByNotion, NOTIONS } from '../engine/index.ts';
import type { Content } from '../store/hooks.ts';
import { href, progressStore, useProgress } from '../store/hooks.ts';
import { getExercise, statsFor } from '../store/progress.ts';

export function HomePage({ content }: { content: Content }) {
  const progress = useProgress();
  const groups = groupByNotion(content.exercises);
  const all = statsFor(
    progress,
    content.exercises.map((e) => e.id),
  );
  const titleOf = (id: string) => content.lessons.find((l) => l.notion === id)?.titre;

  return (
    <div className="home">
      <section className="hero">
        <h1>Maîtriser les jointures SQL</h1>
        <p>
          Quatorze notions, de l’<code>INNER JOIN</code> aux pièges du <code>LEFT JOIN</code> et aux requêtes <code>LATERAL</code>. Chaque
          notion commence par une courte leçon, puis des exercices exécutés directement dans ton navigateur (PostgreSQL).
        </p>
        <div className="hero-progress">
          <span>Progression globale</span>
          <ProgressBar solved={all.solved} total={all.total} label="Progression globale" />
        </div>
      </section>

      <ol className="notion-list">
        {NOTIONS.map((n, idx) => {
          const exercises = groups.get(n.id) ?? [];
          const st = statsFor(
            progress,
            exercises.map((e) => e.id),
          );
          return (
            <li key={n.id} className={`notion-card${st.total > 0 && st.solved === st.total ? ' complete' : ''}`}>
              <div className="notion-card-head">
                <span className="notion-num" aria-hidden="true">
                  {idx + 1}
                </span>
                <h2>
                  <a href={href.notion(n.id)}>
                    <span className="sr-only">Notion {idx + 1} : </span>
                    {titleOf(n.id) ?? n.titre}
                  </a>
                </h2>
              </div>
              <ProgressBar solved={st.solved} total={st.total} label={`Progression : ${n.titre}`} />
              <ul className="exercise-chips">
                {exercises.map((e) => (
                  <li key={e.id}>
                    <a href={href.exercise(e.id)} className="exercise-chip">
                      <StatusIcon progress={getExercise(progress, e.id)} />
                      <span className="chip-title">{e.titre}</span>
                      <DifficultyBadge level={e.difficulte} />
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>

      {content.errors.length > 0 && (
        <div className="alert alert-warn">
          <strong>{content.errors.length} exercice(s) invalide(s) ignoré(s)</strong>
          <ul>
            {content.errors.map((e) => (
              <li key={e.path}>
                <code>{e.path}</code> : {e.errors.join(' ; ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="reset-line">
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={() => {
            if (window.confirm('Effacer toute ta progression (réussites, requêtes, indices) ?')) progressStore.reset();
          }}
        >
          Réinitialiser la progression
        </button>
      </p>
    </div>
  );
}
