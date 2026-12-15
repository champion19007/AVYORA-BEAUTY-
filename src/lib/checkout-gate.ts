/**
 * The checkout waiting room, server half.
 *
 * Each server process lets a bounded number of checkouts work against the
 * database at once. One more is turned away at the door with `busy` before it
 * has read or written anything, so retrying it is always safe; the checkout
 * page retries by itself with growing, randomised gaps (checkout-client.tsx).
 *
 * Why turn away rather than queue: an unbounded queue in front of a small
 * database turns a spike into minutes of spinning pages, then timeouts that
 * leave buyers unsure whether they paid. A bounded number of checkouts in
 * flight keeps each one fast, and the browser does the waiting.
 *
 * ponytail: per process, so the shop-wide limit is this times the number of
 * server copies. A shared limit (Redis) only matters once there are many copies.
 */
const LIMIT = Math.max(1, Number(process.env.CHECKOUT_CONCURRENCY) || 10);
let active = 0;

export const BUSY = 'busy' as const;

/**
 * Whether this process is full right now. Asked before a checkout attempt is
 * counted against the buyer's rate limit, so the waiting room's automatic
 * retries never use up their attempts. A hint only: `withCheckoutSlot` decides.
 */
export const checkoutFull = () => active >= LIMIT;

/** Runs `fn` if a checkout slot is free, else answers `busy` without running it. */
export async function withCheckoutSlot<T>(fn: () => Promise<T>): Promise<T | typeof BUSY> {
  if (active >= LIMIT) return BUSY;
  active += 1;
  try {
    return await fn();
  } finally {
    active -= 1;
  }
}
