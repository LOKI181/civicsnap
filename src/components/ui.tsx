import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-xl border-2 font-semibold transition-[transform,box-shadow,background-color,color] duration-150 active:translate-x-0.5 active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-55';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border-ink bg-teal text-white shadow-stamp-sm hover:bg-teal-deep hover:shadow-stamp active:shadow-none',
  secondary:
    'border-ink bg-white text-ink shadow-stamp-sm hover:bg-paper-deep hover:shadow-stamp active:shadow-none',
  ghost: 'border-transparent bg-transparent text-ink hover:bg-ink/5',
  danger:
    'border-ink bg-coral text-white shadow-stamp-sm hover:bg-coral-deep hover:shadow-stamp active:shadow-none',
  subtle:
    'border-ink/20 bg-paper-deep text-ink hover:border-ink/40 hover:bg-mist/60',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-base',
};

export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles(variant, size, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<'div'>) {
  return (
    <div
      className={cn(
        'rounded-2xl border-2 border-ink/15 bg-white shadow-[0_1px_0_0_rgba(18,32,29,0.08)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

type BadgeTone = 'neutral' | 'open' | 'progress' | 'resolved' | 'ink' | 'amber';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'border-ink/15 bg-paper-deep text-ink-soft',
  open: 'border-coral/30 bg-coral-soft text-danger-ink',
  progress: 'border-amber/40 bg-amber-soft text-warn-ink',
  resolved: 'border-teal/30 bg-teal-soft text-teal-deep',
  ink: 'border-ink bg-ink text-paper',
  amber: 'border-amber/50 bg-amber text-ink',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em]',
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className="flex items-baseline justify-between gap-3 text-sm font-semibold text-ink"
      >
        <span>{label}</span>
        {hint ? <span className="text-[11px] font-normal text-ink-soft">{hint}</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-coral" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const CONTROL_CLASS =
  'w-full rounded-xl border-2 border-ink/20 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-soft/60 transition-colors hover:border-ink/35 focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20';

export function Input({ className, ...props }: ComponentPropsWithoutRef<'input'>) {
  return <input className={cn(CONTROL_CLASS, className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<'select'>) {
  return (
    <select className={cn(CONTROL_CLASS, 'appearance-none pr-9', className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: ComponentPropsWithoutRef<'textarea'>) {
  return <textarea className={cn(CONTROL_CLASS, 'min-h-24 resize-y', className)} {...props} />;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-soft" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {label}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-ink/10', className)}
      aria-hidden
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  illustration,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
  illustration?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink/20 bg-paper-deep/40 px-6 py-14 text-center',
        className,
      )}
    >
      {illustration ? (
        <div className="mb-4 text-ink/40" aria-hidden>{illustration}</div>
      ) : icon ? (
        <div className="mb-3 text-teal">{icon}</div>
      ) : null}
      <h3 className="font-display text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-soft">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

// Pre-built empty states for common scenarios
export function EmptyFeedState({ action }: { action?: ReactNode }) {
  return (
    <EmptyState
      illustration={
        <svg viewBox="0 0 120 120" className="size-24" fill="none" aria-hidden>
          <circle cx="60" cy="60" r="50" stroke="currentColor" strokeWidth="1.5" strokeDasharray="8 8" />
          <path d="M60 30v30M45 45l15 15-15 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      }
      title="No civic signals yet"
      description="Be the first to document a local problem. One photo is enough to start the public record."
      action={action}
    />
  );
}

export function EmptyFilterState({ action }: { action?: ReactNode }) {
  return (
    <EmptyState
      illustration={
        <svg viewBox="0 0 120 120" className="size-24" fill="none" aria-hidden>
          <rect x="15" y="15" width="90" height="90" rx="8" stroke="currentColor" strokeWidth="1.5" />
          <path d="M35 50h50M35 60h50M35 70h50" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="75" cy="85" r="5" fill="currentColor" />
        </svg>
      }
      title="No reports match those filters"
      description="Try clearing the search or category filter. The record may still have the issue under a different category."
      action={action}
    />
  );
}

export function EmptyQueueState({ action }: { action?: ReactNode }) {
  return (
    <EmptyState
      illustration={
        <svg viewBox="0 0 120 120" className="size-24" fill="none" aria-hidden>
          <path d="M20 90h80M40 90V40a10 10 0 0 1 10-10h20a10 10 0 0 1 10 10v50" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="60" cy="60" r="15" stroke="currentColor" strokeWidth="1.5" />
          <path d="M60 50v10M55 60h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      }
      title="Queue is clear"
      description="No reports match this filter. Check another status or reset the search."
      action={action}
    />
  );
}

export function EmptySearchState({ action }: { action?: ReactNode }) {
  return (
    <EmptyState
      illustration={
        <svg viewBox="0 0 120 120" className="size-24" fill="none" aria-hidden>
          <circle cx="60" cy="60" r="35" stroke="currentColor" strokeWidth="2" />
          <path d="M78 78l22 22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M50 60h20M60 50v20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      }
      title="No results found"
      description="Try different keywords or check the spelling."
      action={action}
    />
  );
}

export function OfflineState({ onRetry }: { onRetry?: () => void }) {
  return (
    <EmptyState
      illustration={
        <svg viewBox="0 0 120 120" className="size-24" fill="none" aria-hidden>
          <rect x="20" y="25" width="80" height="70" rx="6" stroke="currentColor" strokeWidth="2" />
          <path d="M35 40h50M35 50h30M35 60h50" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M60 95v-20M50 85h20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      }
      title="You're offline"
      description="Live reports need a connection. Pages you already opened still load from the cache."
      action={
        onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        ) : undefined
      }
    />
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousActive = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables || focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 30);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      window.clearTimeout(focusTimer);
      previousActive?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
  } as const;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          'relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border-2 border-ink bg-paper p-5 shadow-stamp-lg sm:rounded-2xl sm:p-6',
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="font-display text-xl font-bold tracking-tight">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm text-ink-soft">
                {description}
              </p>
            ) : null}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X className="size-4" aria-hidden />
          </Button>
        </div>
        <div className="mt-4">{children}</div>
        {footer ? <div className="mt-6">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
