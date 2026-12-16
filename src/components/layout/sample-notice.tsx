'use client';

import { useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { IS_SAMPLE_CATALOGUE, isShopPath } from '@/lib/catalogue-mode';

const DISMISS_KEY = 'avyora:sample-notice-dismissed';

const readDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
};
const noSubscription = () => () => {};

/**
 * Shown on the shopping pages (listing, product, compare and checkout) while the sample catalogue is in use
 * (lib/catalogue-mode.ts), so sample inventory is never mistaken for real
 * products. Rendered in-flow as a slim, dismissible bar so it never overlaps
 * products, buttons or the footer.
 */
export function SampleNotice() {
  const pathname = usePathname() ?? '';
  // Server render shows the notice; the browser then reads this session's dismissal without a mismatch.
  const dismissedBefore = useSyncExternalStore(noSubscription, readDismissed, () => false);
  const [dismissedNow, setDismissed] = useState(false);
  const dismissed = dismissedBefore || dismissedNow;

  if (!IS_SAMPLE_CATALOGUE || !isShopPath(pathname) || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {}
  };

  return (
    <div role="note" className="w-full border-b border-nv-line bg-nv-accent-soft px-4 py-1 text-nv-ink">
      <div className="mx-auto flex max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] items-center justify-between gap-2">
        <p className="min-w-0 text-xs font-medium leading-snug text-nv-ink">
          Preview shop: products shown are samples, not real stock.
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss preview notice"
          className="nv-focus -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-nv-muted transition-colors hover:bg-nv-card/70 hover:text-nv-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
