import Image from 'next/image';
import Link from 'next/link';
import { HERO_IMAGE } from './photos';

/**
 * Clean clinical-botanical hero.
 *
 * Text sits on a solid surface above (phones) or beside (desktop) the
 * photograph so copy never obscures a face, and compact mobile vertical
 * sizing keeps the start of the product rail visible within the first screen.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="w-full bg-nv-page pb-4 pt-4 font-nv text-nv-ink lg:py-12">
      <div className="mx-auto grid w-full max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] items-center gap-4 px-nv-gutter lg:grid-cols-12 lg:gap-10">
        <div className="nv-hero-in min-w-0 space-y-3 lg:col-span-6 lg:space-y-6">
          <h1 id="hero-heading" className="text-balance font-headline text-nv-hero font-bold text-nv-ink">
            Skincare built around a simple routine
          </h1>
          <p className="text-sm leading-snug text-nv-muted sm:text-nv-body">
            A weekly routine for your skin and budget.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/routine-finder"
              className="nv-focus inline-flex h-11 items-center justify-center rounded-nv-pill bg-nv-accent px-6 text-sm font-medium text-white transition-colors duration-nv-control ease-nv hover:bg-nv-accent/90"
            >
              Find your routine
            </Link>
            <Link
              href="/collections"
              className="nv-focus inline-flex h-11 items-center justify-center rounded-nv-pill border border-nv-line bg-nv-card px-5 text-sm font-medium text-nv-ink transition-colors duration-nv-control hover:border-nv-accent hover:text-nv-accent"
            >
              Shop all
            </Link>
          </div>
          {/* The routine itself, as content rather than a label above the heading. */}
          <ol className="hidden flex-wrap gap-x-5 gap-y-1 pt-2 text-sm text-nv-muted sm:flex">
            {['Cleanse', 'Treat', 'Moisturise', 'Protect'].map((step, i) => (
              <li key={step} className="flex items-baseline gap-1.5">
                <span className="font-semibold tabular-nums text-nv-accent">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div className="relative h-[168px] w-full overflow-hidden rounded-nv-card border border-nv-line bg-nv-tint-cloud sm:h-[240px] lg:col-span-6 lg:h-[440px]">
          <Image
            src={HERO_IMAGE.src}
            alt={HERO_IMAGE.alt}
            fill
            priority
            placeholder="blur"
            unoptimized
            sizes="(max-width: 1023px) 100vw, 50vw"
            quality={80}
            className={`nv-hero-image object-cover ${HERO_IMAGE.pos}`}
          />
        </div>
      </div>
    </section>
  );
}
