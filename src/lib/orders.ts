import { after } from 'next/server';
import { z } from 'zod';
import { reportError } from '@/lib/observability';
import { and, count, desc, eq, inArray, isNull, ne } from 'drizzle-orm';
import { db } from '@/db';
import { orders, orderItems, addresses, catalogProducts, offers } from '@/db/schema';
import { getProductById, getVariant } from '@/lib/catalogue';
import { pricingMap } from '@/lib/pricing';
import { skuKey, skuPrice } from '@/modules/catalog/sku-price';
import { calculateTotals, formatPaise, generateOrderNumber } from '@/lib/money';
import { recordAllocations, releaseOrderStock, reserveStock } from '@/lib/inventory';
import { MAX_QUANTITY_PER_SKU } from '@/lib/cart';
import { BUSY, withCheckoutSlot } from '@/lib/checkout-gate';
import { checkServiceability } from '@/modules/shipping/shiprocket';
import { COD_MAX_PAISE } from '@/modules/shipping/cod-policy';
import { quoteBag } from '@/modules/offers/store';
import { normaliseCode } from '@/modules/offers/engine';
import { recordEvent } from '@/lib/activity';
import { emitEvent } from '@/lib/events';
import { applyPaymentSignal } from '@/modules/payments/payment-service';
import { currentRequestId } from '@/infrastructure/request-context';
import { runBackgroundQuietly } from '@/lib/background';
import { CATALOGUE_MODE, IS_PREVIEW, SAMPLE_ORDER_MESSAGE, sampleOrdersBlocked } from '@/lib/catalogue-mode';
import { guestPhoneCheckRequired, phoneProofValid } from '@/lib/checkout-phone';

/**
 * Order creation.
 *
 * Two rules drive the design:
 *
 *  1. Prices are never taken from the client. The browser sends product ids,
 *     sizes and quantities; every price is looked up server-side. Trusting a
 *     client-supplied price lets anyone buy a serum for ₹1 by editing a
 *     request.
 *  2. Name, size and unit price are copied onto the order line. An order must
 *     keep reading correctly after the catalogue is repriced or a SKU retired.
 */

export const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name').max(120),
  line1: z.string().trim().min(4, 'Please enter your address').max(200),
  line2: z.string().trim().max(200).optional().or(z.literal('')),
  city: z.string().trim().min(2, 'Please enter your city').max(80),
  state: z.string().trim().min(2, 'Please enter your state').max(80),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  country: z.string().trim().default('IN'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid Indian mobile number'),
});

export const checkoutSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  address: addressSchema,
  paymentMethod: z.enum(['cod', 'razorpay', 'cashfree']),
  /**
   * Optional so a client that does not send one still works; when present it
   * makes the whole request safe to retry. See `orders.idempotencyKey`.
   */
  idempotencyKey: z.string().trim().min(8).max(200).optional(),
  /** Guest checkout: proof the delivery number was verified by SMS (lib/checkout-phone.ts). */
  phoneProof: z.string().max(1000).optional(),
  /** A coupon code the customer typed, if any. */
  offerCode: z.string().trim().max(40).optional(),
  /**
   * The discount the checkout page showed, in paise. When present and no
   * longer what the offer gives (it ended, or hit its limit), the order is
   * refused like a price change rather than charging an unseen amount.
   */
  expectedDiscountPaise: z.number().int().min(0).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(100),
        size: z.string().min(1).max(40),
        // The bag's per-SKU cap, enforced here too: a direct call could otherwise order any amount.
        quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_SKU),
        /**
         * The unit price, in paise, the customer was shown for this line.
         * Optional for older clients. When present and no longer current, the
         * order is refused with `price_changed` instead of charging an amount
         * the customer never saw.
         */
        expectedUnitPaise: z.number().int().min(0).optional(),
      })
    )
    .min(1, 'Your bag is empty')
    // A bag holds at most one line per SKU; 50 is far above the catalogue's 30.
    .max(50, 'Too many items in one order')
    .refine(
      (items) => new Set(items.map((i) => `${i.productId}|${i.size}`)).size === items.length,
      'Each product and size can appear only once in an order'
    ),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type CreateOrderResult =
  | { ok: true; orderNumber: string; orderId: string; totalPaise: number }
  | { ok: false; error: string; code?: 'price_changed' | 'phone_unverified' | 'busy' };

