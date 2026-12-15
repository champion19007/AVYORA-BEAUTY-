'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { calculateTotals, formatPaise } from '@/lib/money';
import { placeOrder, sendCheckoutCode, verifyCheckoutCode } from './actions';
import { Check, Loader2, Lock, MapPin, Plus, ShoppingBag } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Address } from '@/lib/addresses';
import { skuKey, type SkuPrice } from '@/modules/catalog/sku-price';
import type { StockByKey } from '@/modules/catalog/storefront-data';
import { MAX_QUANTITY_PER_SKU, stockProblems, unitPrice } from '@/lib/cart';
import { closeAttempt, forgetAttempt, openAttempt, rememberAttempt } from '@/lib/payment-attempt';
import type { AppliedOffer } from '@/modules/offers/engine';
import { COD_MAX_PAISE } from '@/modules/shipping/cod-policy';
import { productTint } from '@/components/product/product-tint';

type Errors = Record<string, string>;

/**
 * The address fields, shown only when entering a new address.
 *
 * Email is deliberately not among them: it is needed for every order, saved
 * address or not, so it renders separately and always.
 */
const ADDRESS_FIELDS = [
  { name: 'fullName', label: 'Full name', autoComplete: 'name', span: 2 },
  // `inputMode` decides which keyboard a phone shows. Without it a customer
  // types ten digits on a QWERTY layout at the highest-value step in the
  // funnel. `type` stays text: `type="number"` brings spinner arrows and
  // silently drops a leading zero.
  {
    name: 'phone',
    label: 'Mobile number',
    autoComplete: 'tel',
    span: 1,
    inputMode: 'numeric' as const,
  },
  { name: 'line1', label: 'Address', autoComplete: 'address-line1', span: 2 },
  {
    name: 'line2',
    label: 'Apartment, landmark (optional)',
    autoComplete: 'address-line2',
    span: 2,
  },
  { name: 'city', label: 'City', autoComplete: 'address-level2', span: 1 },
  { name: 'state', label: 'State', autoComplete: 'address-level1', span: 1 },
  {
    name: 'postalCode',
    label: 'PIN code',
    autoComplete: 'postal-code',
    span: 1,
    inputMode: 'numeric' as const,
  },
] as const;

/** Flattens a saved address into the shape the form state holds. */
function addressToValues(a: Address): Record<string, string> {
  return {
    fullName: a.fullName,
    phone: a.phone,
    line1: a.line1,
    // The saved book has a separate landmark; checkout carries one line, so
    // they are joined rather than dropped — the courier needs both.
    line2: [a.line2, a.landmark].filter(Boolean).join(', '),
    city: a.city,
    state: a.state,
    postalCode: a.postalCode,
  };
}

/**
 * Confirmation URL. Guests carry a signed token because the order page shows
 * their address and phone number and must not be readable by URL alone.
 */
