import type { ExerciseProgress } from '../store/progress.ts';

/** État d'un exercice : réussi, tenté, ou pas commencé. */
export function StatusIcon({ progress }: { progress: ExerciseProgress }) {
  if (progress.solved) {
    return (
      <span className="status status-solved" title="Réussi">
        ✓<span className="sr-only">Réussi</span>
      </span>
    );
  }
  if (progress.attempts > 0) {
    return (
      <span className="status status-tried" title={`${progress.attempts} tentative(s)`}>
        •<span className="sr-only">Tenté, pas encore réussi</span>
      </span>
    );
  }
  return (
    <span className="status status-todo" title="À faire">
      ○<span className="sr-only">À faire</span>
    </span>
  );
}