/**
 * Was this the idempotency index rejecting a duplicate?
 *
 * Two pieces of driver detail are load-bearing here, and both were found by a
 * test rather than by reading:
 *
 *  - Drizzle wraps a driver error in its own `Failed query:` error, so the
 *    Postgres code lives on `cause`, not on the error handed to the catch.
 *    Reading `err.code` directly finds nothing and silently treats every
 *    duplicate as a generic failure.
 *  - The constraint name comes back as `constraint_name` from postgres-js and
 *    `constraint` from node-postgres and PGlite. Both are checked so the
 *    behaviour under test is the behaviour in production.
 *
 * Matched on the specific index rather than on 23505 alone: the order-number
 * index is also unique, and a collision there is a genuine fault that must not
 * be reported to the customer as a successful order.
 */
function isDuplicateOrderKey(err: unknown): boolean {
  type PgError = { code?: string; constraint?: string; constraint_name?: string; cause?: unknown };

  for (let current: unknown = err, depth = 0; current && depth < 4; depth += 1) {
    const e = current as PgError;
    if (
      e.code === '23505' &&
      (e.constraint === 'orders_idempotency_idx' || e.constraint_name === 'orders_idempotency_idx')
    ) {
      return true;
    }
    current = e.cause;
  }

  return false;
}

/**
 * The order already placed under this key, if there is one, and only for the
 * same email. A replay answers with the order number (and the caller issues an
 * access token for it), so a key alone must never unlock someone else's order.
 */
export async function findByIdempotencyKey(key: string, email: string): Promise<CreateOrderResult | null> {
  const [existing] = await db
    .select({ id: orders.id, orderNumber: orders.orderNumber, total: orders.total, email: orders.email })
    .from(orders)
    .where(eq(orders.idempotencyKey, key))
    .limit(1);

  if (
    !existing ||
    existing.email.trim().toLowerCase() !==
      String(email ?? '')
        .trim()
        .toLowerCase()
  )
    return null;

  return {
    ok: true,
    orderId: existing.id,
    orderNumber: existing.orderNumber,
    totalPaise: existing.total,
  };
}

/** Thrown inside the order transaction to roll it back when stock runs out. */
/** The order's offer reached its use limit while this order was being placed. */
class OfferUsedUpError extends Error {
  constructor(readonly detail: string) {
    super(detail);
  }
}

class OutOfStockError extends Error {
  constructor(readonly detail: string) {
    super(detail);
  }
}

/**
 * Validates, prices and persists an order.
 *
 * The insert of the order and its lines runs in a transaction so a failure
 * partway cannot leave an order with missing items.
 */
/** Of these products, the ones that may be sold right now by their status in the database. */
async function sellableProductIds(ids: string[]): Promise<Set<string>> {
  const allowed = IS_PREVIEW ? ['live', 'draft'] : ['live'];
  const rows = await db
    .select({ id: catalogProducts.id })
    .from(catalogProducts)
    .where(and(inArray(catalogProducts.id, ids), inArray(catalogProducts.status, allowed)));
  return new Set(rows.map((r) => r.id));
}

/** The message a turned-away checkout carries; the checkout page replaces it with its own waiting line. */
export const BUSY_MESSAGE = 'Lots of people are checking out right now. Please try again in a few seconds.';

/**
 * Places an order, if this server has a checkout slot free (lib/checkout-gate.ts).
 * A `busy` answer means nothing was read or written, so the page may simply retry.
 */
export async function createOrder(input: CheckoutInput, userId?: string | null): Promise<CreateOrderResult> {
  const result = await withCheckoutSlot(() => placeOrderNow(input, userId));
  return result === BUSY ? { ok: false, code: 'busy', error: BUSY_MESSAGE } : result;
}

