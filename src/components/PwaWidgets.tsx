import { Download, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui';
import { useInstallPrompt, useOnlineStatus } from '@/hooks/usePwa';

export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      className="border-b border-ink/15 bg-amber-soft"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-xs text-ink">
        <WifiOff className="size-3.5 shrink-0" aria-hidden />
        <p>
          <span className="font-semibold">You are offline.</span>{' '}
          <span className="text-ink-soft">
            Pages you already opened still load. New reports need a connection.
          </span>
        </p>
      </div>
    </div>
  );
}

export function InstallAppButton({ className }: { className?: string }) {
  const { canInstall, promptInstall } = useInstallPrompt();
  if (!canInstall) return null;

  return (
    <Button
      variant="secondary"
      size="sm"
      className={className}
      onClick={() => void promptInstall()}
      icon={<Download className="size-3.5" aria-hidden />}
    >
      Install app
    </Button>
  );
}