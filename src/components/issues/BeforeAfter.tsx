import { useId, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';

/**
 * Accessible before/after comparison. A native range input drives the clip
 * position, so keyboard and screen-reader users get the same evidence view.
 */
export function BeforeAfter({
  beforeUrl,
  afterUrl,
  alt,
  className,
}: {
  beforeUrl: string;
  afterUrl: string;
  alt: string;
  className?: string;
}) {
  const [position, setPosition] = useState(55);
  const inputId = useId();

  return (
    <figure className={className}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-ink/20 bg-paper-deep">
        <img
          decoding="async"
          src={beforeUrl}
          alt={`${alt} — before`}
          className="absolute inset-0 size-full object-cover"
        />
        <img
          decoding="async"
          src={afterUrl}
          alt={`${alt} — after`}
          className="absolute inset-0 size-full object-cover"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        />
        <span className="pointer-events-none absolute left-3 top-3 rounded-md border border-ink bg-paper/95 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
          Before
        </span>
        <span className="pointer-events-none absolute right-3 top-3 rounded-md border border-ink bg-teal px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white">
          After
        </span>
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#ffffff] shadow-[0_0_0_1px_rgba(18,32,29,0.55)]"
          style={{ left: `${position}%` }}
          aria-hidden
        >
          <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-stamp-sm">
            <ArrowLeftRight className="size-4" aria-hidden />
          </span>
        </div>

        <label htmlFor={inputId} className="sr-only">
          Before and after comparison slider
        </label>
        <input
          id={inputId}
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(event) => setPosition(Number(event.target.value))}
          aria-valuetext={`Showing ${position}% of the after photo`}
          className="absolute inset-x-0 bottom-0 h-12 w-full cursor-ew-resize appearance-none bg-gradient-to-t from-ink/55 to-transparent px-3 pb-2 opacity-90 focus-visible:opacity-100"
        />
      </div>
      <figcaption className="mt-2 text-xs text-ink-soft">
        Drag the slider to compare the original report with the resolution evidence.
      </figcaption>
    </figure>
  );
}