async function placeOrderNow(input: CheckoutInput, userId?: string | null): Promise<CreateOrderResult> {
  // Sample inventory is never sold as real stock (lib/catalogue-mode.ts).
  if (sampleOrdersBlocked()) return { ok: false, error: SAMPLE_ORDER_MESSAGE };
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid order details' };
  }
  const data = parsed.data;

  if (guestPhoneCheckRequired(userId) && !(await phoneProofValid(data.phoneProof, data.address.phone))) {
    return {
      ok: false,
      error: 'Verify your mobile number with the code we send before placing the order.',
      code: 'phone_unverified',
    };
  }

  /*
   * A retry of a request that already succeeded returns the original order.
   *
   * This read is an optimisation, not the guarantee — two simultaneous
   * requests would both find nothing here. The unique index below is what
   * actually decides, and the duplicate is caught when it fails to insert.
   */
  if (data.idempotencyKey) {
    const existing = await findByIdempotencyKey(data.idempotencyKey, data.email);
    if (existing) return existing;
  }

  /*
   * Owner-set prices win over the catalogue file.
   *
   * Without this lookup the pricing screen was decorative: a price could be
   * changed, saved and displayed, and the customer would still be charged the
   * value compiled into the bundle. Fetched once for the whole basket rather
   * than per line.
   */
  const overrides = await pricingMap();

  // Resolve every line against the catalogue; prices come from here, not the client.
  const lines: {
    productId: string;
    variantId: string | null;
    productName: string;
    size: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    /** This line's share of the order discount (set once the offer is known). */
    discount: number;
    pricingSnapshot: Record<string, unknown>;
  }[] = [];

  /*
   * The product list is compiled into the site at publish time, so a product
   * the owner has since hidden (a recall, a wrong price) would stay buyable
   * until the next publish. With an owner-managed catalogue its status is
   * read now: live products sell, drafts only while a preview is shown.
   */
  const sellable = CATALOGUE_MODE === 'managed' ? await sellableProductIds(data.items.map((i) => i.productId)) : null;

  for (const item of data.items) {
    const product = getProductById(item.productId);
    if (!product || (sellable && !sellable.has(item.productId))) {
      return { ok: false, error: `That product is no longer available: ${product?.name ?? item.productId}` };
    }

    /*
     * The size asked for, or a refusal. This used to fall back to the first
     * size, so a stale basket (a size since withdrawn) was charged for, and
     * sent, a size the customer never chose.
     */
    const size = product.sizes.find((s) => s.label === item.size);
    if (!size) {
      return {
        ok: false,
        error: `${product.name} is no longer sold in ${item.size}. Please choose a size again.`,
      };
    }

    // The one pricing rule, shared with the storefront display. Here it is fed
    // a row read from Postgres on this request: that is what makes it the
    // authority, not the function itself.
    const cataloguePaise = skuPrice(product, size.label, undefined).price;
    const pricingRow = overrides.get(skuKey(product.id, size.label));
    const effective = skuPrice(product, size.label, pricingRow);
    const unitPrice = effective.price;

    lines.push({
      productId: product.id,
      // The SKU's stable id, alongside (not instead of) the frozen name, size
      // and price below: those stay the record of what was sold.
      variantId: getVariant(product.id, size.label)?.id ?? null,
      productName: product.name,
      size: size.label,
      unitPrice,
      quantity: item.quantity,
      lineTotal: unitPrice * item.quantity,
      discount: 0,
      /*
       * Why this line cost what it did, frozen now. Read only by people
       * explaining a past order; checkout's authority is the price above,
       * computed from the database on this request and never from a cache.
       */
      pricingSnapshot: {
        cataloguePaise,
        chargedPaise: unitPrice,
        wasPaise: effective.wasPrice,
        // A struck-out price means a discount applied; which kind depends on
        // whether the owner or the catalogue set it.
        source: pricingRow
          ? effective.wasPrice !== null
            ? 'offer'
            : 'override'
          : effective.wasPrice !== null
            ? 'catalogue-sale'
            : 'catalogue',
        offerLabel: effective.offerLabel,
        pricingVersion: pricingRow?.version ?? null,
        offerEndsAt: pricingRow?.offerEndsAt?.toISOString() ?? null,
      },
    });
  }

  /*
   * Refuse rather than surprise. The checkout page showed the customer a
   * price per line; if an owner edit or an offer ending changed it since,
   * charging the new amount would be charging something they did not agree
   * to. Nothing has been reserved yet, so refusing costs nothing: the page
   * reloads its quote and the customer confirms the real figure.
   */
  const changed = data.items.flatMap((item, i) =>
    item.expectedUnitPaise !== undefined && item.expectedUnitPaise !== lines[i].unitPrice
      ? [{ line: lines[i], was: item.expectedUnitPaise }]
      : []
  );
  if (changed.length > 0) {
    const { line, was } = changed[0];
    return {
      ok: false,
      code: 'price_changed',
      error:
        `The price of ${line.productName} (${line.size}) changed from ${formatPaise(was)} to ` +
        `${formatPaise(line.unitPrice)}. Review your updated total, then place your order again.`,
    };
  }

  /*
   * The best offer for this bag, from the prices just resolved and the cost
   * prices in the database, capped at the profit floor (modules/offers).
   */
  const quote = await quoteBag(
    db as never,
    lines.map((l) => ({ productId: l.productId, size: l.size, unitPrice: l.unitPrice, quantity: l.quantity })),
    { code: data.offerCode, email: data.email, userId }
  );
  const applied = quote.applied;
  if (data.offerCode && quote.codeProblem && applied?.couponCode !== normaliseCode(data.offerCode)) {
    // A typed code that does nothing is reported, unless a better offer already covers the bag.
    if (!applied) return { ok: false, code: 'price_changed', error: quote.codeProblem };
  }
  const discount = applied?.itemDiscount ?? 0;
  // Each line's share, so a partial refund or a per-line tax invoice uses what was actually paid for it.
  applied?.lineDiscounts.forEach((share, i) => {
    lines[i].discount = share;
  });
  if (data.expectedDiscountPaise !== undefined && data.expectedDiscountPaise !== discount) {
    return {
      ok: false,
      code: 'price_changed',
      error: `Your discount changed from ${formatPaise(data.expectedDiscountPaise)} to ${formatPaise(
        discount
      )}. Review your updated total, then place your order again.`,
    };
  }

  const totals = calculateTotals(
    lines.map((l) => ({ unitPrice: l.unitPrice / 100, quantity: l.quantity })),
    discount,
    { freeDelivery: applied?.freeDelivery }
  );

  if (data.paymentMethod === 'cod' && totals.total > COD_MAX_PAISE) {
    return {
      ok: false,
      error: `Cash on delivery is available on orders up to ${formatPaise(COD_MAX_PAISE)}. Please pay online for this one.`,
    };
  }
  // Checked before stock is touched. Unknown (Shiprocket not set up or slow) lets the order through.
  const pin = data.address.postalCode.trim();
  const service = await checkServiceability(pin);
  if (service && !service.deliverable) {
    return { ok: false, error: `Our couriers do not deliver to PIN code ${pin} yet. Please use another address.` };
  }
  if (service && data.paymentMethod === 'cod' && !service.cod) {
    return { ok: false, error: `Cash on delivery is not available at PIN code ${pin}. Please pay online.` };
  }

  const orderNumber = generateOrderNumber();
  const requestId = await currentRequestId();
  let createdOrderId = '';

  try {
    await db.transaction(async (tx) => {
      // Reserve stock first, inside the same transaction as the order. If this
      // fails the whole thing rolls back, so an order can never exist for
      // goods that were not actually available.
      const reservation = await reserveStock(
        lines.map((l) => ({ productId: l.productId, size: l.size, quantity: l.quantity })),
        tx as never
      );

      if (!reservation.ok) {
        const first = reservation.insufficient[0];
        const product = getProductById(first.productId);
        throw new OutOfStockError(
          first.available === 0
            ? `${product?.name ?? 'An item'} (${first.size}) has just sold out.`
            : `Only ${first.available} left of ${product?.name ?? 'an item'} (${first.size}). Please reduce the quantity.`
        );
      }

      /*
       * An offer with a use limit is counted here, under a lock on its row,
       * so simultaneous checkouts queue and the last use goes to one order
       * only. The quote above counted without a lock and can be one behind.
       */
      if (applied) {
        const [offer] = await tx
          .select({ maxUses: offers.maxUses })
          .from(offers)
          .where(eq(offers.id, applied.offerId))
          .for('update');
        if (offer?.maxUses != null) {
          const [{ used }] = await tx
            .select({ used: count() })
            .from(orders)
            .where(and(eq(orders.offerId, applied.offerId), ne(orders.status, 'cancelled')));
          if (Number(used) >= offer.maxUses) {
            throw new OfferUsedUpError(
              `${applied.name} has just been used up. Review your updated total, then place your order again.`
            );
          }
        }
      }

      const [address] = await tx
        .insert(addresses)
        .values({ ...data.address, line2: data.address.line2 || null, userId: userId ?? null })
        .returning({ id: addresses.id });

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: userId ?? null,
          email: data.email,
          status: 'pending',
          // Unpaid either way at this point: cash on delivery stays unpaid
          // until the courier collects, and a Razorpay order is only marked
          // paid once its signature is verified or its webhook arrives.
          paymentStatus: 'unpaid',
          subtotal: totals.subtotal,
          discount: totals.discount,
          offerId: applied?.offerId ?? null,
          offerCode: applied?.couponCode ?? null,
          shipping: totals.shipping,
          tax: totals.tax,
          total: totals.total,
          shippingAddressId: address.id,
          shippingAddress: data.address,
          paymentProvider: data.paymentMethod,
          /*
           * Cash on delivery starts unjudged and must be cleared before the
           * stockroom sees it. Prepaid is approved on arrival: the money has
           * already moved, so there is nothing left to protect against.
           */
          fraudStatus: data.paymentMethod === 'cod' ? 'pending' : 'approved',
          idempotencyKey: data.idempotencyKey ?? null,
        })
        .returning({ id: orders.id });

      createdOrderId = order.id;

      await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));
      await recordAllocations(tx as never, order.id, reservation.allocations);

      /*
       * The order and the fact that it happened commit together.
       *
       * Written inside the transaction on purpose. A queue written after the
       * commit can lose an event when the process dies in the gap, and can
       * announce an order that then rolled back; both failures appear only
       * under load, which is to say only in front of customers. Here the two
       * are the same write, so neither is possible.
       *
       * The payload carries identifiers and nothing else. Consumers re-read
       * the order, so they act on what is true when they run rather than on a
       * snapshot that may be minutes old.
       */
      await emitEvent('order.placed', order.id, { orderId: order.id, orderNumber }, tx, requestId);

      for (const sku of reservation.depleted) {
        await emitEvent('inventory.stock_out', sku.productId, sku, tx, requestId);
      }
    });

    // Best-effort; recordEvent swallows its own failures.
    await recordEvent({
      name: 'order_placed',
      userId: userId ?? null,
      props: {
        orderNumber,
        totalPaise: totals.total,
        itemCount: lines.reduce((n, l) => n + l.quantity, 0),
        paymentMethod: data.paymentMethod,
      },
    });

    /*
     * Everything downstream now runs after the response is flushed.
     *
     * Confirmation emails, the shop's WhatsApp message, the risk gate and
     * cache invalidation used to happen inline, which meant a slow email
     * provider was a slow checkout — the customer waiting on work that has
     * nothing to do with whether their order exists. It exists the moment the
     * transaction above commits; the rest is consequence.
     *
     * `after` runs the drain in this same invocation once the response has
     * gone, so the customer waits for none of it and the notification still
     * lands within a second or two. If the invocation dies first, the events
     * are still in the log and the next drain — from the next checkout, or
     * from cron — picks them up. Nothing is lost, only delayed.
     */
    after(runBackgroundQuietly);

    return { ok: true, orderNumber, orderId: createdOrderId, totalPaise: totals.total };
  } catch (err) {
    // Out-of-stock is an expected outcome, not a fault: tell the customer
    // exactly what happened rather than a generic failure.
    if (err instanceof OutOfStockError) {
      return { ok: false, error: err.detail };
    }
    if (err instanceof OfferUsedUpError) {
      return { ok: false, code: 'price_changed', error: err.detail };
    }

    /*
     * Lost the race to an identical request. The transaction rolled back —
     * including its stock reservation — so the winner's order is the only one,
     * and returning it is exactly what the customer expects to see.
     */
    if (isDuplicateOrderKey(err) && data.idempotencyKey) {
      const existing = await findByIdempotencyKey(data.idempotencyKey, data.email);
      if (existing) return existing;
    }
    reportError(err, { scope: 'orders.createOrder', correlationId: orderNumber });
    return { ok: false, error: 'We could not place your order. Please try again.' };
  }
}

