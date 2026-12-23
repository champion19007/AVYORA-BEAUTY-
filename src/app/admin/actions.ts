'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { eq, and } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db';
import { orders, inventory, restockRequests } from '@/db/schema';
import { isAdmin } from '@/lib/admin-guard';
import { getStaffSession } from '@/lib/staff-auth';
import { setPrice } from '@/modules/catalog/pricing-commands';
import { recordAudit } from '@/modules/audit/audit';
import { cancelOrder, restoreOrderStock } from '@/lib/orders';
import { SESSION_COOKIE } from '@/lib/auth';
import { recordEvent } from '@/lib/activity';
import { revalidateProduct } from '@/lib/storefront-cache';
import { recordDelivered } from '@/modules/shipping/shipments';
import { packingHold } from '@/modules/shipping/cod-policy';

/**
 * Operations actions: fulfilment status and stock levels.
 *
 * Every one re-checks `isAdmin()` rather than trusting that middleware kept
 * strangers off the page. A server action is a POST to a route, and treating
 * "the page rendered" as proof of authorisation is how a matcher change turns
 * into an open endpoint for editing stock and order status.
 */

/** The states an operator may set, and what may follow what. */
const FULFILMENT_FLOW = {
  paid: ['fulfilled', 'cancelled'],
  fulfilled: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  pending: ['cancelled'],
  cancelled: [],
  refunded: [],
} as const satisfies Record<string, readonly string[]>;

export type OrderStatus = keyof typeof FULFILMENT_FLOW;

type TransitionInput = {
  status: string;
  paymentProvider?: string | null;
  paymentStatus?: string;
  fraudStatus?: string;
  attentionReason?: string | null;
  codConfirmedAt?: Date | null;
};

/**
 * Which transitions an order may take. A cash-on-delivery order stays
 * `pending` (nothing is paid until the courier collects), so it may go to
 * packing from there. Packing itself is offered only when `packingHold` has
 * nothing against it: the same rule the stockroom and courier booking use.
 */
function nextStatuses(order: TransitionInput): readonly string[] {
  const base: readonly string[] =
    order.status === 'pending' && order.paymentProvider === 'cod'
      ? ['fulfilled', 'cancelled']
      : (FULFILMENT_FLOW[order.status as OrderStatus] ?? []);
  const hold = packingHold({
    paymentProvider: order.paymentProvider ?? null,
    paymentStatus: order.paymentStatus ?? (order.status === 'paid' ? 'paid' : 'unpaid'),
    fraudStatus: order.fraudStatus ?? 'approved',
    attentionReason: order.attentionReason ?? null,
    codConfirmedAt: order.codConfirmedAt ?? null,
  });
  return hold ? base.filter((s) => s !== 'fulfilled') : base;
}

/** Which transitions the UI should offer for an order in this state. */
export async function allowedNextStatuses(order: TransitionInput): Promise<readonly string[]> {
  return nextStatuses(order);
}

export type AdminActionResult = { ok: true } | { ok: false; error: string };

/**
 * Advances an order's fulfilment status.
 *
 * Transitions are checked against the flow above rather than accepting any
 * value the form posts. Without that, a stale tab could mark a cancelled order
 * shipped, and "delivered" could be set on something never paid for.
 *
 * Payment status is deliberately NOT settable here. It is owned by the
 * Razorpay webhook, which is the authoritative record of money; letting an
 * operator tick "paid" by hand would put the two out of step with no way to
 * tell which is right.
 */
