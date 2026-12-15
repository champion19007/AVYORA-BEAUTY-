'use client';

import { useId, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Email sign-up (double opt-in: the server emails a confirmation link). Used
 * in the footer and the routine finder's unlock step, so labels and size are
 * props. Always on a dark surface.
 */
export function NewsletterForm({
  heading = 'Newsletter',
  buttonLabel = 'Sign up',
  placeholder = 'you@example.com',
  large = false,
  onSubscribed,
}: {
  heading?: string | null;
  buttonLabel?: string;
  placeholder?: string;
  large?: boolean;
  /** Called once the server has accepted the address. */
  onSubscribed?: () => void;
}) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, consent }),
    }).catch(() => null);
    const json = await res?.json().catch(() => null);
    setBusy(false);
    setMessage(
      res?.ok
        ? { ok: true, text: json?.message }
        : { ok: false, text: json?.error?.message ?? 'Could not sign you up. Try again.' }
    );
    if (res?.ok) onSubscribed?.();
  };

  const control = large ? 'h-12 text-base' : 'h-11 text-base';
  return (
    <form
      onSubmit={submit}
      className={cn(large ? 'w-full max-w-[560px]' : 'mt-6 max-w-sm')}
      aria-labelledby={heading ? `${id}-heading` : undefined}
      aria-label={heading ? undefined : buttonLabel}
    >
      {heading && (
        <p id={`${id}-heading`} className="text-nv-small uppercase tracking-wider text-nv-faint">
          {heading}
        </p>
      )}
      <div className={cn('flex flex-col gap-2 sm:flex-row', heading && 'mt-2')}>
        <label htmlFor={`${id}-email`} className="sr-only">
          Email address
        </label>
        <input
          id={`${id}-email`}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={cn(
            'nv-focus-light min-w-0 flex-1 rounded-full bg-white/10 px-5 text-white placeholder:text-white/55',
            control
          )}
          placeholder={placeholder}
        />
        <button
          type="submit"
          disabled={!consent || busy}
          className={cn(
            'nv-focus-light shrink-0 rounded-full bg-white px-6 font-medium text-nv-ink transition-colors hover:bg-white/90 disabled:opacity-50',
            control
          )}
        >
          {buttonLabel}
        </button>
      </div>
      <label
        className={cn('mt-3 flex min-h-[44px] items-start gap-2.5 text-white/75', large ? 'text-nv-small' : 'text-xs')}
      >
        <input
          type="checkbox"
          autoComplete="off"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0"
        />
        <span>Email me Avyora news. I can unsubscribe from any email.</span>
      </label>
      {message && (
        <p
          role={message.ok ? 'status' : 'alert'}
          className={cn('mt-2 text-white/90', large ? 'text-nv-small' : 'text-xs')}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