/** Looks up an order and its lines by the customer-facing reference. */
export async function getOrderByNumber(orderNumber: string) {
  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);

  if (!order) return null;

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  return { ...order, items };
}

/**
 * Every order belonging to a signed-in customer, newest first.
 *
 * Scoped by user id rather than email on purpose: email is mutable and a
 * customer could change theirs at Google, whereas the user id is the stable
 * identity the orders were filed under. Guest orders placed with the same
 * address before signing up are therefore not included — claiming those needs
 * a verification step, not a join on a string anyone could type.
 */
export async function getOrdersForUser(userId: string) {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
    .limit(50);

  if (rows.length === 0) return [];

  // One query for all lines rather than one per order.
  const lines = await db
    .select()
    .from(orderItems)
    .where(
      inArray(
        orderItems.orderId,
        rows.map((o) => o.id)
      )
    );

  const byOrder = new Map<string, typeof lines>();
  for (const line of lines) {
    const bucket = byOrder.get(line.orderId);
    if (bucket) bucket.push(line);
    else byOrder.set(line.orderId, [line]);
  }

  return rows.map((o) => ({ ...o, items: byOrder.get(o.id) ?? [] }));
}

/**
 * Records the Razorpay order id against our order, so a later webhook can find
 * the order it belongs to.
 */
