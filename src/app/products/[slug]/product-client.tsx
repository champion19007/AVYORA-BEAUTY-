'use client';

import { Product } from '@/data/mock-data';
import Image from 'next/image';
import { useState } from 'react';
import { Star, Plus, Minus, Heart, Truck, Wallet, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { FREE_DELIVERY_LINE } from '@/lib/money';
import { UNAVAILABLE_LABEL } from '@/lib/catalogue-mode';
import { Button } from '@/components/ui/button';
import { Price } from '@/components/price';
import { PromoDetails } from '@/components/product/promo-badge';
import { useApp } from '@/lib/store';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { ProductCard } from '@/components/product/product-card';
import { productTint } from '@/components/product/product-tint';
import { cn } from '@/lib/utils';
import { stockLabel } from '@/lib/stock-label';
import type { SkuPrice } from '@/modules/catalog/sku-price';
import { MAX_QUANTITY_PER_SKU } from '@/lib/cart';
import type { DisplayPrices, StockByKey } from '@/modules/catalog/storefront-data';

export function ProductClient({
  product,
  recommendations,
  stockBySize,
  pricesBySize,
  catalogueStock,
  cataloguePrices,
  howToUse,
  highlights,
}: {
  product: Product;
  recommendations: Product[];
  /**
   * Units available per size label.
   *
   * A size missing from this map, or present with zero, is out of stock — a
   * SKU that has never been counted cannot be sold, so the badge must say so
   * rather than let the customer discover it at checkout.
   */
  stockBySize: Record<string, number>;
  /** Display price per size label, in paise, from the same rule checkout uses. */
  pricesBySize: Record<string, SkuPrice>;
  /** For the recommendation cards below. */
  catalogueStock: StockByKey;
  cataloguePrices: DisplayPrices;
  /** From published CMS copy, when the owner has written some. */
  howToUse: string | null;
  highlights: string[];
}) {
  const [currentImage, setCurrentImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0]?.label || '');
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const { addToCart, wishlist, toggleWishlist } = useApp();

  const selectedStock = stockBySize[selectedSize] ?? 0;
  const selectedOut = selectedStock <= 0;
  const availability = stockLabel(selectedOut ? 0 : selectedStock);
  // The selector cannot ask for more than this size has, or than one order allows.
  const maxQuantity = Math.max(1, Math.min(MAX_QUANTITY_PER_SKU, selectedStock));

  /*
   * Adds the selected size at the selected quantity. Both used to be lost:
   * the handler passed no quantity (one was always added) and the bag priced
   * the line from the product's base size.
   */
  const handleAdd = () => {
    const result = addToCart(product.id, selectedSize, quantity, selectedStock);
    if (result.limitedBy === 'stock') {
      setNotice(
        result.added === 0
          ? `Your bag already holds all ${selectedStock} available.`
          : `Only ${result.added} more could be added: ${selectedStock} available.`
      );
    } else if (result.limitedBy === 'per_sku_cap') {
      setNotice(`At most ${MAX_QUANTITY_PER_SKU} of one size per order.`);
    } else {
      setNotice(null);
      setQuantity(1);
    }
  };

  const isWishlisted = wishlist.includes(product.id);
  const activePrice = (pricesBySize[selectedSize]?.price ?? 0) / 100;
  const activeWasPrice =
    pricesBySize[selectedSize]?.wasPrice != null ? pricesBySize[selectedSize]!.wasPrice! / 100 : null;
  const tint = productTint(product.id, product.category);

  return (
    <>
      <article className="container mx-auto px-4 pb-28 pt-6 md:py-14 lg:pb-16">
        <div className="grid grid-cols-1 items-start gap-6 md:gap-12 lg:grid-cols-12">
          {/* Gallery Section — first on phones */}
          <div className="flex min-w-0 flex-col-reverse gap-3 md:flex-row md:gap-4 lg:col-span-7">
            {product.images.length > 1 && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto md:flex-col md:gap-3 md:overflow-y-auto">
                {product.images.map((img, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-label={`Show image ${i + 1}`}
                    onClick={() => setCurrentImage(i)}
                    className={cn(
                      'relative aspect-square w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-colors md:w-20',
                      currentImage === i ? 'border-primary' : 'border-border hover:border-primary/50'
                    )}
                    style={{ backgroundColor: tint }}
                  >
                    <Image
                      src={img}
                      fill
                      alt={`${product.name} thumbnail ${i + 1}`}
                      className="object-cover"
                      sizes="(max-width: 768px) 64px, 80px"
                      data-ai-hint="skincare product"
                    />
                  </button>
                ))}
              </div>
            )}

            <div
              className="relative aspect-[4/5] flex-1 overflow-hidden rounded-[20px] border border-border"
              style={{ backgroundColor: tint }}
            >
              <Image
                src={product.images[currentImage]}
                fill
                alt={product.name}
                className="object-cover transition-transform duration-500 hover:scale-105"
                priority
                sizes="(max-width: 1023px) 100vw, 55vw"
                data-ai-hint="skincare bottle"
              />
              <button
                type="button"
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                onClick={() => toggleWishlist(product.id)}
                className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-white/85 backdrop-blur-sm transition-colors hover:bg-white md:right-5 md:top-5"
              >
                <Heart className={cn('h-5 w-5', isWishlisted ? 'fill-primary text-primary' : 'text-foreground')} />
              </button>
            </div>
          </div>

          {/* Product Info Section: name, price, size choice first */}
          <div className="min-w-0 space-y-6 lg:col-span-5">
            <div className="space-y-3">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                {product.category} Care
              </span>
              <h1 className="font-headline text-2xl font-bold leading-tight tracking-tight sm:text-3xl lg:text-4xl">
                {product.name}
              </h1>

              {product.reviewCount && product.rating ? (
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">
                    {product.rating} <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    {product.reviewCount.toLocaleString('en-IN')} {product.reviewCount === 1 ? 'Review' : 'Reviews'}
                  </span>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No reviews yet.</p>
              )}

              <div className="flex flex-wrap items-baseline gap-3 pt-1">
                <Price amount={activePrice} was={activeWasPrice} size="hero" />
                {pricesBySize[selectedSize]?.offerLabel && (
                  <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">
                    {pricesBySize[selectedSize]!.offerLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-5 border-t border-border pt-5">
              <div className="space-y-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Select Size
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {product.sizes.map((size) => {
                    const soldOut = (stockBySize[size.label] ?? 0) <= 0;

                    return (
                      <button
                        type="button"
                        key={size.label}
                        onClick={() => {
                          setSelectedSize(size.label);
                          setQuantity((q) =>
                            Math.max(1, Math.min(q, MAX_QUANTITY_PER_SKU, stockBySize[size.label] ?? 0))
                          );
                          setNotice(null);
                        }}
                        disabled={soldOut}
                        aria-label={soldOut ? `${size.label} — out of stock` : size.label}
                        className={cn(
                          'min-h-[44px] rounded-full border px-5 py-2 text-sm font-medium transition-colors',
                          soldOut
                            ? 'cursor-not-allowed border-border text-muted-foreground line-through opacity-50'
                            : selectedSize === size.label
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-card text-foreground hover:border-primary'
                        )}
                      >
                        {size.label}
                      </button>
                    );
                  })}
                </div>

                {/* Says the same thing checkout will, before the customer commits. */}
                <p className={cn('text-sm', selectedOut ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                  {availability.label}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex h-12 w-full shrink-0 items-center justify-between rounded-full border border-border bg-card sm:w-auto sm:justify-start">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="flex h-full w-12 items-center justify-center rounded-l-full transition-colors hover:bg-muted"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="px-4 text-sm font-semibold tabular-nums" aria-label="Quantity">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= maxQuantity}
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    className="flex h-full w-12 items-center justify-center rounded-r-full transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <Button
                  disabled={selectedOut}
                  className="h-12 flex-1 rounded-full bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                  onClick={handleAdd}
                >
                  {selectedOut ? UNAVAILABLE_LABEL : 'Add to Bag'}
                </Button>
              </div>
              {notice && (
                <p className="text-sm text-muted-foreground" role="status">
                  {notice}
                </p>
              )}
            </div>

            <PromoDetails productId={product.id} />

            <div className="space-y-3 border-t border-border pt-5">
              <p className="text-base leading-relaxed text-muted-foreground">{product.tagline}</p>
              <p className="text-[15px] leading-relaxed text-foreground/85">{product.description}</p>
              {highlights.length > 0 && (
                <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-foreground/85">
                  {highlights.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* What shoppers check before buying, from the same figures checkout and the policies use. */}
            <ul className="space-y-2 rounded-[20px] border border-border bg-card p-5 text-sm text-muted-foreground">
              <li className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {FREE_DELIVERY_LINE}
              </li>
              <li className="flex items-center gap-2.5">
                <Wallet className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> Cash on delivery available
              </li>
              <li className="flex items-center gap-2.5">
                <RotateCcw className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <Link href="/refund-policy" className="text-foreground underline underline-offset-2 hover:text-primary">
                  Returns and refunds
                </Link>
              </li>
            </ul>

            <div className="border-t border-border pt-4">
              <h2 className="sr-only">Product details</h2>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="ingredients">
                  <AccordionTrigger className="min-h-[44px] py-4 text-sm font-semibold">
                    Key Ingredients
                  </AccordionTrigger>
                  <AccordionContent className="pt-2 text-[15px] leading-relaxed text-muted-foreground">
                    {product.ingredients.join(', ')}.
                    {product.skinTypes?.length ? (
                      <span className="mt-2 block">Suits {product.skinTypes.join(', ')} skin.</span>
                    ) : null}
                  </AccordionContent>
                </AccordionItem>
                {product.fullIngredients && (
                  <AccordionItem value="full-ingredients">
                    <AccordionTrigger className="min-h-[44px] py-4 text-sm font-semibold">
                      Full Ingredient List
                    </AccordionTrigger>
                    <AccordionContent className="pt-2 text-sm leading-relaxed text-muted-foreground">
                      {product.fullIngredients}
                    </AccordionContent>
                  </AccordionItem>
                )}
                <AccordionItem value="how-to-use">
                  <AccordionTrigger className="min-h-[44px] py-4 text-sm font-semibold">How to Use</AccordionTrigger>
                  <AccordionContent className="pt-2 text-[15px] leading-relaxed text-muted-foreground">
                    {howToUse ??
                      'Directions specific to this product are being reviewed. Until they are published here, follow the directions on the pack and patch test first.'}
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </div>

        <section
          className="mt-16 border-t border-border pt-12 md:mt-24 md:pt-16"
          aria-labelledby="recommendations-heading"
        >
          <div className="mb-8 flex items-end justify-between gap-4">
            <h2 id="recommendations-heading" className="font-headline text-2xl font-bold tracking-tight md:text-3xl">
              You May Also Like
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
            {recommendations.map((p) => (
              <ProductCard key={p.id} product={p} stock={catalogueStock} prices={cataloguePrices} />
            ))}
          </div>
        </section>
      </article>

      {/* Sticky mobile bar: price + Add to bag (safe-area aware) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <Price amount={activePrice} was={activeWasPrice} size="lg" />
            <p className="truncate text-xs text-muted-foreground">
              {selectedSize} · {selectedOut ? UNAVAILABLE_LABEL : 'In stock'}
            </p>
          </div>
          <Button
            disabled={selectedOut}
            onClick={handleAdd}
            className="h-11 shrink-0 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {selectedOut ? UNAVAILABLE_LABEL : 'Add to Bag'}
          </Button>
        </div>
      </div>
    </>
  );
}