export async function updateOrderStatus(formData: FormData): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!(await isAdmin())) return;

  const orderNumber = String(formData.get('orderNumber') ?? '');
  const next = String(formData.get('status') ?? '');
  if (!orderNumber || !next) return;

  const [order] = await db
    .select({
      id: orders.id,
      status: orders.status,
      paymentProvider: orders.paymentProvider,
      paymentStatus: orders.paymentStatus,
      fraudStatus: orders.fraudStatus,
      attentionReason: orders.attentionReason,
      codConfirmedAt: orders.codConfirmedAt,
    })
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  if (!order) return;

  const allowed = nextStatuses(order);
  if (!allowed.includes(next as never)) return;

  /*
   * Cancelling returns the goods to the shelf.
   *
   * Done before the status changes, because restoreOrderStock refuses to act
   * on an order already marked cancelled — the other order would silently skip
   * the restore and leak the stock permanently.
   */
  if (next === 'cancelled') {
    await restoreOrderStock(order.id);
  }

  /*
   * Compare-and-set on the status this page was acting on. Two operators
   * pressing different buttons on the same order — "packed" and "cancelled" —
   * would otherwise both succeed in turn, and the order would end up in
   * whichever state was written last rather than the one anybody chose.
   */
  const changed = await db
    .update(orders)
    .set({ status: next as typeof orders.$inferInsert.status, updatedAt: new Date() })
    .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
    .returning({ id: orders.id });

  if (changed.length === 0) {
    revalidatePath(`/admin/orders/${orderNumber}`);
    return;
  }
  if (next === 'delivered') await recordDelivered(order.id);

  const actor = await getStaffSession();
  await recordAudit({
    actor: actor?.username ?? 'unknown',
    actorRole: actor?.role ?? null,
    action: 'order.status',
    entityType: 'order',
    entityId: orderNumber,
    before: { status: order.status },
    after: { status: next },
  }).catch(() => {});

  // Also kept as an analytics event; the audit row is the record of who did it,
  // so the operator does not wait for this one.
  after(() =>
    recordEvent({
      name: 'admin.order_status_changed',
      props: { orderNumber, from: order.status, to: next },
    })
  );

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${orderNumber}`);
}

/** Turns backorder on or off for a SKU. */
export async function setBackorder(formData: FormData): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!(await isAdmin())) return;

  const productId = String(formData.get('productId') ?? '');
  const size = String(formData.get('size') ?? '');
  const allow = formData.get('allow') === 'true';

  if (!productId || !size) return;

  await db
    .update(inventory)
    .set({ allowBackorder: allow, updatedAt: new Date() })
    .where(and(eq(inventory.productId, productId), eq(inventory.size, size)));

  const actor = await getStaffSession();
  await recordAudit({
    actor: actor?.username ?? 'unknown',
    actorRole: actor?.role ?? null,
    action: 'inventory.backorder',
    entityType: 'sku',
    entityId: `${productId}::${size}`,
    before: { allowBackorder: !allow },
    after: { allowBackorder: allow },
  }).catch(() => {});

  revalidatePath('/admin/inventory');
  // Backorder decides whether an out-of-stock size is still sellable, so the
  // storefront badge changes with it.
  await revalidateProduct(productId);
}

/**
 * Ends the operator session.
 *
 * A server action rather than a form posting to /api/admin/logout, which
 * answers with JSON — a plain form post would leave the operator staring at
 * `{"ok":true}` instead of the sign-in page.
 */
export async function adminSignOut(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });

  redirect('/admin-login');
}

/* -------------------------------------------------------------------------- */
/* Pricing and offers                                                           */
/* -------------------------------------------------------------------------- */

export type PriceFormState = { error?: string; saved?: boolean; conflict?: boolean };

/**
 * Sets the price and any offer for one SKU.
 *
 * Amounts arrive as rupees, because that is what a person types, and are
 * converted to paise here — the only unit the rest of the system uses.
 */
export async function savePrice(_prev: PriceFormState, formData: FormData): Promise<PriceFormState> {
  if (!isDatabaseConfigured()) return { error: 'No database configured.' };

  const session = await getStaffSession();
  if (session?.role !== 'owner') return { error: 'Only the owner can change prices.' };

  const productId = String(formData.get('productId') ?? '');
  const size = String(formData.get('size') ?? '');
  if (!productId || !size) return { error: 'Missing product.' };

  const toPaise = (value: string): number | null => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const rupees = Number(trimmed);
    if (!Number.isFinite(rupees) || rupees <= 0) return null;
    // Rounded, not truncated: 12.345 should become 1235 paise, not 1234.
    return Math.round(rupees * 100);
  };

  const price = toPaise(String(formData.get('price') ?? ''));
  if (price === null) return { error: 'Enter a price greater than zero.' };

  const salePrice = toPaise(String(formData.get('salePrice') ?? ''));
  const offerLabel =
    String(formData.get('offerLabel') ?? '')
      .trim()
      .slice(0, 80) || null;

  const endsRaw = String(formData.get('offerEndsAt') ?? '').trim();
  const offerEndsAt = endsRaw ? new Date(endsRaw) : null;
  if (offerEndsAt && Number.isNaN(offerEndsAt.getTime())) {
    return { error: 'That end date is not valid.' };
  }

  const expectedVersion = Number(formData.get('version') ?? '0');

  const result = await setPrice(
    {
      productId,
      size,
      price,
      salePrice,
      offerLabel,
      offerEndsAt,
      expectedVersion: Number.isInteger(expectedVersion) ? expectedVersion : -1,
    },
    { id: session.username, role: session.role }
  );

  if (!result.ok) return { error: result.message, conflict: result.code === 'conflict' };

  revalidatePath('/admin/pricing');
  // Every product page can show this price in its recommendations. Home, the
  // listing and the wishlist are refreshed by revalidateProduct; no other cached page has live prices,
  // so the rest of the site is not thrown away and rebuilt.
  revalidatePath('/products/[slug]', 'page');
  await revalidateProduct(productId);

  return { saved: true };
}

/* -------------------------------------------------------------------------- */
/* Restock requests                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Closes a restock request.
 *
 * The owner closes it because closing means the stock was actually ordered.
 * The manager raising and closing their own request would make the record
 * worth nothing.
 */
export async function resolveRestockRequest(formData: FormData): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!(await isAdmin())) return;

  const id = String(formData.get('id') ?? '');
  const outcome = String(formData.get('outcome') ?? '');
  if (!id || (outcome !== 'ordered' && outcome !== 'declined')) return;

  await db.update(restockRequests).set({ status: outcome, resolvedAt: new Date() }).where(eq(restockRequests.id, id));

  revalidatePath('/admin/requests');
  revalidatePath('/manager/requests');
  revalidatePath('/admin');
}

/**
 * Clears or confirms a cash-on-delivery hold.
 *
 * The gate exists so a risky order stops before the stockroom sees it, but a
 * hold nobody can lift is a trap rather than a check: the parcel never ships,
 * the customer never hears anything, and the stock stays reserved. This is the
 * way out, and it is the owner's decision rather than the picker's — the
 * person holding the risk is the person who should carry it.
 *
 * `release` sends it to dispatch. `cancel` refuses it and puts the stock back,
 * reusing the same claim as every other cancellation so a second click cannot
 * credit the units twice.
 */
export async function resolveRiskHold(formData: FormData): Promise<void> {
  if (!(await isAdmin())) return;

  const orderId = String(formData.get('orderId') ?? '');
  const orderNumber = String(formData.get('orderNumber') ?? '');
  const decision = String(formData.get('decision') ?? '');

  if (!orderId || (decision !== 'release' && decision !== 'cancel')) return;

  if (decision === 'release') {
    await db.update(orders).set({ fraudStatus: 'approved', updatedAt: new Date() }).where(eq(orders.id, orderId));
  } else {
    // Order of operations matters: mark the decision first, then release the
    // stock through the claim that guarantees it happens exactly once.
    await db.update(orders).set({ fraudStatus: 'rejected', updatedAt: new Date() }).where(eq(orders.id, orderId));

    await cancelOrder(orderId);
  }

  const actor = await getStaffSession();
  await recordAudit({
    actor: actor?.username ?? 'unknown',
    actorRole: actor?.role ?? null,
    action: decision === 'release' ? 'order.risk_release' : 'order.risk_cancel',
    entityType: 'order',
    entityId: orderNumber || orderId,
    before: { fraudStatus: 'review' },
    after: { fraudStatus: decision === 'release' ? 'approved' : 'rejected' },
  }).catch(() => {});

  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${orderNumber}`);
  revalidatePath('/manager');
}

