'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star, ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { Product } from '@/data/mock-data';
import { useApp } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Price } from '@/components/price';
import { cn } from '@/lib/utils';
import { stockLabel } from '@/lib/stock-label';
import { skuPrice, type SkuPrice } from '@/modules/catalog/sku-price';
import { IS_PREVIEW, IS_SAMPLE_CATALOGUE } from '@/lib/catalogue-mode';
import { PromoBadge } from './promo-badge';
import { productTint } from './product-tint';

/**
 * Availability for the whole catalogue, keyed `productId::size`.
 *
 * A plain record rather than a Map so it survives the server/client boundary,
 * and optional so the card still renders where stock has not been loaded —
 * the wishlist, for instance. Absent data means "say nothing", never "sold
 * out": an unfounded sold-out badge costs a sale.
 */
export type StockByKey = Record<string, number | undefined>;

export function ProductCard({
  product,
  stock,
  prices,
  reviews,
  compare,
}: {
  product: Product;
  stock?: StockByKey;
  /** Published-review aggregate for this product; absent means no genuine reviews yet. */
  reviews?: { count: number; average: number };
  /** Comparison selection, when the listing offers it (up to three products). */
  compare?: { selected: boolean; disabled: boolean; onToggle: () => void };
  /**
   * Display prices in paise, keyed `productId::size`, resolved by the same rule
   * checkout charges with. Absent (the wishlist, say) falls back to the
   * catalogue — correct unless the owner has overridden the price.
   */
  prices?: Record<string, SkuPrice>;
}) {
  const [currentImage, setCurrentImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0].label);
  const { addToCart, wishlist, toggleWishlist } = useApp();
  const isWishlisted = wishlist.includes(product.id);

  // Each size carries its own price, so the displayed figure has to follow
  // the selection rather than always quoting the base SKU.
  const activeSize = product.sizes.find((s) => s.label === selectedSize) ?? product.sizes[0];
  // `salePrice`, when set, is the discounted figure the customer pays.
  /*
   * Availability for the size currently selected on this card.
   *
   * The listing showed every product as buyable regardless of stock, so a
   * sold-out item was indistinguishable from an available one until the
   * customer reached the product page — or, if they added it to the bag,
   * until checkout refused the order after they had typed a full address.
   *
   * Only shown when stock was actually loaded. `stockLabel` treats an unknown
   * SKU as out of stock, which is right at checkout where refusing to sell an
   * uncounted item is the safe answer, and wrong here where it would put a
   * sold-out badge on a shop that has simply not been counted yet.
   */
  const availability = stock ? stockLabel(stock[`${product.id}::${activeSize.label}`]) : null;
  const soldOut = availability?.tone === 'out';

  // The shared rule for this size; the catalogue figure when no prices were passed.
  const resolved = prices?.[`${product.id}::${activeSize.label}`] ?? skuPrice(product, activeSize.label, undefined);
  const currentPrice = resolved.price / 100;
  const wasPrice = resolved.wasPrice !== null ? resolved.wasPrice / 100 : null;

  const nextImage = (e: React.MouseEvent) => {
    e.preventDefault();
    setCurrentImage((prev) => (prev + 1) % product.images.length);
  };

  const prevImage = (e: React.MouseEvent) => {
    e.preventDefault();
    setCurrentImage((prev) => (prev - 1 + product.images.length) % product.images.length);
  };

  const tint = productTint(product.id, product.category);

  return (
    <article className="nv-card-hover group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-border bg-card transition-colors duration-200 hover:border-primary/40">
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-[4/5] overflow-hidden"
        style={{ backgroundColor: tint }}
      >
        <Image
          src={product.images[currentImage]}
          alt={product.name}
          fill
          sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          data-ai-hint="skincare product"
        />

        {product.images.length > 1 && (
          <div className="absolute inset-0 z-10 flex items-center justify-between px-2 opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none">
            <button
              type="button"
              onClick={prevImage}
              aria-label="Previous image"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/85 text-foreground backdrop-blur-sm transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Next image"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/85 text-foreground backdrop-blur-sm transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="absolute left-2.5 top-2.5 z-10 flex flex-col items-start gap-1.5 sm:left-3.5 sm:top-3.5">
          <PromoBadge productId={product.id} />
          {IS_SAMPLE_CATALOGUE && (
            <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-foreground backdrop-blur-sm">
              Sample
            </span>
          )}
          {product.isBestSeller && (
            <span className="rounded-full bg-foreground/90 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-background backdrop-blur-sm">
              Our pick
            </span>
          )}
          {product.isNewLaunch && (
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-primary-foreground">
              New
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            toggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-white/85 backdrop-blur-sm transition-colors hover:bg-white sm:right-3 sm:top-3"
        >
          <Heart
            className={cn('h-4 w-4 transition-colors', isWishlisted ? 'fill-primary text-primary' : 'text-foreground')}
            aria-hidden="true"
          />
        </button>
      </Link>

      <div className="flex flex-1 flex-col p-3 sm:p-5">
        <h3 className="font-headline text-sm font-bold leading-snug tracking-tight text-foreground sm:text-base lg:text-lg">
          <Link href={`/products/${product.slug}`} className="transition-colors hover:text-primary">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:mt-1.5 sm:text-sm">
          {product.tagline}
        </p>

        {/* Only genuine, published reviews are shown (re-audit A19); none means none. */}
        {reviews && reviews.count > 0 ? (
          <div className="mt-2.5 flex items-center gap-1.5 sm:mt-3">
            <span className="flex items-center gap-1 text-xs font-medium">
              <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
              <span className="sr-only">Rated</span> {reviews.average}
              <span className="sr-only"> out of 5</span>
            </span>
            <span className="text-xs text-muted-foreground">
              ({reviews.count.toLocaleString('en-IN')} {reviews.count === 1 ? 'review' : 'reviews'})
            </span>
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-muted-foreground sm:mt-3">No reviews yet</p>
        )}
        {compare && (
          <label
            className={cn(
              'mt-2 inline-flex min-h-[36px] w-fit cursor-pointer items-center gap-2 text-xs text-muted-foreground',
              compare.disabled && !compare.selected && 'opacity-50'
            )}
          >
            <input
              type="checkbox"
              autoComplete="off"
              checked={compare.selected}
              disabled={compare.disabled && !compare.selected}
              onChange={compare.onToggle}
              className="h-4 w-4 accent-primary"
            />
            Compare
          </label>
        )}

        {product.sizes.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-2" role="group" aria-label="Select size">
            {product.sizes.map((size) => (
              <button
                type="button"
                key={size.label}
                onClick={() => setSelectedSize(size.label)}
                aria-pressed={selectedSize === size.label}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  selectedSize === size.label
                    ? 'border-primary bg-accent text-primary'
                    : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
                )}
              >
                {size.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-auto pt-3 sm:pt-5">
          <div className="mb-3 flex flex-wrap items-baseline gap-2">
            <Price amount={currentPrice} was={wasPrice} size="base" />
            {product.sizes.length === 1 && (
              <span className="ml-auto text-xs text-muted-foreground">{activeSize.label}</span>
            )}
          </div>
          {availability && availability.tone !== 'in' && (
            <p className={cn('mb-2 text-xs font-medium', soldOut ? 'text-muted-foreground' : 'text-primary')}>
              {availability.label}
            </p>
          )}
          <Button
            className="h-11 w-full rounded-full bg-primary text-xs font-medium tracking-normal text-primary-foreground transition-colors duration-200 hover:bg-primary/90 sm:text-sm"
            onClick={() =>
              addToCart(product.id, selectedSize, 1, stock ? (stock[`${product.id}::${selectedSize}`] ?? 0) : undefined)
            }
            disabled={soldOut}
          >
            {soldOut ? (IS_PREVIEW ? 'Coming soon' : 'Sold out') : 'Add to Bag'}
          </Button>
        </div>
      </div>
    </article>
  );
}
