import { and, count, desc, eq, getTableColumns, gte, inArray, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { catalogProducts, orders, orderItems, inventory, users } from '@/db/schema';
import { allProducts, getProductById } from '@/lib/catalogue';

/**
 * Read models for the operations dashboard.
 *
 * The admin screens previously ran off the static catalogue and a seeded
 * random-number generator, which meant the "analytics" moved when you reloaded
 * and no order was ever visible. These read the database instead.
 *
 * Every query here is aggregate or paged. An operator's order list is the one
 * screen that grows without limit, and a `select *` over it is fine on day one
 * and a timeout on day four hundred.
 */

export type OrderSummary = {
  id: string;
  orderNumber: string;
  email: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string | null;
  total: number;
  itemCount: number;
  createdAt: Date;
  shippingCity: string | null;
  shippingState: string | null;
};

const ORDER_SUMMARY = {
  id: orders.id,
  orderNumber: orders.orderNumber,
  email: orders.email,
  status: orders.status,
  paymentStatus: orders.paymentStatus,
  paymentProvider: orders.paymentProvider,
  total: orders.total,
  // Drizzle leaves the columns of a single-table select unqualified, and a bare `id` in here would
  // mean order_items.id. Both sides are therefore qualified by hand.
  itemCount: sql<number>`(select coalesce(sum(oi.quantity), 0) from ${orderItems} oi where oi.order_id = ${orders}.id)`
    .mapWith(Number)
    .as('item_count'),
  createdAt: orders.createdAt,
  shippingCity: sql<string | null>`${orders.shippingAddress}->>'city'`,
  shippingState: sql<string | null>`${orders.shippingAddress}->>'state'`,
};

/** Orders newest first, with the line count and destination for the list view. */
export async function listOrders(limit = 50, offset = 0): Promise<OrderSummary[]> {
  return db.select(ORDER_SUMMARY).from(orders).orderBy(desc(orders.createdAt)).limit(limit).offset(offset);
}

/** The most orders `listOrdersToShip` returns. */
export const TO_SHIP_LIMIT = 50;

/** Orders waiting to be packed or sent, oldest first. The SQL form of `needsShipping` (lib/order-progress). */
export async function listOrdersToShip(): Promise<OrderSummary[]> {
  return db
    .select(ORDER_SUMMARY)
    .from(orders)
    .where(
      or(
        inArray(orders.status, ['paid', 'fulfilled']),
        and(eq(orders.status, 'pending'), eq(orders.paymentProvider, 'cod'))
      )
    )
    .orderBy(orders.createdAt)
    .limit(TO_SHIP_LIMIT);
}

/** One order with its lines, for the detail view. */
export async function getOrderDetail(orderNumber: string) {
  const [[order], items] = await Promise.all([
    db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1),
    db
      .select(getTableColumns(orderItems))
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(eq(orders.orderNumber, orderNumber)),
  ]);

  if (!order) return null;
  return { ...order, items };
}

export type DashboardStats = {
  ordersToday: number;
  ordersTotal: number;
  revenuePaid: number;
  awaitingPayment: number;
  awaitingFulfilment: number;
  customers: number;
  lowStock: number;
  outOfStock: number;
};

/**
 * The numbers on the dashboard.
 *
 * Revenue counts only orders actually marked paid. Including unpaid ones would
 * flatter the figure with baskets that were abandoned at the payment step, and
 * an operator making stock decisions on that number would over-order.
 */
export async function getDashboardStats(): Promise<DashboardStats> {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  // One pass over each table, rather than one per figure.
  const [[order], [customerCount], [stock]] = await Promise.all([
    db
      .select({
        today: sql<number>`count(*) filter (where ${gte(orders.createdAt, startOfToday)})`.mapWith(Number),
        total: count(),
        // Null until something has been paid for.
        revenue: sql<number | null>`sum(${orders.total}) filter (where ${eq(orders.paymentStatus, 'paid')})`.mapWith(
          Number
        ),
        unpaid: sql<number>`count(*) filter (where ${eq(orders.paymentStatus, 'unpaid')})`.mapWith(Number),
        unfulfilled:
          sql<number>`count(*) filter (where ${and(eq(orders.paymentStatus, 'paid'), eq(orders.status, 'paid'))})`.mapWith(
            Number
          ),
      })
      .from(orders),
    db.select({ n: count() }).from(users),
    db
      .select({
        low: sql<number>`count(*) filter (where ${inventory.quantity} > 0 and ${inventory.quantity} <= ${inventory.lowStockThreshold})`.mapWith(
          Number
        ),
        out: sql<number>`count(*) filter (where ${inventory.quantity} <= 0 and not ${inventory.allowBackorder})`.mapWith(
          Number
        ),
      })
      .from(inventory),
  ]);

  return {
    ordersToday: order.today,
    ordersTotal: order.total,
    revenuePaid: order.revenue ?? 0,
    awaitingPayment: order.unpaid,
    awaitingFulfilment: order.unfulfilled,
    customers: customerCount.n,
    lowStock: stock.low,
    outOfStock: stock.out,
  };
}

export type InventoryRow = {
  id: number;
  productId: string;
  productName: string;
  size: string;
  quantity: number;
  lowStockThreshold: number;
  allowBackorder: boolean;
  /** True when the catalogue has no such product — a row that sells nothing. */
  orphaned: boolean;
};

/**
 * Stock levels, joined against the catalogue for readable names.
 *
 * Rows whose product is no longer in the catalogue are kept and flagged rather
 * than hidden. A stock row for a withdrawn SKU is a real thing an operator
 * needs to see and clear; silently filtering it would leave counts that never
 * reconcile against the shelf.
 */
export async function listInventory(): Promise<InventoryRow[]> {
  const [rows, catalogue] = await Promise.all([
    db.select().from(inventory).orderBy(inventory.productId, inventory.size),
    // Drafts and hidden products are in the database but not on the shop; their stock is still real.
    db.select({ id: catalogProducts.id, name: catalogProducts.name }).from(catalogProducts),
  ]);
  const names = new Map(catalogue.map((p) => [p.id, p.name]));

  return rows.map((row) => {
    const product = getProductById(row.productId);
    return {
      id: row.id,
      productId: row.productId,
      productName: product?.name ?? names.get(row.productId) ?? row.productId,
      size: row.size,
      quantity: row.quantity,
      lowStockThreshold: row.lowStockThreshold,
      allowBackorder: row.allowBackorder,
      orphaned: !product && !names.has(row.productId),
    };
  });
}

/**
 * Catalogue entries with no inventory row at all.
 *
 * These are not out of stock — `reserveStock` treats a missing row as
 * unlimited, so they sell forever. That is the safe default for launch and a
 * silent hole once stock control matters, so the operator is shown which SKUs
 * are still uncounted.
 *
 * Takes the rows `listInventory` already read, so one page does not read the table twice.
 */
export function untrackedSkus(
  rows: Pick<InventoryRow, 'productId' | 'size'>[]
): { productId: string; productName: string; size: string }[] {
  const tracked = new Set(rows.map((r) => `${r.productId}::${r.size}`));

  const missing: { productId: string; productName: string; size: string }[] = [];

  for (const product of allProducts()) {
    for (const size of product.sizes) {
      if (!tracked.has(`${product.id}::${size.label}`)) {
        missing.push({ productId: product.id, productName: product.name, size: size.label });
      }
    }
  }

  return missing;
}
