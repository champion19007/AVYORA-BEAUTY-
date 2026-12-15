import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ClipboardList,
  FlaskConical,
  MessageCircleQuestion,
  Star,
  Wallet,
  Bookmark,
} from 'lucide-react';
import { Accordion } from '@/components/nv/accordion';
import { formatPaise } from '@/lib/money';
import { SUPPORT_EMAIL } from '@/data/business-info';
import { GUEST_RETENTION_DAYS, ACCOUNT_RETENTION_DAYS } from '@/modules/personal/personal-records';
import { PHOTO_SLOTS, type PhotoSlot } from './photos';
import { QuickAdd } from './quick-add';
import { SupportForm } from './support-form';
import type { EssentialStep, LandingProduct, LandingReview } from './data';
import { PromoBadge } from '@/components/product/promo-badge';
import { productTint } from '@/components/product/product-tint';

/**
 * The redesign landing page below the hero, in the reference's section
 * order: About, Results, Vision, Features, Services, Testimonials, Pricing,
 * Image, FAQ, Consultation (the footer is the shell's). Geometry follows
 * the measured reference (docs/redesign-reference/nuve-reference-2026-10-08.md):
 * 1240 px column (40 px gutters at 1280), 80/88 section headings, radius-18
 * cards with 8 px gaps. Server components except the add-to-bag control,
 * the FAQ accordion and the support form.
 *
 * Content is Avyora's own and true today: no statistics, testimonials or
 * services that do not exist. Photography comes from photos.ts.
 */

const COLUMN = 'mx-auto w-full max-w-[calc(var(--nv-container)+2*var(--nv-gutter))] px-nv-gutter';

function Photo({
  slot,
  className,
  sizes,
  children,
}: {
  slot: keyof typeof PHOTO_SLOTS;
  className?: string;
  sizes: string;
  children?: React.ReactNode;
}) {
  const p: PhotoSlot = PHOTO_SLOTS[slot];
  return (
    <div
      className={`relative overflow-hidden bg-[radial-gradient(ellipse_at_60%_35%,#4a4642,#1a1a1a_75%)] ${className ?? ''}`}
    >
      <Image src={p.src} alt={p.alt} fill sizes={sizes} className={`object-cover ${p.pos ?? 'object-center'}`} />
      {p.scrim && <div aria-hidden="true" className={`absolute inset-0 ${p.scrim}`} />}
      {children}
    </div>
  );
}

