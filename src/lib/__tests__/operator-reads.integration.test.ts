import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { inventory, orderItemLots, orderItems, orders, returnRequests, stockLots, users } from '@/db/schema';
import { createMigratedDb } from '@/test/migrated-db';

/**
 * What the owner's console and the stockroom read. The figures are worked out
 * in SQL; each is checked here against the plain rule applied to every row.
 */
const { client, db } = await createMigratedDb();
vi.mock('@/db', () => ({ db, isDatabaseConfigured: () => true }));
vi.mock('next/server', () => ({ after: () => {} }));

const { getDashboardStats, getOrderDetail, listInventory, listOrders, listOrdersToShip, untrackedSkus } =
  await import('../admin-data');
const { listDispatchQueue, listManagerStock } = await import('../manager-data');
const { needsShipping } = await import('../order-progress');
const { listReturnCases } = await import('@/modules/returns/returns');

const STATUSES = orders.status.enumValues;
const PAYMENTS = ['unpaid', 'paid'] as const;
const PROVIDERS = ['cod', 'cashfree', null];
const allOrders = () => db.select().from(orders);

beforeAll(async () => {
  expect(await getDashboardStats()).toMatchObject({ ordersTotal: 0, revenuePaid: 0, awaitingPayment: 0 });

  // Every mix of status, payment and provider, one an hour, newest last.
  const mixes = STATUSES.flatMap((status) =>
    PAYMENTS.flatMap((paymentStatus) =>
      PROVIDERS.map((paymentProvider) => ({ status, paymentStatus, paymentProvider }))
    )
  );
  await db.insert(orders).values(
    mixes.map((mix, i) => ({
      ...mix,
      id: `o-${i}`,
      orderNumber: `AVY-${i}`,
      email: 'asha@example.com',
      subtotal: 1000 + i,
      total: 1000 + i,
      createdAt: new Date(Date.now() - (mixes.length - i) * 3_600_000),
      shippingAddress: i === 0 ? null : { fullName: 'Asha Rao', city: 'Bengaluru', state: 'Karnataka', phone: '98' },
    }))
  );
  const line = { productId: 'face-wash', productName: 'Face Wash', size: '150ml', unitPrice: 500 };
  // The first order has no lines; the others have two.
  await db.insert(orderItems).values(
    mixes.slice(1).flatMap((_, i) => [
      { ...line, orderId: `o-${i + 1}`, quantity: 2, lineTotal: 1000 },
      { ...line, orderId: `o-${i + 1}`, quantity: 3, lineTotal: 1500 },
    ])
  );
  await db.delete(inventory);
  await db.insert(inventory).values([
    { productId: 'face-wash', size: '150ml', quantity: 9, lowStockThreshold: 5 },
    { productId: 'a', size: 's', quantity: 5, lowStockThreshold: 5 },
    { productId: 'b', size: 's', quantity: 1, lowStockThreshold: 5, allowBackorder: true },
    { productId: 'c', size: 's', quantity: 0 },
    { productId: 'd', size: 's', quantity: 0, allowBackorder: true },
  ]);
  await db.insert(users).values({ email: 'asha@example.com' });
});
afterAll(async () => {
  await client?.close();
});

