'use client';

import { SessionProvider } from 'next-auth/react';
import { AppProvider } from '@/lib/store';
import { AnnouncementBar } from './announcement-bar';
import { Header } from './header';
import { Footer } from './footer';
import { CartDrawer } from '../cart-drawer';
import { Toaster } from '@/components/ui/toaster';
import { REDESIGN } from '@/lib/redesign';
import { SiteHeader } from '@/components/nv/shell/site-header';
import { SampleNotice } from '@/components/layout/sample-notice';
import { AuthAvailableContext, type ClientLayoutProps } from './client-layout-wrapper';

/** Wraps children in SessionProvider only when sign-in is actually available. */
function MaybeSession({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  return (
    <AuthAvailableContext.Provider value={enabled}>
      {/*
        No refetch on window focus: sessions are database-backed, so each
        check is a query, and focus refetches doubled the session calls of a
        page view for no change in who is signed in.
      */}
      {enabled ? <SessionProvider refetchOnWindowFocus={false}>{children}</SessionProvider> : children}
    </AuthAvailableContext.Provider>
  );
}

/**
 * The shop's layout, with the customer's session and bag. The sign-in pages use
 * it too, without the header and footer.
 *
 * Loaded on demand by ClientLayoutWrapper, so the staff consoles never
 * download the header, the bag or the catalogue behind it.
 */
export function ShopShell({
  children,
  authEnabled,
  deliverTo,
  footer,
  pathname,
}: ClientLayoutProps & { pathname: string }) {
  /*
   * A nav bar on a sign-in page is an invitation to wander off
   * mid-authentication, so those pages render without the shop's chrome.
   */
  const isStaffSignIn = pathname.startsWith('/admin-login');
  const isBareLayout = isStaffSignIn || pathname.startsWith('/login') || pathname.startsWith('/signup');

  if (isBareLayout) {
    return (
      // Staff sign-in has its own cookie session, so the customer one is not looked up there.
      <MaybeSession enabled={authEnabled && !isStaffSignIn}>
        <AppProvider>
          <div className="min-h-screen bg-background text-foreground flex items-center justify-center transition-colors duration-300">
            <main className={isStaffSignIn ? 'w-full' : 'w-full animate-in fade-in duration-700'}>{children}</main>
            <Toaster />
          </div>
        </AppProvider>
      </MaybeSession>
    );
  }

  // Redesign shell (NEXT_PUBLIC_REDESIGN=1): measured header and menu, server-rendered footer,
  // no announcement bar (its delivery line moves to the footer), no route-change fade.
  if (REDESIGN) {
    return (
      <MaybeSession enabled={authEnabled}>
        <AppProvider>
          <div className="flex min-h-screen w-full flex-col bg-nv-page text-nv-ink">
            <a
              href="#main"
              className="nv-focus sr-only z-50 rounded-nv-pill bg-nv-accent px-6 py-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
            >
              Skip to content
            </a>
            <SiteHeader />
            <SampleNotice />
            <main id="main" className="w-full flex-1">
              {children}
            </main>
            {footer}
            <CartDrawer />
            <Toaster />
          </div>
        </AppProvider>
      </MaybeSession>
    );
  }

  return (
    <MaybeSession enabled={authEnabled}>
      <AppProvider>
        <div className="flex min-h-screen w-full flex-col bg-background text-foreground transition-colors duration-200">
          <AnnouncementBar />
          <Header deliverTo={deliverTo} />
          <SampleNotice />
          <main key={pathname} className="w-full flex-1">
            {children}
          </main>
          <Footer />
          <CartDrawer />
          <Toaster />
        </div>
      </AppProvider>
    </MaybeSession>
  );
}
