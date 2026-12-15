import { describe, expect, it } from 'vitest';
import { isDeployed, publicOrigin } from '../hosting';

/** Behind Render's proxy the app sees an internal http address; links sent out must use the public one. */
describe('publicOrigin', () => {
  const behindProxy = new Request('http://localhost:10000/api/payments/cashfree/create', {
    headers: { host: 'avyora-beauty.onrender.com' },
  });

  it('is the public https address on a deployed host', () => {
    expect(publicOrigin(behindProxy, { RENDER: 'true' })).toBe('https://avyora-beauty.onrender.com');
    expect(publicOrigin(behindProxy, { VERCEL: '1' })).toBe('https://avyora-beauty.onrender.com');
  });

  it('keeps plain http on a developer machine', () => {
    const local = new Request('http://localhost:9006/x', { headers: { host: 'localhost:9006' } });
    expect(publicOrigin(local, {})).toBe('http://localhost:9006');
  });

  it('knows Vercel and Render as deployed, anything else as local', () => {
    expect(isDeployed({ RENDER: 'true' })).toBe(true);
    expect(isDeployed({ VERCEL: '1' })).toBe(true);
    expect(isDeployed({})).toBe(false);
  });
});