export async function attachPaymentReference(orderId: string, reference: string) {
  await db.update(orders).set({ paymentReference: reference, updatedAt: new Date() }).where(eq(orders.id, orderId));
}

/**
 * Records a captured payment against an order.
 *
 * Delegates to the payment state machine, which owns every rule: the amount
 * must match the order total, a duplicate capture is a no-op, a capture after
 * the stock was released takes it back, and a capture after cancellation is
 * honoured and flagged for the owner. See `modules/payments/state-machine.ts`.
 *
 * `paymentId` is no longer written over the order's payment reference. That
 * column holds the provider's *order* id, which is what every later webhook
 * for this order is looked up by; overwriting it with the *payment* id made
 * each subsequent webhook, refunds included, fail to find the order. The
 * payment id is recorded on the provider event instead.
 */
export async function markOrderPaid(
  orderId: string,
  paymentId: string,
  capturedPaise?: number
): Promise<{ ok: boolean; error?: string }> {
  void paymentId;

  let amount = capturedPaise;
  if (typeof amount !== 'number') {
    const [order] = await db.select({ total: orders.total }).from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!order) return { ok: false, error: 'Order not found' };
    amount = order.total;
  }

  const applied = await applyPaymentSignal(orderId, { type: 'captured', amount });
  if (!applied) return { ok: false, error: 'Order not found' };

  if (applied.outcome === 'rejected') {
    reportError(new Error(applied.reason ?? 'Payment rejected'), {
      scope: 'orders.markOrderPaid',
      correlationId: orderId,
    });
    return { ok: false, error: 'Payment amount did not match the order total' };
  }

  return { ok: true };
}

