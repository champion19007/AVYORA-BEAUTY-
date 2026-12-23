import { startTransition, type FormEvent } from 'react';

/**
 * React empties a form's uncontrolled fields after its action runs, even when
 * the action refused the save, so a rejected article or price lost everything
 * typed. Submitting by hand skips that reset. Keep `action` on the form too:
 * it is what works before the page's JavaScript has loaded.
 */
export const keepFields = (action: (data: FormData) => void) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  startTransition(() => action(data));
};