/** One key per checkout attempt; a retry of the same attempt reuses it. */
function newCheckoutKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `chk_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function orderUrl(orderNumber: string, accessToken?: string | null) {
  return accessToken ? `/orders/${orderNumber}?t=${encodeURIComponent(accessToken)}` : `/orders/${orderNumber}`;
}

/** Loads Cashfree's checkout SDK once, on demand. */
function loadCashfreeScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Cashfree) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/** Ten digits, accepting how people type them ("+91 98765 43210", "09876543210"); same rule as lib/checkout-phone. */
const tenDigitMobile = (raw: string) =>
  raw
    .trim()
    .replace(/[\s-]/g, '')
    .replace(/^(\+91|0)/, '');
const isMobile = (raw: string) => /^[6-9]\d{9}$/.test(tenDigitMobile(raw));

/**
 * Guest checkout's mobile number: Get OTP, enter the code, Verify. Once
 * verified the number is locked (greyed out) so the proof cannot drift from
 * the number the order ships to; "Change" unlocks it and drops the proof.
 */
function VerifiedPhoneField({
  value,
  onChange,
  proof,
  onProof,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  proof: string | null;
  onProof: (proof: string | null) => void;
  error?: string;
}) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const verified = proof !== null;

  const send = async () => {
    setBusy(true);
    setMessage(null);
    const result = await sendCheckoutCode(value);
    setBusy(false);
    if (!result.ok) return setMessage(result.error);
    setSent(true);
    setCode('');
  };

  const verify = async () => {
    setBusy(true);
    setMessage(null);
    const result = await verifyCheckoutCode(value, code);
    setBusy(false);
    if (result.ok) onProof(result.proof);
    else setMessage(result.error);
  };

  const shown = message ?? error;
  return (
    <>
      <Label htmlFor="phone" className="text-xs font-medium">
        Mobile number
      </Label>
      <div className="mt-1.5 flex gap-2">
        <Input
          id="phone"
          name="phone"
          type="text"
          inputMode="numeric"
          autoComplete="tel"
          value={value}
          disabled={verified}
          onChange={(e) => {
            onChange(e.target.value);
            // A code was sent to the old number; start again for the new one.
            setSent(false);
          }}
          aria-invalid={!!shown}
          aria-describedby={shown ? 'phone-error' : verified ? 'phone-verified' : undefined}
          className={cn('h-11 min-w-0 flex-1 rounded-xl text-base', verified && 'bg-muted text-muted-foreground')}
        />
        {verified ? (
          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0 rounded-full"
            onClick={() => (onProof(null), setSent(false))}
          >
            Change
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0 rounded-full"
            disabled={busy || !isMobile(value)}
            onClick={send}
          >
            {busy && !sent ? <Loader2 className="h-4 w-4 animate-spin" /> : sent ? 'Resend' : 'Get OTP'}
          </Button>
        )}
      </div>

      {verified && (
        <p id="phone-verified" className="mt-1.5 flex items-center gap-1 text-xs font-medium text-primary">
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Number verified
        </p>
      )}

      {!verified && sent && (
        <div className="mt-3">
          <div className="flex gap-2">
            <Input
              id="phone-code"
              aria-label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="h-11 min-w-0 flex-1 rounded-xl text-base tracking-[0.3em]"
            />
            <Button
              type="button"
              className="h-11 shrink-0 rounded-full"
              disabled={busy || code.length !== 6}
              onClick={verify}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify'}
            </Button>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">We sent a code by SMS to {value.trim()}.</p>
        </div>
      )}

      {shown && (
        <p id="phone-error" role="alert" className="mt-1.5 text-xs text-destructive">
          {shown}
        </p>
      )}
    </>
  );
}

export function CheckoutClient({
  onlineEnabled,
  savedAddresses = [],
  prices,
  stock = null,
  defaultEmail = '',
  phoneCheck = false,
}: {
  onlineEnabled: boolean;
  /** Guests must verify the delivery number by SMS before ordering (lib/checkout-phone.ts). */
  phoneCheck?: boolean;
  /** The signed-in customer's address book. Empty for guests. */
  savedAddresses?: Address[];
  /**
   * Current prices in paise, read from Postgres for this render with the rule
   * checkout charges by. The bag in the browser remembers the price at the
   * moment an item was added, which may be days old; this is what is true now.
   */
  prices: Record<string, SkuPrice>;
  /**
   * Current stock per SKU, read fresh for this render; null with no database.
   * Display only: the order transaction reserves stock and is the authority.
   */
  stock?: StockByKey | null;
  /** Email from the session, so it is not retyped. */
  defaultEmail?: string;
}) {
  const { cart, cartReady, updateQuantity, removeFromCart, clearCart } = useApp();
  const router = useRouter();

  // Pre-select the default address, so a returning customer can pay without
  // touching the form at all.
  const preselected = savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(preselected?.id ?? null);
  const [values, setValues] = useState<Record<string, string>>(() => ({
    email: defaultEmail,
    ...(preselected ? addressToValues(preselected) : {}),
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [phoneProof, setPhoneProof] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // The waiting room: shown while the server is turning checkouts away for a moment (lib/checkout-gate.ts).
  const [waiting, setWaiting] = useState<string | null>(null);

  /*
   * Lines asking for more than is in stock, so the customer can fix them here
   * rather than after submitting. The order transaction still decides.
   */
  const problems = stock ? stockProblems(cart, stock) : [];
  const [chosenMethod, setMethod] = useState<'cashfree' | 'cod'>(onlineEnabled ? 'cashfree' : 'cod');

  /*
   * The offer the server would give this bag (modules/offers), asked again
   * whenever the bag, the code or the email changes. Placing the order quotes
   * again from the database; this only shows the same answer early.
   */
  const [codeInput, setCodeInput] = useState('');
  const [offerCode, setOfferCode] = useState<string | null>(null);
  const [quote, setQuote] = useState<{ applied: AppliedOffer | null; codeProblem: string | null }>({
    applied: null,
    codeProblem: null,
  });
  const quoteEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((values.email ?? '').trim()) ? values.email.trim() : '';
  const bagKey = cart.map((l) => `${l.productId}:${l.size}:${l.quantity}`).join('|');
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      const res = await fetch('/api/offers/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          items: cart.map((l) => ({ productId: l.productId, size: l.size, quantity: l.quantity })),
          code: offerCode ?? undefined,
          email: quoteEmail,
        }),
      }).catch(() => null);
      if (res?.ok) setQuote(await res.json());
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bagKey stands for the cart's contents
  }, [bagKey, offerCode, quoteEmail, prices]);

  const discount = quote.applied?.itemDiscount ?? 0;
  const totals = useMemo(
    () =>
      calculateTotals(
        // Each line at the current price for its own SKU, from this render.
        cart.map((line) => ({
          unitPrice: unitPrice(line, prices).price / 100,
          quantity: line.quantity,
        })),
        discount,
        { freeDelivery: quote.applied?.freeDelivery }
      ),
    [cart, prices, discount, quote.applied?.freeDelivery]
  );

  /*
   * Whether couriers reach this PIN code and take cash there, asked once the
   * code is complete. Placing the order checks again; this only answers early.
   */
  const pin = (values.postalCode ?? '').trim();
  const [delivery, setDelivery] = useState<{
    pin: string;
    deliverable: boolean;
    cod: boolean;
    days: number | null;
  } | null>(null);
  useEffect(() => {
    if (!/^\d{6}$/.test(pin)) return;
    const ctrl = new AbortController();
    fetch(`/api/delivery/check?pin=${pin}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.known && setDelivery({ pin, deliverable: d.deliverable, cod: d.cod, days: d.days }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [pin]);
  const here = delivery?.pin === pin ? delivery : null;
  const codBlocked =
    totals.total > COD_MAX_PAISE
      ? `Available on orders up to ${formatPaise(COD_MAX_PAISE)}.`
      : here && !here.cod
        ? `Not available at PIN code ${pin}.`
        : null;
  // Cash on delivery stops being an option when the bag outgrows the limit or the PIN code takes no cash.
  const method = codBlocked && chosenMethod === 'cod' && onlineEnabled ? 'cashfree' : chosenMethod;

  const set = (name: string, value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: '' }));
  };

  /**
   * Collects errors without touching state.
   *
   * Split out because the submit handler needs the errors *now* — to decide
   * where to move focus — and reading them back from state would see the
   * previous render's value.
   */
  const validateErrors = (): Errors => {
    const e: Errors = {};
    if (!values.fullName || values.fullName.trim().length < 2) e.fullName = 'Enter your full name';
    if (!isMobile(values.phone || '')) e.phone = 'Enter a valid Indian mobile number';
    else if (phoneCheck && !phoneProof) e.phone = 'Verify your mobile number with the code we send';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((values.email || '').trim())) e.email = 'Enter a valid email address';
    if (!values.line1 || values.line1.trim().length < 4) e.line1 = 'Enter your address';
    if (!values.city || values.city.trim().length < 2) e.city = 'Enter your city';
    if (!values.state || values.state.trim().length < 2) e.state = 'Enter your state';
    if (!/^\d{6}$/.test((values.postalCode || '').trim())) e.postalCode = 'Enter a valid 6-digit PIN code';
    else if (here && !here.deliverable) e.postalCode = `Our couriers do not deliver to ${pin} yet`;
    return e;
  };

  /*
   * One key for this checkout attempt, held for the life of the form.
   *
   * Sent with every submission, so a retry after a timeout — or a second tap
   * on a slow connection — resolves to the order that was already created
   * rather than a second one. `submitting` disables the button, but that only
   * helps in the browser: it does nothing about a request the network
   * duplicated or the customer retried after giving up on a spinner.
   *
   * Deliberately not regenerated on failure. A failed attempt left no order
   * behind, so the key is still free, and keeping it means a retry of an
   * *apparent* failure that actually succeeded is still deduplicated.
   */
  const [idempotencyKey, setIdempotencyKey] = useState(newCheckoutKey);

  /*
   * Coming back from the payment screen without paying (the back button,
   * Cashfree's cancel, a reopened tab): close that attempt so nothing is
   * ordered and its stock is returned now, not by tomorrow's sweep. Runs on
   * mount and on `pageshow`, because the back button restores this page from
   * the browser's cache without remounting it, Pay button still spinning.
   */
  useEffect(() => {
    const resume = async () => {
      setSubmitting(false);
      const attempt = openAttempt();
      if (!attempt) return;
      const outcome = await closeAttempt(attempt);
      if (outcome === 'paid') {
        forgetAttempt();
        clearCart();
        router.replace(orderUrl(attempt.orderNumber, attempt.token));
        return;
      }
      if (outcome === 'cancelled') {
        forgetAttempt();
        // That attempt's key now belongs to a cancelled order: start afresh.
        setIdempotencyKey(newCheckoutKey());
        setFormError(
          'Your payment was not completed, so nothing was ordered and you have not been charged. Your bag is still here.'
        );
        return;
      }
      if (outcome === 'pending') {
        setFormError(
          `A payment for order ${attempt.orderNumber} is still being processed. If it completes you will get a confirmation; if not, nothing will be ordered.`
        );
      }
    };
    void resume();
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) void resume();
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buildPayload = () => ({
    idempotencyKey,
    ...(offerCode ? { offerCode } : {}),
    // The discount shown; the server refuses the order if it has changed since.
    expectedDiscountPaise: discount,
    ...(phoneProof ? { phoneProof } : {}),
    email: values.email.trim(),
    address: {
      fullName: values.fullName.trim(),
      line1: values.line1.trim(),
      line2: values.line2?.trim() || '',
      city: values.city.trim(),
      state: values.state.trim(),
      postalCode: values.postalCode.trim(),
      country: 'IN',
      phone: tenDigitMobile(values.phone),
    },
    items: cart.map((line) => ({
      productId: line.productId,
      size: line.size,
      quantity: line.quantity,
      // What the customer was shown. The server refuses the order if a price
      // has moved since, rather than charging an amount nobody agreed to.
      ...(prices[skuKey(line.productId, line.size)]
        ? { expectedUnitPaise: prices[skuKey(line.productId, line.size)].price }
        : {}),
    })),
  });

  /**
   * Puts the cursor on the first field that failed.
   *
   * Validation used to set error text and stop there. On a phone the address
   * form is taller than the screen, so a customer with an invalid PIN code
   * taps "Place order", nothing appears to happen, and the message explaining
   * why is several hundred pixels above them. They tap again, then leave.
   *
   * Focusing also announces the field and its error to a screen reader, which
   * the silent version never did: `aria-describedby` is only read when the
   * input has focus.
   *
   * Ordered by the DOM, not by the error object — the first *visible* problem
   * is the one to send someone to, and object key order is not that.
   */
  const focusFirstError = (found: Errors) => {
    const order = ['email', ...ADDRESS_FIELDS.map((f) => f.name)];
    const firstBad = order.find((name) => found[name]);
    if (!firstBad) return;

    const el = document.getElementById(firstBad);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  };

  /**
   * Retries an attempt the server turned away as `busy`. Nothing was created,
   * so retrying is safe. The gaps grow and are randomised, so buyers turned
   * away together do not all come back in the same second.
   */
  const untilNotBusy = async <T,>(attempt: () => Promise<T>): Promise<T> => {
    for (let tries = 0; ; tries++) {
      const result = await attempt();
      if ((result as { code?: unknown }).code !== 'busy' || tries >= 8) {
        setWaiting(null);
        return result;
      }
      const delay = Math.min(10_000, 1_500 * 2 ** tries) * (0.5 + Math.random());
      setWaiting(
        `Lots of people are checking out right now. Keeping your place: trying again in ${Math.ceil(delay / 1000)} seconds…`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const found = validateErrors();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      focusFirstError(found);
      return;
    }

    setSubmitting(true);

    if (method === 'cod') {
      const result = await untilNotBusy(() =>
        placeOrder({
          ...buildPayload(),
          paymentMethod: 'cod',
        })
      );
      if (result.ok) {
        // The bag was never emptied after an order, so a customer who had
        // just ordered was one click from ordering the same items again.
        clearCart();
        router.push(orderUrl(result.orderNumber, result.accessToken));
        return;
      }
      setFormError(result.error);
      // A changed price: fetch the current quote so the summary shows it. An unverified number
      // means the session ended mid-checkout: re-render as a guest, which shows the code field.
      if (result.code === 'price_changed' || result.code === 'phone_unverified') router.refresh();
      setSubmitting(false);
      return;
    }

    // Online payment. The server creates our order and a matching Cashfree
    // order; the amount charged is whatever the server calculated, never a
    // figure supplied by this browser.
    const created = await untilNotBusy(() =>
      fetch('/api/payments/cashfree/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...buildPayload(), paymentMethod: 'cashfree' }),
      })
        .then((r) => r.json().then((body) => ({ ok: r.ok, body, code: body?.code as string | undefined })))
        .catch(() => ({ ok: false, body: null as any, code: undefined }))
    );

    if (!created.ok) {
      if (created.body?.code === 'attempt_closed') setIdempotencyKey(newCheckoutKey());
      setFormError(created.body?.error ?? 'We could not start the payment. Please try again.');
      if (created.body?.code === 'price_changed' || created.body?.code === 'phone_unverified') router.refresh();
      setSubmitting(false);
      return;
    }

    const loaded = await loadCashfreeScript();
    if (!loaded) {
      setFormError('Could not reach the payment provider. Check your connection and try again.');
      setSubmitting(false);
      return;
    }

    const { paymentSessionId, mode, orderNumber, accessToken } = created.body;
    // Cashfree redirects back to /checkout/return, which asks our server what
    // was paid. The token that opens the order page survives the round trip here.
    try {
      sessionStorage.setItem(`order-token:${orderNumber}`, accessToken);
    } catch {}
    if (accessToken) rememberAttempt({ orderNumber, token: accessToken });
    const cashfree = (window as any).Cashfree({
      mode: mode === 'production' ? 'production' : 'sandbox',
    });
    const result = await cashfree.checkout({
      paymentSessionId,
      redirectTarget: '_self',
    });
    // Only reached when the redirect did not happen.
    if (result?.error) {
      setFormError('That payment did not go through. Try again, or choose cash on delivery.');
      setSubmitting(false);
    }
  };

  // The bag is read from storage after mount; until then, show nothing rather than "Your bag is empty".
  if (!cartReady) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (cart.length === 0) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-16 text-center sm:py-24">
        <ShoppingBag className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-6 font-headline text-3xl font-bold tracking-tight">Your bag is empty</h1>
        <p className="mt-3 text-muted-foreground">Add a formulation before checking out.</p>
        <Link href="/collections" className="mt-8 block sm:inline-block">
          <Button className="h-12 w-full rounded-full px-8 text-sm font-medium sm:w-auto">Browse products</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 sm:py-14">
      <header className="mb-8 text-center sm:mb-12">
        <span className="eyebrow">Checkout</span>
        <h1 className="mt-2 font-headline text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
          Complete your order
        </h1>
      </header>

      <form onSubmit={submit} className="grid grid-cols-1 gap-8 lg:grid-cols-5 lg:gap-12">
        <div className="min-w-0 lg:col-span-3">
          <h2 className="font-headline text-xl font-bold tracking-tight">Delivery details</h2>

          {/* Address book, when the customer has one. Choosing a saved address
              fills the form state and hides the fields; "a new address" clears
              them and brings the fields back. */}
          {savedAddresses.length > 0 && (
            <div className="mt-5 space-y-3" role="radiogroup" aria-label="Delivery address">
              {savedAddresses.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={selectedAddressId === a.id}
                  onClick={() => {
                    setSelectedAddressId(a.id);
                    setValues((v) => ({ ...v, ...addressToValues(a) }));
                    setErrors({});
                  }}
                  className={cn(
                    'flex w-full gap-3 rounded-[20px] border p-4 text-left transition-colors sm:p-5',
                    selectedAddressId === a.id
                      ? 'border-primary bg-accent/60'
                      : 'border-border bg-card hover:border-primary/50'
                  )}
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 text-sm leading-relaxed">
                    <span className="font-medium">{a.fullName}</span>
                    {a.isDefault && <span className="ml-2 text-xs font-semibold text-primary">Default</span>}
                    <span className="mt-1 block text-muted-foreground">
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.postalCode}
                      <span className="block">Phone: {a.phone}</span>
                    </span>
                  </span>
                </button>
              ))}

              <button
                type="button"
                role="radio"
                aria-checked={selectedAddressId === null}
                onClick={() => {
                  setSelectedAddressId(null);
                  // Clear the address, keep the email — it is not part of it.
                  setValues((v) => ({ email: v.email ?? '' }));
                  setErrors({});
                }}
                className={cn(
                  'flex min-h-[44px] w-full items-center gap-3 rounded-[20px] border p-4 text-left transition-colors sm:p-5',
                  selectedAddressId === null
                    ? 'border-primary bg-accent/60'
                    : 'border-border bg-card hover:border-primary/50'
                )}
              >
                <Plus className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="text-sm font-medium">Deliver to a new address</span>
              </button>
            </div>
          )}

          {/* Email is required for every order, saved address or not. */}
          <div className="mt-6">
            <Label htmlFor="email" className="text-xs font-medium">
              Email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={values.email ?? ''}
              onChange={(e) => set('email', e.target.value)}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              className="mt-1.5 h-11 rounded-xl text-base"
            />
            {errors.email && (
              <p id="email-error" className="mt-1.5 text-xs text-destructive">
                {errors.email}
              </p>
            )}
          </div>

          <div
            className={cn(
              'mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2',
              // A chosen saved address needs no fields; its values are already
              // in state and submit reads from there.
              selectedAddressId !== null && 'hidden'
            )}
          >
            {ADDRESS_FIELDS.map((f) =>
              f.name === 'phone' && phoneCheck ? (
                <div key={f.name} className="sm:col-span-2">
                  <VerifiedPhoneField
                    value={values.phone ?? ''}
                    onChange={(v) => set('phone', v)}
                    proof={phoneProof}
                    onProof={(proof) => {
                      setPhoneProof(proof);
                      setErrors((e) => ({ ...e, phone: '' }));
                    }}
                    error={errors.phone}
                  />
                </div>
              ) : (
                <div key={f.name} className={cn(f.span === 2 && 'sm:col-span-2')}>
                  <Label htmlFor={f.name} className="text-xs font-medium">
                    {f.label}
                  </Label>
                  <Input
                    id={f.name}
                    name={f.name}
                    // Every address field is plain text; email moved out above.
                    type="text"
                    inputMode={'inputMode' in f ? f.inputMode : undefined}
                    autoComplete={f.autoComplete}
                    value={values[f.name] ?? ''}
                    onChange={(e) => set(f.name, e.target.value)}
                    aria-invalid={!!errors[f.name]}
                    aria-describedby={errors[f.name] ? `${f.name}-error` : undefined}
                    className="mt-1.5 h-11 rounded-xl text-base"
                  />
                  {errors[f.name] && (
                    <p id={`${f.name}-error`} className="mt-1.5 text-xs text-destructive">
                      {errors[f.name]}
                    </p>
                  )}
                </div>
              )
            )}
          </div>

          {here && (
            <p
              className={cn('mt-4 text-sm', here.deliverable ? 'text-muted-foreground' : 'text-destructive')}
              role="status"
            >
              {here.deliverable
                ? `Delivers to ${pin}${here.days ? ` in about ${here.days} day${here.days === 1 ? '' : 's'}` : ''}.`
                : `Our couriers do not deliver to ${pin} yet. Please use another address.`}
            </p>
          )}

          <h2 className="mt-10 font-headline text-xl font-bold tracking-tight">Payment</h2>
          <div className="mt-4 space-y-3" role="radiogroup" aria-label="Payment method">
            {onlineEnabled && (
              <button
                type="button"
                role="radio"
                aria-checked={method === 'cashfree'}
                onClick={() => setMethod('cashfree')}
                className={cn(
                  'w-full rounded-[20px] border p-4 text-left transition-colors sm:p-5',
                  method === 'cashfree'
                    ? 'border-primary bg-accent/60'
                    : 'border-border bg-card hover:border-primary/50'
                )}
              >
                <p className="text-sm font-medium">Pay online</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  UPI, cards, net banking and wallets, secured by Cashfree.
                </p>
              </button>
            )}
            <button
              type="button"
              role="radio"
              aria-checked={method === 'cod'}
              aria-disabled={codBlocked !== null}
              disabled={codBlocked !== null && onlineEnabled}
              onClick={() => setMethod('cod')}
              className={cn(
                'w-full rounded-[20px] border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:p-5',
                method === 'cod' ? 'border-primary bg-accent/60' : 'border-border bg-card hover:border-primary/50'
              )}
            >
              <p className="text-sm font-medium">Cash on delivery</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {codBlocked ?? 'Pay the courier when your order arrives. We ask you to confirm before we pack it.'}
              </p>
            </button>
          </div>
          {!onlineEnabled && (
            <p className="mt-3 text-xs text-muted-foreground">Online payment is not enabled on this deployment yet.</p>
          )}
        </div>

        {/* ---------------------------------------------------------- summary */}
        <aside className="min-w-0 lg:col-span-2">
          <div className="rounded-[20px] border border-border bg-card p-5 sm:p-6">
            <h2 className="font-headline text-xl font-bold tracking-tight">Your order</h2>

            <ul className="mt-5 space-y-4">
              {cart.map(({ product: item, ...line }) => {
                const unit = unitPrice(line, prices);
                const available = stock ? (stock[skuKey(line.productId, line.size)] ?? 0) : null;
                const cap = Math.min(MAX_QUANTITY_PER_SKU, available ?? MAX_QUANTITY_PER_SKU);
                return (
                  <li key={`${line.productId}-${line.size}`} className="flex gap-3">
                    <div
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border"
                      style={{ backgroundColor: productTint(item.id, item.category) }}
                    >
                      <Image src={item.images[0]} alt={item.name} fill sizes="64px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{line.size}</p>
                      {available !== null && line.quantity > available && (
                        <p className="mt-0.5 text-xs text-destructive">
                          {available === 0
                            ? 'Out of stock. Remove it to continue.'
                            : `Only ${available} available. Reduce the quantity to continue.`}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center rounded-full border border-border bg-background">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.name}`}
                            disabled={line.quantity <= 1}
                            onClick={() => updateQuantity(line.productId, line.size, -1)}
                            className="flex h-9 w-9 items-center justify-center rounded-l-full text-sm disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="px-2 text-xs font-medium tabular-nums">{line.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.name}`}
                            disabled={line.quantity >= cap}
                            onClick={() => updateQuantity(line.productId, line.size, 1)}
                            className="flex h-9 w-9 items-center justify-center rounded-r-full text-sm disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(line.productId, line.size)}
                          className="inline-flex min-h-[36px] items-center px-1 text-xs text-muted-foreground underline hover:text-destructive"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {formatPaise(unit.price * line.quantity)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-6 space-y-2 border-t border-border pt-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatPaise(totals.subtotal)}</dd>
              </div>
              {quote.applied && discount > 0 && (
                <div className="flex justify-between text-primary">
                  <dt>{quote.applied.name}</dt>
                  <dd className="tabular-nums">−{formatPaise(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Delivery</dt>
                <dd className="tabular-nums">{totals.shipping === 0 ? 'Free' : formatPaise(totals.shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPaise(totals.total)}</dd>
              </div>
              <p className="pt-1 text-xs text-muted-foreground">Includes {formatPaise(totals.tax)} GST</p>
            </dl>

            <div className="mt-5 border-t border-border pt-5">
              {offerCode && quote.applied?.couponCode === offerCode ? (
                <p className="flex items-center justify-between text-sm">
                  <span>
                    Code <span className="font-medium">{offerCode}</span> applied
                  </span>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center text-muted-foreground underline underline-offset-2"
                    onClick={() => {
                      setOfferCode(null);
                      setCodeInput('');
                    }}
                  >
                    Remove
                  </button>
                </p>
              ) : (
                <div className="flex gap-2">
                  <label htmlFor="offer-code" className="sr-only">
                    Offer code
                  </label>
                  <Input
                    id="offer-code"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setOfferCode(codeInput.trim().toUpperCase() || null);
                      }
                    }}
                    placeholder="Offer code"
                    className="h-11 min-w-0 flex-1 rounded-xl text-base uppercase"
                    maxLength={30}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 shrink-0 rounded-full px-5"
                    onClick={() => setOfferCode(codeInput.trim().toUpperCase() || null)}
                  >
                    Apply
                  </Button>
                </div>
              )}
              {offerCode && quote.codeProblem && (
                <p role="status" className="mt-2 text-xs text-destructive">
                  {quote.codeProblem}
                </p>
              )}
            </div>

            {problems.length > 0 && (
              <p role="alert" className="mt-5 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                Some items are no longer available in the quantity in your bag. Adjust them above to continue.
              </p>
            )}

            {waiting && (
              <p role="status" className="mt-5 rounded-xl bg-muted p-3 text-sm">
                {waiting}
              </p>
            )}

            {formError && (
              <p role="alert" className="mt-5 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                {formError}
              </p>
            )}

            <Button
              type="submit"
              disabled={submitting || problems.length > 0}
              className="mt-6 h-12 w-full gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {method === 'cashfree' ? 'Opening payment' : 'Placing order'}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  {method === 'cashfree' ? `Pay ${formatPaise(totals.total)}` : 'Place order'}
                </>
              )}
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
}
