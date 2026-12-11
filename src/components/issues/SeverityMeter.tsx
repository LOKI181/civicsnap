import { cn } from '@/lib/cn';
import { severityBand } from './meta';

const BAR_COLORS = {
  resolved: 'bg-teal',
  progress: 'bg-amber',
  open: 'bg-coral',
} as const;

export function SeverityMeter({
  score,
  compact = false,
  className,
}: {
  score: number;
  compact?: boolean;
  className?: string;
}) {
  const band = severityBand(score);
  const width = `${Math.min(100, Math.max(4, score * 10))}%`;

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft">
          Severity
        </span>
        <span className="flex items-baseline gap-1">
          <span className="font-display text-sm font-bold tabular-nums">{score}</span>
          {compact ? null : (
            <span className="text-[10px] text-ink-soft">/ 10 · {band.label}</span>
          )}
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-ink/10"
        role="meter"
        aria-valuemin={1}
        aria-valuemax={10}
        aria-valuenow={score}
        aria-label={`Severity ${score} out of 10, ${band.label}`}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-500', BAR_COLORS[band.tone])}
          style={{ width }}
        />
      </div>
    </div>
  );
}
