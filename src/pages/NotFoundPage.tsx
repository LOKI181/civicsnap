import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { buttonStyles } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found · CivicSnap');

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:py-24">
      <span className="mx-auto grid size-16 place-items-center rounded-2xl border-2 border-ink bg-amber-soft shadow-stamp-sm">
        <Compass className="size-8" aria-hidden />
      </span>
      <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.24em] text-ink-soft">
        404 · Off the map
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
        This street does not exist
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
        The page you followed is missing. The public feed and the report flow are still a tap away.
      </p>
      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
        <Link to="/" className={buttonStyles('primary', 'md')}>
          <Home className="size-4" aria-hidden />
          Back home
        </Link>
        <Link to="/feed" className={buttonStyles('secondary', 'md')}>
          Open the public feed
        </Link>
      </div>
    </div>
  );
}
