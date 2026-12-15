'use client';

import { Product, CATEGORIES, CONCERNS } from '@/data/mock-data';
import { ProductCard, type StockByKey } from '@/components/product/product-card';
import type { DisplayPrices } from '@/modules/catalog/storefront-data';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Sparkles } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { DELIVERY_TERMS } from '@/lib/money';

const HERO_IMAGE = {
  subtitle: 'Start with the essentials, and add only what your skin needs.',
  image: 'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=1920&q=80',
  hint: 'skincare bottles',
};

export function HomeClient({
  stock,
  prices,
  products,
  categories,
  concerns,
  activeCategories,
  activeConcerns,
  redesign = false,
}: {
  stock: StockByKey;
  prices: DisplayPrices;
  products: Product[];
  categories: typeof CATEGORIES;
  concerns: typeof CONCERNS;
  activeCategories: ReadonlySet<string>;
  activeConcerns: ReadonlySet<string>;
  /** Redesign on: the server renders the new hero, and the layout already provides <main>. */
  redesign?: boolean;
}) {
  const Root = redesign ? 'div' : 'main';
  const activeSlide = HERO_IMAGE;

  return (
    <Root className="flex w-full flex-col bg-background transition-colors duration-200">
      {/* ---------------------------------------------------------------- Hero */}
      {!redesign && (
        <section className="w-full bg-background pb-4 pt-4 lg:py-12" aria-label="Featured">
          <div className="container mx-auto grid items-center gap-4 px-4 lg:grid-cols-12 lg:gap-10">
            <div className="min-w-0 space-y-3 lg:col-span-6 lg:space-y-6">
              <span className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-primary sm:inline-block">
                Avyora Skincare
              </span>
              <h1 className="font-headline text-[32px] font-bold leading-[1.06] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Skincare built around a simple routine
              </h1>
              <p className="text-sm leading-snug text-muted-foreground sm:text-base">{activeSlide.subtitle}</p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/collections">
                  <Button className="h-11 rounded-full px-6 text-sm font-medium">Shop the collection</Button>
                </Link>
                <Link
                  href="/routine-finder"
                  className="inline-flex h-11 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  Find your routine
                </Link>
              </div>
            </div>

            <div className="relative h-[168px] w-full overflow-hidden rounded-[20px] border border-border bg-muted sm:h-[240px] lg:col-span-6 lg:h-[440px]">
              <Image
                src={activeSlide.image}
                alt="Avyora skincare formulations"
                fill
                className="object-cover"
                priority
                sizes="(max-width: 1023px) 100vw, 50vw"
                data-ai-hint={activeSlide.hint}
              />
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ Products */}
      <section className="container mx-auto px-4 pb-12 pt-4 sm:py-14 lg:py-20" aria-labelledby="products-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-10">
          <div>
            <span className="eyebrow hidden sm:inline">The range</span>
            <h2 id="products-heading" className="font-headline text-2xl font-bold tracking-tight sm:mt-2 sm:text-4xl">
              Our products
            </h2>
          </div>
          <Link
            href="/collections"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium text-primary transition-colors hover:border-primary hover:bg-accent"
          >
            View full collection
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {products.map((product) => (
            <div key={product.id} className="w-[68vw] max-w-[260px] shrink-0 snap-start sm:w-auto sm:max-w-none">
              <ProductCard product={product} stock={stock} prices={prices} />
            </div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------------- Bundle */}
      <section className="px-4 py-10 sm:py-16" aria-labelledby="bundle-heading">
        <div className="container mx-auto">
          <div className="grid grid-cols-1 overflow-hidden rounded-[20px] bg-nv-ink text-white lg:grid-cols-2">
            <div className="flex flex-col justify-center space-y-6 p-6 sm:p-10 md:p-14">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-nv-faint">
                  Build your ritual
                </span>
                <h2
                  id="bundle-heading"
                  className="mt-3 font-headline text-3xl font-bold leading-tight tracking-tight md:text-4xl"
                >
                  Build your routine
                </h2>
              </div>
              <ul className="space-y-3.5">
                {[
                  'Three essentials first: cleanse, moisturise, protect',
                  'Optional additions are always marked optional',
                  DELIVERY_TERMS,
                ].map((text) => (
                  <li key={text} className="flex items-center gap-3.5">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-nv-accent text-white"
                      aria-hidden="true"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-sm text-white/85">{text}</span>
                  </li>
                ))}
              </ul>
              <Link href="/routine-finder" className="w-full sm:w-fit">
                <Button className="h-auto min-h-[44px] w-full whitespace-normal rounded-full bg-nv-accent px-7 py-3 text-sm font-medium text-white transition-colors hover:bg-nv-accent/90 sm:w-auto">
                  Start with the routine finder
                </Button>
              </Link>
            </div>
            <div className="relative aspect-[4/3] lg:aspect-auto">
              <Image
                src="https://images.unsplash.com/photo-1590439471364-192aa70c0b53?auto=format&fit=crop&w=1200&q=80"
                alt="Skincare products"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
                data-ai-hint="skincare bundle"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Category */}
      <section className="overflow-hidden py-14 sm:py-20" aria-labelledby="category-heading">
        <div className="container mx-auto mb-8 px-4 sm:mb-10 sm:text-center">
          <span className="eyebrow">Explore</span>
          <h2 id="category-heading" className="mt-2 font-headline text-3xl font-bold tracking-tight md:text-4xl">
            Shop by category
          </h2>
        </div>
        <div className="no-scrollbar flex snap-x gap-4 overflow-x-auto px-4 pb-4 md:px-10">
          {categories.map((cat) => {
            const isComingSoon = !activeCategories.has(cat.id);
            const cardClass = cn(
              'group relative aspect-[3/4] w-[220px] shrink-0 snap-center overflow-hidden rounded-[20px] border border-border sm:w-[260px] md:w-[300px]',
              isComingSoon && 'cursor-default'
            );
            const inner = (
              <>
                <Image
                  src={cat.image}
                  alt={cat.name}
                  fill
                  className={cn(
                    'object-cover transition-transform duration-700 ease-out',
                    isComingSoon ? 'opacity-60 grayscale' : 'group-hover:scale-105'
                  )}
                  sizes="(max-width: 640px) 220px, (max-width: 768px) 260px, 300px"
                  data-ai-hint={cat.hint}
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[rgba(17,22,19,0.82)] via-transparent to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <h3 className="font-headline text-xl font-bold text-white">{cat.name}</h3>
                  {isComingSoon ? (
                    <Badge className="mt-2.5 rounded-full border-none bg-white/20 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                      Coming soon
                    </Badge>
                  ) : (
                    <span className="mt-2 flex items-center gap-1.5 text-xs font-medium text-white/90">
                      Shop now
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  )}
                </div>
              </>
            );

            return isComingSoon ? (
              <div key={cat.id} className={cardClass}>
                {inner}
              </div>
            ) : (
              <Link key={cat.id} href={`/collections?category=${cat.id}`} className={cardClass}>
                {inner}
              </Link>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------- Concerns */}
      <section className="bg-muted/40 py-14 sm:py-20" aria-labelledby="concerns-heading">
        <div className="container mx-auto px-4">
          <div className="mb-10 sm:text-center">
            <span className="eyebrow">Targeted care</span>
            <h2 id="concerns-heading" className="mt-2 font-headline text-3xl font-bold tracking-tight md:text-4xl">
              Shop by concern
            </h2>
          </div>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-9 lg:gap-5">
            {concerns.map((concern) => {
              const isComingSoon = !activeConcerns.has(concern.id);
              const inner = (
                <>
                  <div
                    className={cn(
                      'relative mb-3 aspect-square overflow-hidden rounded-full border border-border transition-all duration-300',
                      isComingSoon ? 'opacity-45' : 'group-hover:border-primary'
                    )}
                  >
                    <Image
                      src={concern.image}
                      alt={concern.name}
                      fill
                      className={cn(
                        'object-cover transition-transform duration-500',
                        isComingSoon ? 'grayscale' : 'group-hover:scale-105'
                      )}
                      sizes="(max-width: 640px) 30vw, (max-width: 1024px) 22vw, 12vw"
                      data-ai-hint={concern.hint}
                    />
                  </div>
                  <span
                    className={cn(
                      'text-xs font-medium leading-snug transition-colors',
                      isComingSoon ? 'text-muted-foreground' : 'text-foreground group-hover:text-primary'
                    )}
                  >
                    {concern.name}
                  </span>
                  {isComingSoon && <span className="mt-0.5 text-[10px] font-medium text-muted-foreground">Soon</span>}
                </>
              );

              return isComingSoon ? (
                <div key={concern.id} className="group flex cursor-default flex-col text-center">
                  {inner}
                </div>
              ) : (
                <Link
                  key={concern.id}
                  href={`/collections?concern=${concern.id}`}
                  className="group flex min-h-[44px] flex-col text-center"
                >
                  {inner}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </Root>
  );
}
