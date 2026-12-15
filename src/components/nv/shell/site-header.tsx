'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as RadixDialog from '@radix-ui/react-dialog';
import { Heart, Search, ShoppingBag, User, X } from 'lucide-react';
import { AccountMenu } from '@/components/account-menu';
import { CATEGORIES, CONCERNS } from '@/data/mock-data';
import { activeCategories, activeConcerns } from '@/lib/catalogue';
import { useApp } from '@/lib/store';
import { SUPPORT_EMAIL } from '@/data/business-info';
import { PRIMARY_NAV } from './nav';

/**
 * Clean clinical-botanical header.
 *
 * Mobile keeps only the Avyora wordmark, bag and menu button visible with
 * 44x44px minimum tap targets; search, account and wishlist live inside the
 * menu on phones and appear directly in the bar from `md` upward.
 */
export function SiteHeader() {
  const { cart, wishlist, setCartOpen } = useApp();
  const count = cart.reduce((n, l) => n + l.quantity, 0);
  const control =
    'nv-focus relative flex h-11 w-11 items-center justify-center rounded-full text-nv-ink transition-colors duration-nv-control hover:bg-nv-accent-soft hover:text-nv-accent nv-motion';

  const badge = (n: number) =>
    n > 0 && (
      <span
        aria-hidden="true"
        className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-nv-accent px-1 text-center text-[11px] font-semibold leading-[18px] text-white"
      >
        {n > 99 ? '99+' : n}
      </span>
    );

  return (
    <header className="sticky top-0 z-30 h-nv-header w-full border-b border-nv-line bg-nv-page/95 font-nv text-nv-ink backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] items-center justify-between gap-2 px-nv-gutter">
        <Link href="/" className="nv-focus inline-flex min-h-[44px] items-center font-wordmark text-nv-wordmark">
          Avyora
        </Link>
        <nav aria-label="Shortcuts" className="flex items-center gap-1 md:gap-2">
          <Link
            href="/collections"
            className="nv-focus mr-2 hidden min-h-[44px] items-center rounded-full px-3 text-nv-label text-nv-ink transition-colors hover:bg-nv-accent-soft hover:text-nv-accent md:inline-flex"
          >
            Shop
          </Link>
          <div className="hidden md:flex md:items-center md:gap-1">
            <SearchDialog control={control} />
            <AccountMenu className={control} />
            <Link
              href="/wishlist"
              className={control}
              aria-label={`Wishlist${wishlist.length ? `, ${wishlist.length} saved` : ''}`}
            >
              <Heart className="h-5 w-5" aria-hidden="true" />
              {badge(wishlist.length)}
            </Link>
          </div>
          <button
            type="button"
            className={control}
            onClick={() => setCartOpen(true)}
            aria-label={`Bag${count ? `, ${count} item${count === 1 ? '' : 's'}` : ', empty'}`}
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {badge(count)}
          </button>
          <MenuOverlay bagCount={count} openBag={() => setCartOpen(true)} wishlistCount={wishlist.length} />
        </nav>
      </div>
    </header>
  );
}