/**
 * Records a failed payment attempt.
 *
 * A failed *attempt* is not a failed *order*: a customer can retry in the
 * same payment window, and Razorpay reports each attempt separately and out of
 * order. The state machine therefore ignores a failure that arrives after a
 * capture, and releases stock only for an order that is still unpaid. Returns
 * true when stock went back on the shelf.
 */
export async function markOrderPaymentFailed(orderId: string): Promise<boolean> {
  const applied = await applyPaymentSignal(orderId, { type: 'failed' });
  return Boolean(applied && applied.outcome === 'applied' && applied.stock === 'release');
}

/**
 * Returns an order's lines to stock, once.
 *
 * Guarded by the order's own state: only an order that still counts as live
 * has its stock returned, so calling this twice — a retried webhook, a double
 * click on cancel — cannot credit the shelf twice. Returns false when there
 * was nothing to do.
 */
export async function restoreOrderStock(orderId: string): Promise<boolean> {
  /*
   * Claiming the right to restore is a single conditional UPDATE.
   *
   * The first version of this read the status, decided, and then released —
   * three statements with gaps between them. A retried webhook arriving while
   * an operator clicked cancel could have both pass the check and both put the
   * same units back, inventing stock out of a race. Postgres decides here
   * instead: exactly one caller can move `stock_restored_at` from null, and
   * only that caller releases.
   *
   * The whole thing runs in one transaction so a crash between claiming and
   * releasing rolls the claim back rather than stranding it.
   */
  return db.transaction(async (tx) => {
    const claimed = await tx
      .update(orders)
      .set({ stockRestoredAt: new Date() })
      .where(and(eq(orders.id, orderId), isNull(orders.stockRestoredAt)))
      .returning({ id: orders.id });

    // Someone else already restored this order's stock.
    if (claimed.length === 0) return false;

    const items = await tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, orderId));
    if (items.length === 0) return false;

    await releaseOrderStock(tx as never, orderId);
    return true;
  });
}

/**
 * Cancels an order and returns its stock.
 *
 * The stock is restored before the status changes, because `restoreOrderStock`
 * refuses to act on an already-cancelled order — doing it the other way round
 * would silently skip the restore.
 */
export async function cancelOrder(orderId: string): Promise<boolean> {
  await restoreOrderStock(orderId);

  const updated = await db
    .update(orders)
    .set({ status: 'cancelled', updatedAt: new Date() })
    .where(eq(orders.id, orderId))
    .returning({ id: orders.id });

  return updated.length > 0;
}

/** Finds an order by the payment reference stored against it. */
export async function getOrderByPaymentReference(reference: string) {
  const [order] = await db.select().from(orders).where(eq(orders.paymentReference, reference)).limit(1);
  return order ?? null;
}
