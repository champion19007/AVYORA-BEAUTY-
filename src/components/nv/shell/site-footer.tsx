import Link from 'next/link';
import { SUPPORT_EMAIL } from '@/data/business-info';
import { ACCOUNT_NAV, LEGAL_NAV, PRIMARY_NAV } from './nav';
import { NewsletterForm } from './newsletter-form';

/**
 * The redesign footer, a server component (rendered by the root layout and
 * passed into the client shell, so it ships no JavaScript). Reference
 * hierarchy: 48 px wordmark and contact on the left, three link columns at a
 * 38 px pitch. The reference sits on a dark photograph; until approved
 * Avyora photography exists this uses the ink colour as the surface.
 */
export function SiteFooter() {
  const columns = [
    { heading: 'Shop', links: PRIMARY_NAV },
    { heading: 'Your account', links: ACCOUNT_NAV },
    { heading: 'Policies', links: LEGAL_NAV },
  ];
  return (
    <footer className="flex flex-col justify-between bg-nv-ink font-nv text-white">
      <div className="mx-auto grid w-full max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] gap-10 px-nv-gutter pb-12 pt-14 lg:grid-cols-[1fr_auto] lg:gap-16 lg:pb-16 lg:pt-20">
        <div className="min-w-0">
          <Link
            href="/"
            className="nv-focus-light inline-flex min-h-[44px] items-center font-wordmark text-nv-wordmark-lg"
          >
            Avyora
          </Link>
          <p className="mt-6 text-nv-small uppercase tracking-wider text-nv-faint">Support</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="nv-focus-light mt-1 inline-flex min-h-[44px] items-center break-all text-nv-intro hover:text-nv-faint"
          >
            {SUPPORT_EMAIL}
          </a>
          {process.env.NEXT_PUBLIC_NEWSLETTER === '1' && <NewsletterForm />}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:gap-16">
          {columns.map((c) => (
            <nav key={c.heading} aria-label={c.heading}>
              <h2 className="text-nv-small font-semibold uppercase tracking-wider text-nv-faint">{c.heading}</h2>
              <ul className="mt-3 space-y-1">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="nv-focus-light inline-flex min-h-[44px] items-center text-nv-label text-white/90 hover:text-white md:min-h-[36px]"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex w-full max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] flex-col gap-2 px-nv-gutter py-6 text-nv-small text-white/75 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Avyora</p>
          <p>Prices are confirmed at checkout.</p>
        </div>
      </div>
    </footer>
  );
}
