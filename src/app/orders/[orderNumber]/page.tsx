import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { auth } from '@/auth';
import { isDatabaseConfigured } from '@/db';
import { getOrderByNumber } from '@/lib/orders';
import { verifyOrderAccessToken } from '@/lib/order-access';
import { formatPaise } from '@/lib/money';
import { OrderTracker } from '@/components/order-tracker';
import { trackingUrl } from '@/modules/shipping/shiprocket';
import { OrderReturns } from './order-returns';
import { confirmCodAction } from './actions';

export const metadata: Metadata = {
  title: 'Order confirmed',
  robots: { index: false, follow: false },
};

/** Per-customer and access-controlled, so never cached. */
export const dynamic = 'force-dynamic';

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ t?: string; done?: string; error?: string }>;
}) {
  const { orderNumber } = await params;
  const { t, done, error } = await searchParams;

  if (!isDatabaseConfigured()) notFound();

  const order = await getOrderByNumber(orderNumber);

  // The order number alone is not authorisation: this page carries the
  // customer's name, address and phone number. A missing order gets the same
  // "private" page, so the URL cannot be used to test which order numbers exist.
  const session = await auth().catch(() => null);
  const ownsOrder = Boolean(order && session?.user?.id && order.userId === session.user.id);
  const hasToken = await verifyOrderAccessToken(orderNumber, t);

  if (!order || (!ownsOrder && !hasToken)) {
    return (
      <div className="container mx-auto max-w-lg px-4 py-16 text-center sm:py-24">
        <Lock className="mx-auto h-10 w-10 text-muted-foreground" />
        <h1 className="mt-6 font-headline text-2xl font-bold tracking-tight">This order is private</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Open it from the link in your confirmation email, or sign in with the account used to place it.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/login" className="w-full sm:w-auto">
            <Button className="h-11 w-full rounded-full px-8 text-sm font-medium sm:w-auto">Sign in</Button>
          </Link>
          <Link href="/track-order" className="w-full sm:w-auto">
            <Button variant="outline" className="h-11 w-full rounded-full px-8 text-sm font-medium sm:w-auto">
              Track an order
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const address = order.shippingAddress as Record<string, string> | null;

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <div className="text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
        <h1 className="mt-5 font-headline text-3xl font-bold tracking-tight md:text-4xl">
          {order.status === 'cancelled' ? 'Order cancelled' : 'Thank you'}
        </h1>
        <p className="mt-3 text-muted-foreground">
          Your order <span className="font-medium text-foreground">{order.orderNumber}</span>{' '}
          {order.status === 'cancelled' ? 'is cancelled.' : `is confirmed. We have sent the details to ${order.email}.`}
        </p>
      </div>

      {/* Where the parcel is, in words a customer uses. */}
      <div className="mt-8 sm:mt-10">
        <OrderTracker status={order.status} />
        {order.awb && (
          <p className="mt-4 text-sm text-muted-foreground">
            With {((order.shipment ?? {}) as { courierName?: string }).courierName ?? 'the courier'}, tracking number{' '}
            <a
              href={trackingUrl(order.awb)}
              target="_blank"
              rel="noreferrer"
              className="break-all font-mono text-foreground underline underline-offset-2"
            >
              {order.awb}
            </a>
            .
          </p>
        )}
      </div>

      <div className="mt-6 rounded-[20px] border border-border bg-card p-5 sm:p-6">
        <h2 className="font-headline text-xl font-bold tracking-tight">Order summary</h2>
        <ul className="mt-5 divide-y divide-border">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 py-3 text-sm">
              <span className="min-w-0">
                {item.productName}
                <span className="text-muted-foreground">
                  {' '}
                  · {item.size} × {item.quantity}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{formatPaise(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-5 space-y-2 border-t border-border pt-5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums">{formatPaise(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Delivery</dt>
            <dd className="tabular-nums">{order.shipping === 0 ? 'Free' : formatPaise(order.shipping)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatPaise(order.total)}</dd>
          </div>
          <p className="pt-1 text-xs text-muted-foreground">
            Includes {formatPaise(order.tax)} GST ·{' '}
            {order.paymentProvider === 'cod' ? 'Cash on delivery' : 'Paid online'}
          </p>
        </dl>
      </div>

      {address && (
        <div className="mt-6 rounded-[20px] border border-border bg-card p-5 sm:p-6">
          <h2 className="font-headline text-xl font-bold tracking-tight">Delivering to</h2>
          <address className="mt-3 text-sm not-italic leading-relaxed text-muted-foreground">
            {address.fullName}
            <br />
            {address.line1}
            {address.line2 ? <>, {address.line2}</> : null}
            <br />
            {address.city}, {address.state} {address.postalCode}
            <br />
            {address.phone}
          </address>
        </div>
      )}

      {order.paymentProvider === 'cod' && order.status === 'pending' && !order.codConfirmedAt && (
        <form
          action={confirmCodAction}
          className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-primary/40 bg-accent/60 p-5 sm:p-6"
        >
          <input type="hidden" name="orderNumber" value={order.orderNumber} />
          {t && <input type="hidden" name="t" value={t} />}
          <p className="text-sm">
            <span className="block font-medium">Please confirm your cash on delivery order</span>
            <span className="text-muted-foreground">
              We pack it as soon as you confirm. Keep {formatPaise(order.total)} ready at delivery.
            </span>
          </p>
          <Button type="submit" className="h-11 w-full rounded-full px-8 text-sm font-medium sm:w-auto">
            Confirm order
          </Button>
        </form>
      )}

      <OrderReturns order={order} token={t} done={done === '1'} error={error?.slice(0, 300)} />

      <div className="mt-8 flex flex-col justify-center gap-3 sm:mt-10 sm:flex-row sm:flex-wrap">
        {/* Carries the access token through, so a guest keeps their access. */}
        <Link
          href={t ? `/orders/${orderNumber}/invoice?t=${encodeURIComponent(t)}` : `/orders/${orderNumber}/invoice`}
          className="w-full sm:w-auto"
        >
          <Button variant="outline" className="h-11 w-full rounded-full px-8 text-sm font-medium sm:w-auto">
            Tax invoice
          </Button>
        </Link>
        <Link href="/collections" className="w-full sm:w-auto">
          <Button variant="outline" className="h-11 w-full rounded-full px-8 text-sm font-medium sm:w-auto">
            Continue shopping
          </Button>
        </Link>
      </div>
    </div>
  );
}
