interface ProgressBarProps {
  solved: number;
  total: number;
  label: string;
}

export function ProgressBar({ solved, total, label }: ProgressBarProps) {
  const pct = total === 0 ? 0 : Math.round((solved / total) * 100);
  return (
    <div className="progress">
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={solved}
        aria-valuetext={`${solved} sur ${total}`}
      >
        <div className={`progress-fill${pct === 100 ? ' done' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="progress-text small">
        {solved}/{total}
      </span>
    </div>
  );
}
