import type { Difficulte } from '../engine/index.ts';

const LABEL: Record<Difficulte, string> = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' };

export function DifficultyBadge({ level }: { level: Difficulte }) {
  return <span className={`badge badge-${level}`}>{LABEL[level]}</span>;
}
