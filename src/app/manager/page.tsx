import { isDatabaseConfigured } from '@/db';
import { DISPATCH_LIMIT, listDispatchQueue } from '@/lib/manager-data';
import { orderProgress } from '@/lib/order-progress';
import { advanceDispatch, confirmCodByPhone, dispatchActionLabel, nextDispatchSteps } from './actions';
import { BookCourier } from './book-courier';
import { getShiprocketConfig, trackingUrl } from '@/modules/shipping/shiprocket';
import { SubmitButton } from '@/components/admin/submit-button';

export const dynamic = 'force-dynamic';

/**
 * The dispatch queue.
 *
 * Oldest first, because the person who has waited longest should be served
 * first, and a queue worked newest-first does exactly the opposite.
 *
 * Each card carries everything needed to pack the parcel — what is in it, who
 * it goes to, where, and a phone number for the courier — so the manager never
 * has to open a second screen mid-pack. The customer-facing step is shown
 * beside the button so it is obvious what pressing it will tell them.
 */
export default async function DispatchPage() {
  if (!isDatabaseConfigured()) {
    return (
      <p className="rounded-xl border border-border bg-card p-8 text-center text-[15px] text-muted-foreground">
        No database is configured on this deployment.
      </p>
    );
  }

  const queue = await listDispatchQueue();
  const courierConnected = getShiprocketConfig() !== null;

  /*
   * Steps and button wording are resolved here, not inside the map.
   *
   * `nextDispatchSteps` and `dispatchActionLabel` live in a 'use server' file,
   * so they are async by necessity; mapping to async components to await them
   * mid-render is not something React will do. Resolving up front also means
   * one pass over the queue rather than a promise per card.
   */
  const cards = await Promise.all(
    queue.map(async (order) => {
      const steps = await nextDispatchSteps(order.status);
      const actions = await Promise.all(
        steps.map(async (status) => ({ status, label: await dispatchActionLabel(status) }))
      );
      return { order, actions, progress: orderProgress(order.status) };
    })
  );

  return (
    <div>
      <h1 className="font-headline text-3xl font-normal tracking-tight">Dispatch</h1>
      <p className="mt-1 text-[15px] text-muted-foreground">
        {queue.length === 0
          ? 'Nothing waiting.'
          : `${queue.length} order${queue.length === 1 ? '' : 's'} to work, oldest first.`}
        {queue.length === DISPATCH_LIMIT && ` Showing the oldest ${DISPATCH_LIMIT} only.`}
      </p>

      {queue.length === 0 ? (
        <p className="mt-8 rounded-xl border border-border bg-card p-10 text-center text-[15px] text-muted-foreground">
          The queue is clear.
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {cards.map(({ order, actions, progress }) => {
            const unpaid = order.paymentStatus !== 'paid';

            /*
             * Held by the risk check, or not yet checked.
             *
             * Both mean the same thing to the stockroom: do not pack this
             * yet. Scoring runs moments after the order is placed, so
             * `pending` is a brief state — but a brief state is exactly when
             * a fast picker would otherwise send a parcel the gate was about
             * to stop.
             */
            const onHold = order.hold !== null || order.attentionReason !== null;

            return (
              <li key={order.id} className="rounded-xl border border-border bg-card p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <span className="font-mono text-[13px]">{order.orderNumber}</span>
                    <span className="ml-3 text-[13px] text-muted-foreground">
                      {order.createdAt.toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </div>

                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                    Customer sees: {progress.label}
                  </span>
                </div>

                {/*
                  Cash on delivery is unpaid and perfectly fine to send; an
                  online order that never paid is not. Saying which is which
                  here stops the manager either holding a valid parcel or
                  shipping one that was abandoned at the payment step.
                */}
                {unpaid && (order.paymentProvider === 'cod' || !onHold) && (
                  <p
                    className={
                      order.paymentProvider === 'cod'
                        ? 'mt-3 text-[13px] text-muted-foreground'
                        : 'mt-3 text-[13px] font-medium text-red-600 dark:text-red-400'
                    }
                  >
                    {order.paymentProvider === 'cod'
                      ? 'Cash on delivery — collect payment at the door.'
                      : 'Not paid. Do not send; check with the owner.'}
                  </p>
                )}

                {onHold && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <p className="text-[13px] font-medium text-red-600 dark:text-red-400">
                      On hold —{' '}
                      {order.attentionReason ? 'the owner needs to decide what happens to this order.' : order.hold}
                    </p>
                    {order.awaitingCodConfirmation && order.status === 'pending' && !order.attentionReason && (
                      <form action={confirmCodByPhone}>
                        <input type="hidden" name="orderNumber" value={order.orderNumber} />
                        <SubmitButton variant="outline" className="h-9 rounded-md px-4 text-[13px]">
                          Customer confirmed by phone
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                )}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Pack
                    </h2>
                    <ul className="mt-2 text-[15px] leading-relaxed">
                      {order.items.map((item, i) => (
                        <li key={i}>
                          <span className="font-medium tabular-nums">{item.quantity} ×</span> {item.name}
                          <span className="text-muted-foreground"> · {item.size}</span>
                          {item.batches.length > 0 && (
                            <span className="block text-[13px] text-muted-foreground">
                              From batch{' '}
                              {item.batches
                                .map(
                                  (b) =>
                                    `${b.code}${item.batches.length > 1 ? ` ×${b.quantity}` : ''}${b.expiresOn ? ` (exp ${b.expiresOn})` : ''}`
                                )
                                .join(', ')}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Send to
                    </h2>
                    <p className="mt-2 text-[15px] leading-relaxed">
                      {order.customerName}
                      <span className="block text-muted-foreground">
                        {order.city}
                        {order.state ? `, ${order.state}` : ''} {order.postalCode}
                      </span>
                      {order.phone && <span className="block text-muted-foreground">{order.phone}</span>}
                    </p>
                  </div>
                </div>

                {order.courier && (
                  <div className="mt-4 rounded-lg bg-muted/50 p-4 text-[14px] leading-relaxed">
                    <p>
                      <span className="font-medium">{order.courier.name}</span> · tracking{' '}
                      <a
                        href={trackingUrl(order.courier.awb)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono underline underline-offset-2"
                      >
                        {order.courier.awb}
                      </a>
                      {order.courier.status && <span className="text-muted-foreground"> · {order.courier.status}</span>}
                    </p>
                    {order.courier.labelUrl ? (
                      <a
                        href={order.courier.labelUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block font-medium underline underline-offset-2"
                      >
                        Print the shipping label
                      </a>
                    ) : (
                      <p className="text-muted-foreground">
                        Label not ready yet: download it from the Shiprocket panel.
                      </p>
                    )}
                    <p className="mt-1 text-muted-foreground">
                      Stick the label on the parcel and hand it over at pickup. The courier updates this order by
                      itself.
                    </p>
                  </div>
                )}

                {!onHold && !order.courier && order.status === 'fulfilled' && courierConnected && (
                  <div className="mt-5 border-t border-border pt-4">
                    <BookCourier orderNumber={order.orderNumber} />
                  </div>
                )}

                {!onHold && !order.courier && actions.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                    {actions.map(({ status, label }) => (
                      <form key={status} action={advanceDispatch}>
                        <input type="hidden" name="orderNumber" value={order.orderNumber} />
                        <input type="hidden" name="status" value={status} />
                        <SubmitButton className="rounded-md px-5 py-5 text-[11px] font-semibold uppercase tracking-[0.16em]">
                          {label}
                        </SubmitButton>
                      </form>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