/**
 * Clears an order's attention hold once the owner has dealt with it.
 *
 * Requires a note, because the whole point of the hold is that a person made
 * a judgement call — refunded, found stock, or confirmed with the customer —
 * and the audit row should say which. Without this there was no way out: the
 * stockroom would hold the parcel forever.
 */
export async function resolveAttention(formData: FormData): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!(await isAdmin())) return;

  const orderId = String(formData.get('orderId') ?? '');
  const orderNumber = String(formData.get('orderNumber') ?? '');
  const note = String(formData.get('note') ?? '')
    .trim()
    .slice(0, 500);
  if (!orderId || !note) return;

  const [previous] = await db
    .select({ reason: orders.attentionReason })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!previous?.reason) return;

  await db.update(orders).set({ attentionReason: null, updatedAt: new Date() }).where(eq(orders.id, orderId));

  const actor = await getStaffSession();
  await recordAudit({
    actor: actor?.username ?? 'unknown',
    actorRole: actor?.role ?? null,
    action: 'order.attention_resolved',
    entityType: 'order',
    entityId: orderNumber || orderId,
    before: { attentionReason: previous.reason },
    after: { attentionReason: null },
    reason: note,
  }).catch(() => {});

  revalidatePath(`/admin/orders/${orderNumber}`);
  revalidatePath('/manager');
}

/**
 * Marks a customer support request answered (any staff role), with an
 * optional note on how it was answered. Audited. Only succeeds while the
 * request is open, so concurrent answers cannot both be recorded.
 */
export async function answerSupportRequest(formData: FormData): Promise<void> {
  const session = await getStaffSession();
  if (!session) return;
  const id = String(formData.get('id') ?? '');
  const note = String(formData.get('resolution') ?? '');
  const { markSupportAnswered } = await import('@/modules/support/support');
  const result = await markSupportAnswered(db, id, session.username, note);
  if (result.ok) {
    await recordAudit({
      actor: session.username,
      actorRole: session.role,
      action: 'support.answered',
      entityType: 'support_request',
      entityId: id,
      after: { status: 'answered' },
    });
  }
  revalidatePath('/admin/requests');
}

/** Publishes or rejects (deletes) a review awaiting moderation. Audited; the product page updates within its revalidate window. */
export async function moderateReviewAction(formData: FormData): Promise<void> {
  const session = await getStaffSession();
  if (!session) return;
  const id = String(formData.get('id') ?? '');
  const raw = formData.get('decision');
  // Only an explicit decision acts: a missing or unknown value must never fall through to deleting a review.
  if (raw !== 'publish' && raw !== 'hide' && raw !== 'reject') return;
  const decision = raw;
  const { moderateReview } = await import('@/modules/reviews/reviews');
  if (await moderateReview(db, id, decision)) {
    await recordAudit({
      actor: session.username,
      actorRole: session.role,
      action: `review.${decision}`,
      entityType: 'review',
      entityId: id,
      after: { published: decision === 'publish' },
    });
  }
  revalidatePath('/admin/reviews');
  // The product pages show published reviews. A rejected one was never on them.
  if (decision !== 'reject') revalidatePath('/products/[slug]', 'page');
}
