'use client';

import { X, Plus, Minus, ShoppingBag, ArrowRight } from 'lucide-react';
import { useApp } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Price } from '@/components/price';
import { FREE_SHIPPING_THRESHOLD_PAISE, formatPaise } from '@/lib/money';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import Image from 'next/image';
import Link from 'next/link';
import { MAX_QUANTITY_PER_SKU, subtotal as cartSubtotal, unitPrice } from '@/lib/cart';
import { useCartQuote } from '@/lib/use-cart-quote';
import { skuKey } from '@/modules/catalog/sku-price';
import { usePromotions } from '@/lib/use-promotions';
import { bagProgress } from '@/modules/offers/promotions';
import { productTint } from '@/components/product/product-tint';

export function CartDrawer() {
  const { cart, updateQuantity, removeFromCart, isCartOpen, setCartOpen, syncNotice, dismissSyncNotice } = useApp();

  /*
   * Every figure here comes from the current quote for each line's own SKU.
   * It used to multiply the product's base price, frozen when the item was
   * added, so a 90ml line showed the 30ml price and no price change or offer
   * ever reached the bag. Until the quote arrives (or if it fails) each line
   * shows its catalogue price for its size, labelled as unconfirmed.
   */
  const { quote, status: quoteStatus } = useCartQuote(cart, isCartOpen);
  const totals = cartSubtotal(cart, quote?.prices);
  const subtotal = totals.paise / 100;
  /*
   * Progress towards free delivery, from the threshold checkout charges by.
   * This bar used to promise a "Free Gift" at ₹1,199; no gift was ever added
   * to an order (audit #07).
   */
  const toFreeDelivery = Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - totals.paise);
  const progress = Math.min((totals.paise / FREE_SHIPPING_THRESHOLD_PAISE) * 100, 100);

  /*
   * Where the bag stands on each automatic offer ("add 1 more and the
   * lowest-priced is free"). Checkout applies the single best one, capped at
   * the profit floor, and shows the actual amount there.
   */
  const promotions = usePromotions();
  const priced = cart.map((line) => ({
    productId: line.productId,
    quantity: line.quantity,
    unitPrice: unitPrice(line, quote?.prices).price,
  }));
  const offerHints = promotions.flatMap((p) => {
    const hint = bagProgress(p, priced);
    return hint ? [{ id: p.id, ...hint }] : [];
  });

  return (
    <Sheet open={isCartOpen} onOpenChange={setCartOpen}>
      <SheetContent className="flex w-full max-w-none flex-col border-l border-border bg-background p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border bg-card px-5 py-5 sm:px-6">
          <SheetTitle className="flex items-center gap-2.5 pr-8 font-headline text-base font-bold">
            <ShoppingBag className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Shopping Bag ({cart.length})</span>
          </SheetTitle>
        </SheetHeader>

        {/* What changed when the guest bag joined the account's (lib/cart-merge). */}
        {syncNotice.length > 0 && (
          <div
            role="status"
            className="mx-5 mt-4 rounded-[14px] border border-border bg-card p-4 text-xs leading-relaxed sm:mx-6"
          >
            <p className="font-semibold">Your bag was combined with your account&apos;s</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
              {syncNotice.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={dismissSyncNotice}
              className="mt-2 inline-flex min-h-[44px] items-center underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-6">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center space-y-5 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-primary">
                <ShoppingBag className="h-9 w-9" aria-hidden="true" />
              </div>
              <div>
                <p className="font-headline text-lg font-bold text-foreground">Your bag is empty</p>
                <p className="mt-1.5 max-w-[240px] text-sm text-muted-foreground">
                  Start with cleanse, moisturise and protect.
                </p>
              </div>
              <Button
                className="h-12 w-full rounded-full bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 sm:w-auto sm:px-8"
                onClick={() => setCartOpen(false)}
              >
                Shop All
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {cart.map(({ product: item, ...line }) => {
                const unit = unitPrice(line, quote?.prices);
                const available = quote?.stock ? (quote.stock[skuKey(line.productId, line.size)] ?? 0) : null;
                const cap = Math.min(MAX_QUANTITY_PER_SKU, available ?? MAX_QUANTITY_PER_SKU);
                return (
                  <div
                    key={`${line.productId}-${line.size}`}
                    className="flex gap-4 border-b border-border pb-6 last:border-b-0 last:pb-0"
                  >
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={() => setCartOpen(false)}
                      tabIndex={-1}
                      aria-hidden="true"
                      className="relative h-24 w-20 shrink-0 overflow-hidden rounded-[14px] border border-border"
                      style={{ backgroundColor: productTint(item.id, item.category) }}
                    >
                      <Image src={item.images[0]} alt="" fill sizes="80px" className="object-cover" />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-headline text-sm font-semibold leading-snug text-foreground">
                            <Link
                              href={`/products/${item.slug}`}
                              onClick={() => setCartOpen(false)}
                              className="transition-colors hover:text-primary"
                            >
                              {item.name}
                            </Link>
                          </h4>
                          <p className="mt-0.5 text-xs text-muted-foreground">{line.size}</p>
                          {available !== null && line.quantity > available && (
                            <p className="mt-1 text-xs text-destructive" role="status">
                              {available === 0 ? 'Out of stock' : `Only ${available} available`}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(line.productId, line.size)}
                          aria-label={`Remove ${item.name} (${line.size}) from your bag`}
                          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                        <div className="inline-flex items-center rounded-full border border-border bg-card">
                          <button
                            type="button"
                            className="flex h-11 w-11 items-center justify-center rounded-l-full transition-colors hover:bg-muted disabled:opacity-40"
                            aria-label={`Decrease quantity of ${item.name} (${line.size})`}
                            disabled={line.quantity <= 1}
                            onClick={() => updateQuantity(line.productId, line.size, -1)}
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span
                            className="min-w-[24px] text-center text-sm font-semibold tabular-nums"
                            aria-label={`Quantity ${line.quantity}`}
                          >
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            className="flex h-11 w-11 items-center justify-center rounded-r-full transition-colors hover:bg-muted disabled:opacity-40"
                            aria-label={`Increase quantity of ${item.name} (${line.size})`}
                            disabled={line.quantity >= cap}
                            onClick={() => updateQuantity(line.productId, line.size, 1)}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <Price amount={(unit.price * line.quantity) / 100} size="base" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="space-y-4 border-t border-border bg-card px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium text-muted-foreground">
                <span>
                  {toFreeDelivery === 0 ? 'Free delivery' : `Add ${formatPaise(toFreeDelivery)} for free delivery`}
                </span>
                <span className="tabular-nums">{Math.round(progress)}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {offerHints.length > 0 && (
              <ul className="space-y-2" aria-label="Offers">
                {offerHints.map((h) => (
                  <li
                    key={h.id}
                    className={`rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                      h.qualifies ? 'bg-accent text-accent-foreground' : 'bg-amber-50 text-amber-950'
                    }`}
                  >
                    {h.message}
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-baseline justify-between">
              <span className="font-headline text-lg font-bold tracking-tight">Subtotal</span>
              <Price amount={subtotal} size="lg" />
            </div>
            {!totals.confirmed && (
              <p className="text-xs text-muted-foreground" role="status">
                {quoteStatus === 'error'
                  ? 'Current prices could not be confirmed. Checkout shows the final amount before you pay.'
                  : 'Checking current prices…'}
              </p>
            )}

            <div className="space-y-2.5">
              <Link href="/checkout" onClick={() => setCartOpen(false)} className="block w-full">
                <Button className="group h-12 w-full rounded-full bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
                  Checkout Now{' '}
                  <ArrowRight
                    className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Button>
              </Link>
              <p className="text-center text-xs text-muted-foreground">
                Prices include GST. Delivery is shown at checkout.
              </p>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
