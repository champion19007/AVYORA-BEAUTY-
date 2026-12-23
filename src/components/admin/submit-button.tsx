'use client';

import { useFormStatus } from 'react-dom';
import { Button, type ButtonProps } from '@/components/ui/button';

/**
 * The submit button for staff forms: says it is working the moment it is
 * pressed, and cannot be pressed twice. It reads the form it sits in, so a
 * server-rendered page can use it without becoming a client component.
 *
 * `unstyled` renders a plain <button>, for pages that bring their own classes.
 */
export function SubmitButton({
  pendingLabel = 'Saving…',
  unstyled = false,
  disabled,
  children,
  variant,
  size,
  ...props
}: Omit<ButtonProps, 'type' | 'asChild'> & { pendingLabel?: React.ReactNode; unstyled?: boolean }) {
  const { pending } = useFormStatus();
  const shared = { ...props, type: 'submit' as const, disabled: disabled || pending, 'aria-busy': pending };
  const content = pending ? pendingLabel : children;

  if (unstyled) return <button {...shared}>{content}</button>;
  return (
    <Button {...shared} variant={variant} size={size}>
      {content}
    </Button>
  );
}
