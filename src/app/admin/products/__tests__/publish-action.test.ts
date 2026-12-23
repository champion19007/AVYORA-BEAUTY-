import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ role: 'owner' as string }));
const store = vi.hoisted(() => ({ recordPublish: vi.fn(), previewCatalogue: vi.fn(), liveCatalogue: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/db', () => ({ db: {}, isDatabaseConfigured: () => true }));
vi.mock('@/lib/staff-auth', () => ({ getStaffSession: async () => ({ role: session.role, username: 'boss' }) }));
vi.mock('@/lib/storefront-cache', () => ({ revalidateProduct: vi.fn() }));
vi.mock('@/modules/cms/media', () => ({ uploadMedia: vi.fn() }));
vi.mock('@/modules/offers/settings', () => ({ getProfitSettings: vi.fn() }));
vi.mock('@/modules/catalog/product-store', () => store);

import { publishCatalogueAction } from '../actions';

const products = [{ id: 'avyora-rich-cream' }];
const preview = () => {
  const form = new FormData();
  form.set('mode', 'preview');
  return publishCatalogueAction({}, form);
};

describe('publishing on a host', () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
  beforeEach(() => {
    session.role = 'owner';
    store.recordPublish.mockReset();
    store.previewCatalogue.mockResolvedValue(products);
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('RENDER', 'true');
    vi.stubEnv('DEPLOY_HOOK_URL', undefined);
    vi.stubEnv('VERCEL_DEPLOY_HOOK_URL', undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('without a deploy hook, saves what was published and says the shop still needs a deploy', async () => {
    const result = await preview();
    expect(store.recordPublish).toHaveBeenCalledWith({}, 'boss', products, true);
    expect(result.error).toBeUndefined();
    expect(result.message).toContain('next deploy');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('with one, saves and starts the deploy', async () => {
    vi.stubEnv('DEPLOY_HOOK_URL', 'https://host.test/hook');
    expect((await preview()).message).toContain('about 3 minutes');
    expect(store.recordPublish).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith('https://host.test/hook', { method: 'POST' });
  });

  it('is refused to anyone but the owner', async () => {
    session.role = 'manager';
    expect((await preview()).error).toBe('Only the owner can publish.');
    expect(store.recordPublish).not.toHaveBeenCalled();
  });
});
