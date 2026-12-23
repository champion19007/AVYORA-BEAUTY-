'use client';

import { createContext, useContext } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { Toaster } from '@/components/ui/toaster';
import { isConsolePath } from './console-path';

/**
 * Tells descendants whether a SessionProvider is mounted above them.
 *
 * `useSession` throws when there is no provider, and hooks cannot be called
 * conditionally, so components that need the session read this first and only
 * render their session-aware child when it is true.
 */
export const AuthAvailableContext = createContext(false);
export const useAuthAvailable = () => useContext(AuthAvailableContext);

export type ClientLayoutProps = {
  children: React.ReactNode;
  /**
   * SessionProvider polls /api/auth/session. When auth is unconfigured that
   * endpoint returns 500, so mounting the provider anyway would log an error
   * on every page load. Gate it instead.
   */
  authEnabled: boolean;
  /**
   * The "deliver to" indicator, rendered on the server and passed in as an
   * element. This wrapper is a client component, so it cannot await the
   * customer's default address itself — receiving it as a prop keeps the
   * query, and the address, on the server.
   */
  deliverTo?: React.ReactNode;
  /** The redesign footer, rendered on the server by the root layout (redesign only). */
  footer?: React.ReactNode;
};

/** Still rendered on the server; only its JavaScript is a separate download. */
const ShopShell = dynamic(() => import('./shop-shell').then((m) => m.ShopShell));

/**
 * This used to gate everything behind `if (!mounted) return null`, which meant
 * the server rendered an empty document: no header, no footer, no product
 * copy. Search engines saw a blank page, the prerendered HTML was a shell, and
 * nothing painted until hydration finished.
 *
 * The gate was presumably there to dodge a theme hydration mismatch, but
 * next-themes already handles that via `suppressHydrationWarning` on <html>
 * plus its inline pre-paint script. Client-only state (cart, wishlist, user)
 * starts empty on both server and client and is filled from localStorage in an
 * effect, so it hydrates consistently without a gate.
 */
export function ClientLayoutWrapper(props: ClientLayoutProps) {
  const pathname = usePathname();

  /*
   * The staff consoles get none of the shop. Someone packing parcels has no use
   * for a promotional banner, a category mega-menu or a newsletter footer, and
   * the consoles sign in with their own cookie (lib/staff-auth), so the
   * customer's session and bag were two requests per page for nothing.
   */
  if (isConsolePath(pathname)) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <main className="w-full">{props.children}</main>
        <Toaster />
      </div>
    );
  }

  return <ShopShell {...props} pathname={pathname} />;
}