describe('the owner console', () => {
  it('counts orders, money and stock as the rules say', async () => {
    const all = await allOrders();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const paid = all.filter((o) => o.paymentStatus === 'paid');
    expect(await getDashboardStats()).toEqual({
      ordersToday: all.filter((o) => o.createdAt >= startOfToday).length,
      ordersTotal: all.length,
      revenuePaid: paid.reduce((n, o) => n + o.total, 0),
      awaitingPayment: all.filter((o) => o.paymentStatus === 'unpaid').length,
      awaitingFulfilment: paid.filter((o) => o.status === 'paid').length,
      customers: 1,
      lowStock: 2,
      outOfStock: 1,
    });
  });

  it('lists orders newest first with their units and destination, a page at a time', async () => {
    const all = (await allOrders()).sort((a, b) => +b.createdAt - +a.createdAt);
    const page = await listOrders(3, 1);
    expect(page.map((o) => o.id)).toEqual(all.slice(1, 4).map((o) => o.id));
    expect(page[0]).toEqual({
      id: all[1].id,
      orderNumber: all[1].orderNumber,
      email: all[1].email,
      status: all[1].status,
      paymentStatus: all[1].paymentStatus,
      paymentProvider: all[1].paymentProvider,
      total: all[1].total,
      itemCount: 5,
      createdAt: all[1].createdAt,
      shippingCity: 'Bengaluru',
      shippingState: 'Karnataka',
    });
    expect((await listOrders(all.length)).at(-1)).toMatchObject({
      id: 'o-0',
      itemCount: 0,
      shippingCity: null,
      shippingState: null,
    });
  });

  it('lists what needs shipping by the same rule as needsShipping, oldest first', async () => {
    const expected = (await allOrders()).filter(needsShipping).sort((a, b) => +a.createdAt - +b.createdAt);
    expect(expected.length).toBeGreaterThan(0);
    expect((await listOrdersToShip()).map((o) => o.id)).toEqual(expected.map((o) => o.id));
  });

  it('reads one order with only its own lines', async () => {
    const detail = await getOrderDetail('AVY-1');
    expect(detail).toMatchObject({ id: 'o-1', orderNumber: 'AVY-1' });
    expect(detail?.items.map((i) => [i.orderId, i.quantity])).toEqual([
      ['o-1', 2],
      ['o-1', 3],
    ]);
    expect((await getOrderDetail('AVY-0'))?.items).toEqual([]);
    expect(await getOrderDetail('AVY-NONE')).toBeNull();
  });

  it('names the sizes with no stock row, and not the ones that have one', async () => {
    const missing = untrackedSkus(await listInventory()).map((s) => `${s.productId}::${s.size}`);
    const uncounted = (await listManagerStock()).filter((r) => !r.tracked).map((r) => `${r.productId}::${r.size}`);
    expect(missing).not.toContain('face-wash::150ml');
    expect([...missing].sort()).toEqual(uncounted.sort());
  });

  it('shows a return with its order, customer and suggested refund', async () => {
    const [item] = (await getOrderDetail('AVY-1'))!.items;
    await db
      .insert(returnRequests)
      .values({ orderId: 'o-1', kind: 'unopened', items: [{ orderItemId: item.id, quantity: 1 }] });
    const [found] = await listReturnCases();
    expect(found).toMatchObject({
      order: { orderNumber: 'AVY-1', total: 1001 },
      customerName: 'Asha Rao',
      lines: [{ name: 'Face Wash', size: '150ml', quantity: 1 }],
      suggested: 500,
    });
  });
});

describe('the dispatch queue', () => {
  it('holds unfinished orders, oldest first, each line with the batches to pick from', async () => {
    const [lotA, lotB] = await db
      .insert(stockLots)
      .values(['A', 'B'].map((batchCode) => ({ productId: 'face-wash', size: '150ml', batchCode, quantity: 5 })))
      .returning();
    const [first, second] = (await getOrderDetail('AVY-1'))!.items;
    await db.insert(orderItemLots).values([
      { orderItemId: first.id, lotId: lotA.id, quantity: 2 },
      { orderItemId: second.id, lotId: lotA.id, quantity: 1 },
      { orderItemId: second.id, lotId: lotB.id, quantity: 2 },
    ]);

    const queue = await listDispatchQueue();
    const waiting = (await allOrders())
      .filter((o) => !['delivered', 'cancelled', 'refunded', 'returned'].includes(o.status))
      .sort((a, b) => +a.createdAt - +b.createdAt);
    expect(queue.map((o) => o.id)).toEqual(waiting.map((o) => o.id));

    const order = queue.find((o) => o.id === 'o-1')!;
    expect(order).toMatchObject({ customerName: 'Asha Rao', city: 'Bengaluru', phone: '98', courier: null });
    expect(order.items.map((i) => i.batches.map((b) => [b.code, b.quantity]))).toEqual([
      [['A', 2]],
      [
        ['A', 1],
        ['B', 2],
      ],
    ]);
    expect(queue.find((o) => o.id === 'o-2')!.items.every((i) => i.batches.length === 0)).toBe(true);
  });
});
