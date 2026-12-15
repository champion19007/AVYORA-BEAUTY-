import { describe, expect, it, vi } from 'vitest';

/** The waiting room's server half: a bounded number of checkouts at once, the rest turned away untouched. */
describe('checkout gate', () => {
  it('turns away the checkout past the limit without running it, and frees slots as checkouts finish', async () => {
    vi.resetModules();
    vi.stubEnv('CHECKOUT_CONCURRENCY', '2');
    const { BUSY, checkoutFull, withCheckoutSlot } = await import('../checkout-gate');

    const release: (() => void)[] = [];
    const held = () => withCheckoutSlot(() => new Promise<string>((done) => release.push(() => done('placed'))));
    const first = held();
    const second = held();
    expect(checkoutFull()).toBe(true);

    const ran = vi.fn(async () => 'placed');
    expect(await withCheckoutSlot(ran)).toBe(BUSY);
    expect(ran).not.toHaveBeenCalled();

    release.forEach((r) => r());
    expect(await Promise.all([first, second])).toEqual(['placed', 'placed']);
    expect(checkoutFull()).toBe(false);
    expect(await withCheckoutSlot(ran)).toBe('placed');
    vi.unstubAllEnvs();
  });

  it('frees the slot when a checkout throws', async () => {
    vi.resetModules();
    vi.stubEnv('CHECKOUT_CONCURRENCY', '1');
    const { checkoutFull, withCheckoutSlot } = await import('../checkout-gate');
    await expect(withCheckoutSlot(async () => Promise.reject(new Error('database down')))).rejects.toThrow();
    expect(checkoutFull()).toBe(false);
    vi.unstubAllEnvs();
  });
});