function MenuOverlay({
  bagCount,
  openBag,
  wishlistCount,
}: {
  bagCount: number;
  openBag: () => void;
  wishlistCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    const previous = { overflow: root.style.overflow, paddingRight: root.style.paddingRight };
    root.style.overflow = 'hidden';
    if (gap > 0) root.style.paddingRight = `${gap}px`;
    return () => {
      root.style.overflow = previous.overflow;
      root.style.paddingRight = previous.paddingRight;
    };
  }, [open]);

  const submitMenuSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = menuQuery.trim();
    if (!trimmed) return;
    setOpen(false);
    setMenuQuery('');
    router.push(`/collections?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <RadixDialog.Root open={open} onOpenChange={setOpen}>
      <RadixDialog.Trigger
        className="nv-focus flex h-11 w-11 flex-col items-center justify-center gap-[5px] rounded-full transition-colors hover:bg-nv-accent-soft"
        aria-label="Menu"
      >
        <span aria-hidden="true" className="block h-[1.75px] w-5 rounded-full bg-nv-ink" />
        <span aria-hidden="true" className="block h-[1.75px] w-5 rounded-full bg-nv-ink" />
        <span aria-hidden="true" className="block h-[1.75px] w-5 rounded-full bg-nv-ink" />
      </RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]" />
        <RadixDialog.Content
          className="nv-motion fixed inset-0 z-50 flex max-h-[100dvh] flex-col overflow-y-auto bg-nv-page font-nv text-nv-ink data-[state=open]:animate-nv-overlay-in data-[state=closed]:animate-nv-overlay-out sm:inset-x-0 sm:bottom-auto sm:max-h-[90dvh] sm:border-b sm:border-nv-line sm:shadow-luxe-lg"
          aria-describedby={undefined}
        >
          <RadixDialog.Title className="sr-only">Menu</RadixDialog.Title>
          <div className="mx-auto flex h-nv-header w-full max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] shrink-0 items-center justify-between border-b border-nv-line px-nv-gutter">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="nv-focus inline-flex min-h-[44px] items-center font-wordmark text-nv-wordmark"
            >
              Avyora
            </Link>
            <RadixDialog.Close
              className="nv-focus flex h-11 w-11 items-center justify-center rounded-full hover:bg-nv-accent-soft"
              aria-label="Close menu"
            >
              <X className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </RadixDialog.Close>
          </div>

          <div className="mx-auto flex w-full max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] flex-1 flex-col justify-between gap-8 px-nv-gutter py-6 sm:py-10">
            <form role="search" onSubmit={submitMenuSearch} className="flex w-full max-w-lg gap-2 md:hidden">
              <label htmlFor="menu-search" className="sr-only">
                Search products or ingredients
              </label>
              <input
                id="menu-search"
                type="search"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="Search products, ingredients"
                className="nv-focus h-11 min-w-0 flex-1 rounded-full border border-nv-line bg-nv-card px-4 text-base text-nv-ink placeholder:text-nv-muted"
              />
              <button
                type="submit"
                className="nv-focus h-11 shrink-0 rounded-full bg-nv-accent px-5 text-sm font-medium text-white transition-colors hover:bg-nv-accent/90"
              >
                Search
              </button>
            </form>

            <nav aria-label="Main" className="flex flex-1 items-center sm:justify-center">
              <ul className="flex w-full flex-col gap-1 sm:items-center sm:gap-2">
                {PRIMARY_NAV.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className="nv-focus inline-flex min-h-[44px] items-center font-headline text-2xl font-bold tracking-tight text-nv-ink transition-colors hover:text-nv-accent sm:text-3xl"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="flex flex-col gap-5 border-t border-nv-line pt-5 sm:flex-row sm:items-end sm:justify-between">
              <ul className="flex flex-wrap gap-2 text-nv-label">
                <li>
                  <Link
                    href="/account"
                    onClick={() => setOpen(false)}
                    className="nv-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-nv-line bg-nv-card px-4 text-sm font-medium text-nv-ink hover:border-nv-accent hover:text-nv-accent"
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    Account
                  </Link>
                </li>
                <li>
                  <Link
                    href="/wishlist"
                    onClick={() => setOpen(false)}
                    className="nv-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-nv-line bg-nv-card px-4 text-sm font-medium text-nv-ink hover:border-nv-accent hover:text-nv-accent"
                  >
                    <Heart className="h-4 w-4" aria-hidden="true" />
                    Wishlist{wishlistCount ? ` (${wishlistCount})` : ''}
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openBag();
                    }}
                    className="nv-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-nv-line bg-nv-card px-4 text-sm font-medium text-nv-ink hover:border-nv-accent hover:text-nv-accent"
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Bag{bagCount ? ` (${bagCount})` : ''}
                  </button>
                </li>
              </ul>

              <div>
                <p className="text-nv-small text-nv-muted">Support</p>
                <Link
                  href="/contact"
                  onClick={() => setOpen(false)}
                  className="nv-focus inline-flex min-h-[44px] items-center text-base font-semibold text-nv-ink hover:text-nv-accent"
                >
                  {SUPPORT_EMAIL}
                </Link>
              </div>
            </div>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

function SearchDialog({ control }: { control: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const router = useRouter();
  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  const categories = CATEGORIES.filter((c) => activeCategories().has(c.id));
  const concerns = CONCERNS.filter((c) => activeConcerns().has(c.id));
  return (
    <RadixDialog.Root open={open} onOpenChange={setOpen}>
      <RadixDialog.Trigger className={control} aria-label="Search">
        <Search className="h-5 w-5" aria-hidden="true" />
      </RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]" />
        <RadixDialog.Content
          className="fixed left-1/2 top-20 z-50 w-[min(640px,calc(100vw-32px))] -translate-x-1/2 rounded-[20px] border border-nv-line bg-nv-card p-5 font-nv text-nv-ink shadow-luxe-lg sm:p-8"
          aria-describedby={undefined}
        >
          <RadixDialog.Title className="text-nv-label text-nv-muted">Search the shop</RadixDialog.Title>
          <form
            role="search"
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) go(`/collections?q=${encodeURIComponent(q.trim())}`);
            }}
          >
            <label htmlFor="site-search" className="sr-only">
              Products, ingredients or concerns
            </label>
            <input
              id="site-search"
              type="search"
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search products, ingredients"
              className="nv-focus h-11 min-w-0 flex-1 rounded-full border border-nv-line bg-nv-page px-4 text-base text-nv-ink placeholder:text-nv-muted"
            />
            <button
              type="submit"
              className="nv-focus h-11 shrink-0 rounded-full bg-nv-accent px-6 text-sm font-medium text-white transition-colors hover:bg-nv-accent/90"
            >
              Search
            </button>
          </form>
          <div className="mt-6 grid grid-cols-2 gap-6 text-[15px]">
            <nav aria-label="Browse by category">
              <p className="text-nv-small font-semibold uppercase tracking-wider text-nv-muted">Category</p>
              <ul className="mt-2 space-y-1">
                {categories.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="nv-focus inline-flex min-h-[44px] items-center text-left text-sm text-nv-ink hover:text-nv-accent hover:underline"
                      onClick={() => go(`/collections?category=${c.id}`)}
                    >
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Browse by concern">
              <p className="text-nv-small font-semibold uppercase tracking-wider text-nv-muted">Concern</p>
              <ul className="mt-2 space-y-1">
                {concerns.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="nv-focus inline-flex min-h-[44px] items-center text-left text-sm text-nv-ink hover:text-nv-accent hover:underline"
                      onClick={() => go(`/collections?concern=${c.id}`)}
                    >
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <RadixDialog.Close
            className="nv-focus absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full hover:bg-nv-accent-soft"
            aria-label="Close search"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </RadixDialog.Close>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
