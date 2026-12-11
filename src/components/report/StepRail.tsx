import { Camera, Check, MapPin, Send, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';

const STEPS = [
  { id: 1, label: 'Photo', icon: Camera },
  { id: 2, label: 'Details', icon: SlidersHorizontal },
  { id: 3, label: 'Location', icon: MapPin },
  { id: 4, label: 'Review', icon: Send },
] as const;

export function StepRail({
  current,
  maxReached,
  onStepClick,
}: {
  current: number;
  maxReached: number;
  onStepClick: (step: number) => void;
}) {
  return (
    <nav aria-label="Report steps">
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const done = step.id < current;
          const active = step.id === current;
          const reachable = step.id <= maxReached && step.id !== current;

          return (
            <li key={step.id} className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => reachable && onStepClick(step.id)}
                disabled={!reachable}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex min-w-0 flex-1 items-center gap-2 rounded-xl border-2 px-2 py-2 text-left transition-colors sm:px-3',
                  active
                    ? 'border-ink bg-ink text-paper'
                    : done
                      ? 'border-teal/30 bg-teal-soft text-teal-deep'
                      : 'border-ink/10 bg-white/60 text-ink-soft',
                  reachable && 'hover:border-ink/40',
                )}
              >
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-bold',
                    active
                      ? 'border-paper/40 bg-paper/15'
                      : done
                        ? 'border-teal/40 bg-white/60'
                        : 'border-ink/15 bg-white',
                  )}
                >
                  {done ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : (
                    <Icon className="size-3.5" aria-hidden />
                  )}
                </span>
                <span className="hidden truncate text-xs font-semibold sm:inline">
                  {step.label}
                </span>
                <span className="sr-only sm:hidden">
                  Step {step.id}: {step.label}
                </span>
              </button>
              {index < STEPS.length - 1 ? (
                <span
                  className={cn(
                    'h-0.5 w-2 shrink-0 rounded-full sm:w-4',
                    step.id < current ? 'bg-teal/50' : 'bg-ink/15',
                  )}
                  aria-hidden
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