const Heading = ({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) => (
  <h2 id={id} className={`font-headline text-nv-display font-bold ${className ?? ''}`}>
    {children}
  </h2>
);

/* ----------------------------------------------------------- About Us -- */

export function About() {
  return (
    <section aria-labelledby="about-heading" className="nv-reveal bg-nv-page py-12 sm:py-16 lg:py-24">
      <div className={`${COLUMN} grid gap-6 lg:grid-cols-[360px_1fr] lg:gap-x-12 lg:gap-y-0 xl:grid-cols-[392px_1fr]`}>
        <Photo
          slot="about"
          sizes="(max-width: 1023px) 100vw, 392px"
          className="h-[340px] rounded-nv-card border border-nv-line sm:h-[420px] lg:h-[512px]"
        />
        <div className="flex min-w-0 flex-col justify-between gap-6 lg:min-h-[512px]">
          <h2 id="about-heading" className="font-headline text-nv-lead font-semibold text-nv-ink lg:indent-[48px]">
            Avyora builds a routine around your skin,{' '}
            <span className="text-nv-muted">your budget and the products you already own.</span> Start with cleanse,
            moisturise and protect, and add a treatment only when its directions have been reviewed.
          </h2>
          <div className="grid gap-nv-gap sm:grid-cols-2 lg:min-h-[320px]">
            <div className="flex flex-col rounded-nv-card border border-nv-line bg-nv-card p-6 nv-card-hover">
              <p className="text-nv-label text-nv-muted">Your week, planned</p>
              <p className="mt-4 font-headline text-nv-figure font-bold text-nv-ink lg:mt-auto">
                7<span className="ml-1.5 align-top text-nv-intro text-nv-accent">days</span>
              </p>
              <p className="mt-3 text-nv-body text-nv-muted">Morning and evening steps for every day, in order.</p>
              <Link
                href="/routine-finder"
                className="nv-focus mt-6 inline-flex h-11 items-center justify-center rounded-nv-pill bg-nv-accent px-5 text-sm font-medium text-white transition-colors hover:bg-nv-accent/90"
              >
                Find your routine
              </Link>
            </div>
            <Photo
              slot="aboutCard"
              sizes="(max-width: 639px) 100vw, 388px"
              className="flex min-h-[240px] flex-col justify-end rounded-nv-card border border-nv-line p-6 text-white"
            >
              <div className="relative">
                <p className="font-headline text-nv-contact font-semibold">Reviewed before it is shown</p>
                <p className="mt-2 text-nv-label text-white/85">
                  Directions and ingredient cautions appear only after review.
                </p>
              </div>
            </Photo>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Results -- */

export function Results({ products }: { products: LandingProduct[] }) {
  return (
    <section aria-labelledby="results-heading" className="bg-nv-page pb-12 pt-4 sm:pb-16 sm:pt-8 lg:pb-24 lg:pt-12">
      <div className={COLUMN}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Heading id="results-heading">Best sellers</Heading>
            <p className="mt-1 hidden text-nv-body text-nv-muted sm:block">
              Current prices and stock, straight from the shop.
            </p>
          </div>
          <Link
            href="/collections"
            className="nv-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-nv-pill border border-nv-line bg-nv-card px-4 text-sm font-medium text-nv-accent transition-colors hover:border-nv-accent hover:bg-nv-accent-soft"
          >
            View all
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {products.length === 0 ? (
          <p className="mt-8 text-nv-body text-nv-muted">
            Products are unavailable right now.{' '}
            <Link href="/collections" className="nv-focus text-nv-accent underline">
              Browse the shop
            </Link>
            .
          </p>
        ) : (
          <ul className="no-scrollbar -mx-nv-gutter mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-nv-gutter pb-2 sm:mx-0 sm:mt-8 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
            {products.map((p) => (
              <li
                key={p.id}
                className="nv-reveal nv-card-hover group relative flex w-[70vw] max-w-[264px] shrink-0 snap-start flex-col overflow-hidden rounded-nv-card border border-nv-line bg-nv-card sm:w-auto sm:max-w-none"
              >
                <Link
                  href={`/products/${p.slug}`}
                  className="nv-focus relative aspect-[4/3] overflow-hidden sm:aspect-square"
                  style={{ backgroundColor: productTint(p.id) }}
                >
                  <Image
                    src={p.image}
                    alt={p.name}
                    fill
                    sizes="(max-width: 639px) 70vw, (max-width: 1023px) 50vw, 25vw"
                    className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <PromoBadge productId={p.id} className="px-2.5 py-1 text-[10px]" />
                    {p.concerns.slice(0, 1).map((c) => (
                      <span
                        key={c}
                        className="rounded-nv-pill bg-white/90 px-2.5 py-1 text-[11px] font-medium capitalize text-nv-ink backdrop-blur-sm"
                      >
                        {c.replace(/-/g, ' ')}
                      </span>
                    ))}
                  </div>
                </Link>
                <div className="flex flex-1 flex-col p-3.5 sm:p-4">
                  <h3 className="font-headline text-base font-bold leading-snug tracking-tight text-nv-ink sm:text-lg">
                    <Link href={`/products/${p.slug}`} className="nv-focus hover:text-nv-accent">
                      {p.name}
                    </Link>
                  </h3>
                  <div className="mt-auto pt-3">
                    <QuickAdd productId={p.id} productName={p.name} skus={p.skus} onImage={false} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- Vision -- */

export function Vision() {
  return (
    <section aria-labelledby="vision-heading">
      <Photo slot="vision" sizes="100vw" className="min-h-[420px] sm:min-h-[520px] lg:min-h-[600px]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_right,rgba(17,22,19,0.78),rgba(17,22,19,0.4)_65%,transparent)]"
        />
        <div className={`${COLUMN} relative py-16 sm:py-24 lg:py-32`}>
          <h2 id="vision-heading" className="max-w-[600px] font-headline text-nv-statement font-semibold text-white">
            “Fewer steps you can keep, <span className="text-nv-faint">chosen for your skin and your budget,</span> beat
            a shelf of products you never finish.”
          </h2>
        </div>
      </Photo>
    </section>
  );
}

/* ----------------------------------------------------------- Features -- */

const FEATURES = [
  {
    icon: ClipboardList,
    title: 'Short questionnaire',
    text: 'Skin type, sensitivity, budget and what you already use.',
  },
  {
    icon: CalendarDays,
    title: 'A real weekly routine',
    text: 'Every morning and evening, in order, for all seven days.',
  },
  {
    icon: FlaskConical,
    title: 'Ingredient checks',
    text: 'Known allergens and conflicts are checked before anything is suggested.',
  },
  {
    icon: Wallet,
    title: 'Your budget, your shelf',
    text: 'Uses what you own first and keeps new purchases within your budget.',
  },
  { icon: MessageCircleQuestion, title: 'Ask Avyora', text: 'Answers from reviewed information, with sources.' },
  {
    icon: Bookmark,
    title: 'Saved routines',
    text: `Kept ${ACCOUNT_RETENTION_DAYS} days with an account, ${GUEST_RETENTION_DAYS} without; delete any time.`,
  },
];

export function Features() {
  return (
    <section aria-labelledby="features-heading" className="bg-nv-page py-16 sm:py-20 lg:py-28">
      <div className={COLUMN}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Heading id="features-heading">How it works</Heading>
          <Link
            href="/routine-finder"
            className="nv-focus inline-flex h-11 items-center rounded-nv-pill bg-nv-accent px-6 text-sm font-medium text-white transition-colors hover:bg-nv-accent/90"
          >
            Find your routine
          </Link>
        </div>
        <ol className="mt-8 grid gap-nv-gap sm:mt-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <li
              key={f.title}
              className="nv-reveal nv-card-hover flex flex-col rounded-nv-card border border-nv-line bg-nv-card p-6 sm:p-7"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-nv-accent-soft text-nv-accent">
                  <f.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-nv-small font-semibold text-nv-muted">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <h3 className="mt-5 font-headline text-nv-contact font-bold text-nv-ink">{f.title}</h3>
              <p className="mt-2 text-nv-label text-nv-muted">{f.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------- Services -- */

export function Services() {
  return (
    <section aria-labelledby="services-heading">
      <Photo slot="services" sizes="100vw" className="min-h-[560px]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_right,rgba(17,22,19,0.85),rgba(17,22,19,0.6)_65%,rgba(17,22,19,0.4))]"
        />
        <div className={`${COLUMN} relative py-16 sm:py-20 lg:py-28`}>
          <h2 id="services-heading" className="max-w-[600px] font-headline text-nv-statement font-semibold text-white">
            Shop the range,{' '}
            <span className="text-nv-faint">build a routine from it, look up an ingredient or read the journal.</span>
          </h2>
          <ul className="mt-10 border-t border-white/20 lg:mt-14">
            {[
              ['Shop all products', 'Every product, with current prices and stock.', '/collections'],
              ['Routine finder', 'A weekly morning and evening routine from a short questionnaire.', '/routine-finder'],
              ['Ask Avyora', 'Ingredient and product questions, answered from reviewed information.', '/assistant'],
              ['Talk about your skin', 'An AI guide for everyday skin concerns. Not medical advice.', '/skin-chat'],
              ['Journal', 'Articles on routines and ingredients.', '/journal'],
            ].map(([label, text, href]) => (
              <li key={href} className="border-b border-white/20">
                <Link
                  href={href}
                  className="nv-focus-light group flex min-h-[44px] items-center justify-between gap-6 py-5 text-white"
                >
                  <span className="min-w-0">
                    <span className="block font-headline text-nv-contact font-semibold">{label}</span>
                    <span className="mt-1 block text-nv-label text-white/75">{text}</span>
                  </span>
                  <ArrowUpRight
                    className="nv-motion h-5 w-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Photo>
    </section>
  );
}

/* ------------------------------------------------------- Testimonials -- */

export function Testimonials({ review }: { review: LandingReview | null }) {
  return (
    <section aria-labelledby="testimonials-heading" className="bg-nv-page py-16 sm:py-20 lg:py-28">
      <div className={COLUMN}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <Heading id="testimonials-heading">{review ? 'From customers' : 'Simple skincare'}</Heading>
          <p className="max-w-[320px] text-nv-body text-nv-muted sm:text-right">
            Understand your skin and build a routine you can keep.
          </p>
        </div>
        <div className="mt-8 grid gap-nv-gap sm:mt-10 lg:grid-cols-[280px_1fr_280px] xl:grid-cols-[304px_1fr_304px]">
          <div className="flex flex-col rounded-nv-card border border-nv-line bg-nv-card p-6 sm:p-7 nv-card-hover">
            <p className="font-wordmark text-nv-wordmark text-nv-ink">Avyora</p>
            <h3 className="mt-6 font-headline text-nv-title font-bold text-nv-ink lg:mt-auto">
              Built around
              <br />
              your skin
            </h3>
            <p className="mt-3 text-nv-body text-nv-muted">
              Answers about your skin and habits decide what goes in your routine, and what stays out.
            </p>
            <Link
              href="/routine-finder"
              className="nv-focus mt-6 inline-flex h-11 items-center justify-center rounded-nv-pill bg-nv-accent px-5 text-sm font-medium text-white transition-colors hover:bg-nv-accent/90"
            >
              Find your routine
            </Link>
          </div>
          <Photo
            slot="testimonial"
            sizes="(min-width: 1024px) 580px, 100vw"
            className="aspect-[4/3] rounded-nv-card border border-nv-line lg:aspect-auto lg:min-h-[420px]"
          />
          <div className="flex flex-col rounded-nv-card border border-nv-line bg-nv-card p-6 sm:p-7 nv-card-hover">
            {review ? (
              <>
                <p className="flex gap-1" aria-label={`Rated ${review.rating} out of 5`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${i < review.rating ? 'fill-nv-accent text-nv-accent' : 'text-nv-line'}`}
                      aria-hidden="true"
                    />
                  ))}
                </p>
                <blockquote className="mt-6 line-clamp-[8] text-nv-quote font-medium text-nv-ink">
                  “{review.body}”
                </blockquote>
                {review.productSlug && (
                  <Link
                    href={`/products/${review.productSlug}#reviews-heading`}
                    className="nv-focus mt-3 inline-flex min-h-[44px] items-center text-nv-small font-medium text-nv-accent underline underline-offset-4"
                  >
                    Read the full review
                  </Link>
                )}
                <p className="mt-auto pt-4 text-nv-label font-medium text-nv-ink">{review.productName}</p>
                <p className="text-nv-small text-nv-muted">
                  {review.verified ? 'Verified purchase' : 'Customer review'}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-nv-accent">How routines work</p>
                <p className="mt-6 text-nv-quote font-medium text-nv-ink">
                  Essentials every day. A treatment only when its directions have been reviewed, and never while your
                  skin is irritated.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Pricing -- */

const STEPS = [
  { title: 'Answer', text: 'A short questionnaire about your skin, budget and current products.' },
  { title: 'Get your week', text: 'A morning and evening routine for all seven days.' },
  { title: 'Adjust', text: 'Change your budget or swap a product; the whole week is rechecked.' },
];

export function Pricing({ steps }: { steps: EssentialStep[] }) {
  const priced = steps.filter((s) => s.from);
  const total = priced.reduce((n, s) => n + s.from!.sku.pricePaise, 0);
  return (
    <section aria-labelledby="pricing-heading" className="bg-nv-page py-16 sm:py-20 lg:py-28">
      <div className={COLUMN}>
        <h2 id="pricing-heading" className="max-w-[600px] font-headline text-nv-title font-bold text-nv-ink">
          See how Avyora builds your routine <span className="text-nv-muted">and what the essentials cost</span> today
        </h2>
        <div className="mt-8 grid gap-nv-gap sm:mt-10 lg:grid-cols-[360px_1fr] xl:grid-cols-[408px_1fr]">
          <ol className="flex flex-col gap-nv-gap">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="nv-reveal nv-card-hover rounded-nv-card border border-nv-line bg-nv-card p-6 sm:p-7"
              >
                <div className="flex items-center justify-between">
                  <span className="text-nv-small font-semibold text-nv-accent">{String(i + 1).padStart(2, '0')}</span>
                  <span aria-hidden="true" className="flex gap-1.5">
                    {[0, 1, 2].map((d) => (
                      <span key={d} className={`h-2 w-2 rounded-full ${d <= i ? 'bg-nv-accent' : 'bg-nv-line'}`} />
                    ))}
                  </span>
                </div>
                <h3 className="mt-4 font-headline text-nv-contact font-bold text-nv-ink">{s.title}</h3>
                <p className="mt-2 text-nv-label text-nv-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="min-w-0 rounded-nv-card border border-nv-line bg-nv-card p-3 nv-card-hover">
            <div className="flex flex-col rounded-nv-inner bg-nv-page p-5 sm:p-6">
              <h3 className="font-headline text-nv-title font-bold text-nv-ink">The three essentials</h3>
              <p className="mt-2 max-w-[420px] text-nv-label text-nv-muted">
                Every routine starts with these. Prices are the lowest current price in stock for each step; your
                routine finder result may choose differently.
              </p>
              <ul className="mt-6 space-y-3">
                {steps.map((s) => (
                  <li
                    key={s.role}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-nv-line pb-3 sm:flex-nowrap sm:gap-6"
                  >
                    <span className="min-w-0 text-nv-label">
                      <span className="text-nv-muted">{s.label} · </span>
                      {s.from ? (
                        <Link
                          href={`/products/${s.from.product.slug}`}
                          className="nv-focus font-medium hover:text-nv-accent hover:underline"
                        >
                          {s.from.product.name}, {s.from.sku.size}
                        </Link>
                      ) : (
                        'Currently unavailable'
                      )}
                    </span>
                    <span className="shrink-0 text-nv-label font-semibold tabular-nums text-nv-ink">
                      {s.from ? `from ${formatPaise(s.from.sku.pricePaise)}` : '—'}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6 sm:pt-8">
                <p>
                  <span className="text-nv-label text-nv-muted">Essentials from </span>
                  <span className="font-headline text-nv-figure font-bold tabular-nums text-nv-ink">
                    {priced.length === 3 ? formatPaise(total) : '—'}
                  </span>
                </p>
                <Link
                  href="/routine-finder"
                  className="nv-focus inline-flex h-11 w-full items-center justify-center rounded-nv-pill bg-nv-accent px-6 text-sm font-medium text-white transition-colors hover:bg-nv-accent/90 sm:w-auto"
                >
                  Build my routine
                </Link>
              </div>
            </div>
            <ul className="grid gap-x-8 gap-y-3 px-4 py-5 text-nv-label text-nv-muted sm:grid-cols-2 sm:px-6">
              {[
                'Allergy and conflict checks',
                'Uses products you own',
                'Stays within your budget',
                'Saved with your permission',
                'Prices confirmed at checkout',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-nv-accent" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------- Image break -- */

export function ImageBreak() {
  return (
    <div className="relative h-[340px] sm:h-[480px] lg:h-[75vh] lg:min-h-[520px]" aria-hidden="true">
      <Photo slot="imageBreak" sizes="100vw" className="h-full w-full" />
    </div>
  );
}

/* ---------------------------------------------------------------- FAQ -- */

const FAQ_ITEMS = [
  {
    id: 'routine',
    question: 'How is my routine built?',
    answer:
      'From your answers: skin type, sensitivity, budget and the products you already use. Every routine starts with cleanse, moisturise and protect. A treatment is added only when its directions have been reviewed and nothing in your answers rules it out.',
  },
  {
    id: 'scan',
    question: 'Do I need a face scan?',
    answer: 'No. The questionnaire builds a complete routine on its own. A face scan is not available yet.',
  },
  {
    id: 'saving',
    question: 'What happens to my answers?',
    answer: `Nothing is saved unless you choose to save a routine. Saved routines are kept for ${GUEST_RETENTION_DAYS} days without an account and ${ACCOUNT_RETENTION_DAYS} days with one, and you can delete them at any time.`,
  },
  {
    id: 'launch',
    question: 'When does Avyora officially launch?',
    answer:
      'We are currently running closed-loop beta testing to perfect our logic and initial formulations. Early testers who complete the routine builder today get priority placement for our first official batch drop.',
  },
  {
    id: 'returns',
    question: 'Can I return a product?',
    answer: (
      <>
        The refund and cancellation policy sets out what can be returned and how.{' '}
        <Link href="/refund-policy" className="nv-focus text-nv-accent underline">
          Read the refund policy
        </Link>
        .
      </>
    ),
  },
  {
    id: 'medical',
    question: 'Is this medical advice?',
    answer:
      'No. Avyora gives general skincare guidance. For a persistent, painful or spreading skin problem, please see a dermatologist.',
  },
];

export function Faq() {
  return (
    <section aria-labelledby="faq-heading" className="bg-nv-page py-16 sm:py-20 lg:py-28">
      <div className={`${COLUMN} grid gap-8 lg:grid-cols-[280px_1fr] lg:gap-12 xl:grid-cols-[340px_1fr]`}>
        <div className="flex flex-col">
          <Heading id="faq-heading">FAQ</Heading>
          <p className="mt-4 max-w-[260px] text-nv-body text-nv-muted">Questions people ask before they start.</p>
          <Link
            href="/assistant"
            className="nv-focus mt-4 inline-flex min-h-[44px] w-fit items-center gap-2 text-nv-intro font-medium text-nv-accent hover:underline lg:mt-auto"
          >
            Ask a question <span aria-hidden="true">→</span>
          </Link>
        </div>
        <Accordion items={FAQ_ITEMS} />
      </div>
    </section>
  );
}

/* -------------------------------------------------------- Consultation -- */

export function Consultation() {
  return (
    <section aria-labelledby="consultation-heading">
      <Photo slot="consultation" sizes="100vw" className="min-h-[620px]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_right,rgba(17,22,19,0.85),rgba(17,22,19,0.6)_65%,rgba(17,22,19,0.4))]"
        />
        <div className={`${COLUMN} relative py-16 sm:py-20 lg:py-28`}>
          <div className="max-w-[600px]">
            <h2 id="consultation-heading" className="font-headline text-nv-statement font-semibold text-white">
              Questions about your skin <span className="text-nv-faint">or an order?</span> Send us a message.
            </h2>
            <p className="mt-4 text-nv-body text-white/80">
              A member of the team replies by email. You can also write to {SUPPORT_EMAIL}.
            </p>
            <div className="mt-8 sm:mt-10">
              <SupportForm />
            </div>
          </div>
        </div>
      </Photo>
    </section>
  );
}
