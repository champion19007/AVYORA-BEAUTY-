'use client';

import { useId, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AccordionItem = { id: string; question: string; answer: React.ReactNode };

/**
 * The reference FAQ: white rows, radius 18, 8 px apart, an ink circular
 * toggle (+ closed, − open), one item open at a time. Each question is a
 * real button with aria-expanded and aria-controls; the answer is a region
 * labelled by it. Height animates with CSS grid rows, and not at all under
 * reduced motion.
 */
export function Accordion({
  items,
  headingLevel: H = 'h3',
  defaultOpen = null,
}: {
  items: AccordionItem[];
  headingLevel?: 'h2' | 'h3' | 'h4';
  defaultOpen?: string | null;
}) {
  const [open, setOpen] = useState<string | null>(defaultOpen);
  const base = useId();
  return (
    <div className="flex flex-col gap-nv-gap">
      {items.map((item) => {
        const expanded = open === item.id;
        const buttonId = `${base}-${item.id}-button`;
        const panelId = `${base}-${item.id}-panel`;
        return (
          <div key={item.id} className="rounded-nv-card border border-nv-line bg-nv-card px-5 sm:px-6">
            <H className="m-0">
              <button
                id={buttonId}
                type="button"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : item.id)}
                className="nv-focus flex min-h-[44px] w-full items-center justify-between gap-4 py-5 text-left font-headline text-base font-semibold text-nv-ink sm:text-lg"
              >
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-nv-accent-soft text-nv-accent"
                >
                  {expanded ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </span>
              </button>
            </H>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!expanded}
              className={cn('nv-motion text-nv-body text-nv-muted', expanded && 'pb-5')}
            >
              <div className="max-w-[560px]">{item.answer}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
