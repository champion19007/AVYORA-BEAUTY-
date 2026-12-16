'use client';

import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { FREE_DELIVERY_LINE } from '@/lib/money';

/*
 * Only what checkout actually applies. Buy 2 Get 3rd Free, "up to 33% off",
 * free gifts and bundle savings were advertised here, but no order ever
 * received them: there is no promotion engine, gift fulfilment or bundle
 * pricing yet (audit #07). They return when that exists (prompt 29).
 */
const MESSAGES = [FREE_DELIVERY_LINE, 'Not sure where to start? Try the routine finder'];

export function AnnouncementBar() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % MESSAGES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center justify-between gap-2 bg-primary px-2 py-1.5 text-xs font-medium text-primary-foreground transition-colors duration-200">
      <button
        type="button"
        aria-label="Previous announcement"
        onClick={() => setIndex((prev) => (prev - 1 + MESSAGES.length) % MESSAGES.length)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-80"
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 text-center text-[11px] leading-snug sm:text-xs">{MESSAGES[index]}</div>
      <button
        type="button"
        aria-label="Next announcement"
        onClick={() => setIndex((prev) => (prev + 1) % MESSAGES.length)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-80"
      >
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
