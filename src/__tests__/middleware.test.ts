import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch as doesMatch } from 'next/experimental/testing/server';
import { createSessionToken, SESSION_COOKIE } from '@/lib/auth';
import { config, middleware } from '@/middleware';

const SECRET = 'x'.repeat(40);
const visit = async (path: string, subject?: string) => {
  const headers = new Headers({ 'user-agent': 'Mozilla/5.0 Chrome/130' });
  if (subject) headers.set('cookie', `${SESSION_COOKIE}=${await createSessionToken(subject, SECRET)}`);
  const res = await middleware(new NextRequest(`http://localhost${path}`, { headers }));
  return { sentToSignIn: res.headers.get('location')?.includes('/admin-login') ?? false, res };
};

describe('staff consoles', () => {
  beforeEach(() => {
    vi.stubEnv('SESSION_SECRET', SECRET);
    vi.stubEnv('ADMIN_USERNAME', 'olive');
    vi.stubEnv('ADMIN_PASSWORD_HASH', 'hash');
    vi.stubEnv('MANAGER_USERNAME', 'max');
    vi.stubEnv('MANAGER_PASSWORD_HASH', 'hash');
  });
  afterEach(() => vi.unstubAllEnvs());

  // Skipping the middleware skipped the sign-in check, and page data came back with the layout's redirect.
  it.each(['/admin', '/admin/orders', '/admin/orders/AVY-1', '/manager', '/manager/stock'])(
    'cannot be skipped by a request to %s that calls itself a prefetch',
    (path) => {
      for (const headers of [{}, { purpose: 'prefetch' }, { 'next-router-prefetch': '1' }])
        expect(doesMatch({ config, url: path, headers })).toBe(true);
    }
  );

  it('are closed to visitors and to staff who have left', async () => {
    for (const path of ['/admin', '/admin/orders', '/manager', '/manager/stock']) {
      expect((await visit(path)).sentToSignIn).toBe(true);
      expect((await visit(path, 'owner:someone-who-left')).sentToSignIn).toBe(true);
    }
  });

  it('keep the manager out of the owner console without signing them out', async () => {
    const refused = await visit('/admin/orders', 'manager:max');
    expect(refused.sentToSignIn).toBe(true);
    expect(refused.res.headers.get('set-cookie')).toBeNull();
    // The role held now counts, not the one written in the cookie.
    expect((await visit('/admin', 'owner:max')).sentToSignIn).toBe(true);
    expect((await visit('/manager', 'manager:max')).sentToSignIn).toBe(false);
  });

  it('are open to the owner', async () => {
    for (const path of ['/admin/orders', '/manager'])
      expect((await visit(path, 'owner:olive')).sentToSignIn).toBe(false);
  });
});
