import { AlertTriangle, Sparkles, Wand2 } from 'lucide-react';
import { Badge, Button, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { CATEGORY_META } from '@/lib/constants';
import type { TriageEnvelope } from '@/lib/types';

export function TriageSummaryCard({
  triaging,
  envelope,
  canApply,
  onApply,
}: {
  triaging: boolean;
  envelope: TriageEnvelope | null;
  canApply?: boolean;
  onApply?: () => void;
}) {
  if (triaging) {
    return (
      <div className="flex items-center gap-3 rounded-xl border-2 border-teal/25 bg-teal-soft/50 px-4 py-3">
        <Spinner label="Analysing the photo with AI triage…" />
      </div>
    );
  }

  if (!envelope) return null;

  const isAi = envelope.source === 'ai';
  const confidence = Math.round(envelope.result.confidence * 100);

  return (
    <div
      className={cn(
        'rounded-xl border-2 px-4 py-3.5',
        isAi ? 'border-teal/30 bg-teal-soft/40' : 'border-amber/40 bg-amber-soft/60',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
          {isAi ? (
            <Sparkles className="size-4 text-teal-deep" aria-hidden />
          ) : (
            <AlertTriangle className="size-4 text-[#7a4d09]" aria-hidden />
          )}
          {isAi ? 'AI triage draft' : 'Offline draft'}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={isAi ? 'resolved' : 'amber'}>
            {CATEGORY_META[envelope.result.category].label}
          </Badge>
          <Badge tone="neutral">Severity {envelope.result.severity_score}/10</Badge>
          {isAi ? <Badge tone="neutral">{confidence}% confidence</Badge> : null}
        </div>
      </div>

      {envelope.note ? (
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{envelope.note}</p>
      ) : null}

      {envelope.result.observed_hazards.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {envelope.result.observed_hazards.map((hazard) => (
            <li
              key={hazard}
              className="rounded-full border border-ink/15 bg-white/70 px-2.5 py-0.5 text-[11px] text-ink-soft"
            >
              {hazard}
            </li>
          ))}
        </ul>
      ) : null}

      <p className="mt-2.5 text-[11px] leading-relaxed text-ink-soft">
        Drafts are preliminary. A citizen or reviewer must verify the category, severity and
        wording before anything is filed. {isAi && envelope.model ? `Model: ${envelope.model}.` : ''}
        {envelope.latency_ms ? ` ${(envelope.latency_ms / 1000).toFixed(1)}s.` : ''}
      </p>

      {canApply && onApply ? (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={onApply}
          icon={<Wand2 className="size-4" aria-hidden />}
        >
          Apply this draft to the form
        </Button>
      ) : null}
    </div>
  );
}
