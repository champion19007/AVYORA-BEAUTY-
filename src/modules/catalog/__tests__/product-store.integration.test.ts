import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONCERNS } from '@/data/mock-data';
import { CONCERN_CATALOGUE_TAGS } from '@/modules/personalization/contracts';
import { createMigratedDb } from '@/test/migrated-db';
import {
  LAUNCH_DRAFTS,
  getEditableProduct,
  liveCatalogue,
  listEditableProducts,
  productInputSchema,
  saveProduct,
  setUpLaunchCatalogue,
  GENERATED_PHOTOS,
  PLACEHOLDER_IMAGE,
  PLACEHOLDER_DESCRIPTION,
  previewCatalogue,
} from '../product-store';

let ctx: Awaited<ReturnType<typeof createMigratedDb>>;
const db = () => ctx.db as never;

beforeAll(async () => {
  ctx = await createMigratedDb();
}, 60_000);
afterAll(async () => {
  await ctx?.client.close();
});

const form = (over: Record<string, unknown> = {}) =>
  productInputSchema.parse({
    name: 'Mineral Sunscreen SPF 50',
    status: 'draft',
    category: 'sun',
    tagline: '',
    description: 'A zinc oxide sunscreen.',
    howToUse: 'Last step of the morning.',
    keyIngredients: 'Zinc oxide\nNiacinamide',
    fullIngredients: 'Aqua, Zinc Oxide',
    skinTypes: ['oily'],
    concerns: 'protect',
    images: '',
    routineSlot: 'sunscreen',
    isBestSeller: false,
    isNew: true,
    sortOrder: 1,
    sizes: [{ label: '50ml', pricePaise: 59900, costPaise: 18000 }],
    ...over,
  });

describe('product store', () => {
  it('starts from the seeded sample identities, with sample text as defaults', async () => {
    const all = await listEditableProducts(db());
    const wash = all.find((p) => p.id === 'face-wash')!;
    expect(wash.status).toBe('live');
    expect(wash.description).toContain('pH 5.5');
    expect(wash.sizes[0]).toMatchObject({ label: '150ml', costPaise: null });
  });

  it('reads one product exactly as the full list has it', async () => {
    const all = await listEditableProducts(db());
    expect(await getEditableProduct(db(), 'face-wash')).toEqual(all.find((p) => p.id === 'face-wash'));
    expect(await getEditableProduct(db(), 'no-such-product')).toBeNull();
  });

  it('launch set-up hides every existing product and adds the drafts, once', async () => {
    const first = await setUpLaunchCatalogue(db(), 'owner');
    expect(first.created).toBe(LAUNCH_DRAFTS.length);
    expect(first.hidden).toBeGreaterThan(20);
    expect(await setUpLaunchCatalogue(db(), 'owner')).toEqual({ hidden: 0, created: 0 });
    expect(await liveCatalogue(db())).toEqual([]);
    // Nothing is live yet, but a preview shows exactly the range, at their placeholder prices.
    const preview = await previewCatalogue(db());
    expect(preview.map((p) => p.name)).toEqual(LAUNCH_DRAFTS.map((d) => d.name));
    expect(preview[0]).toMatchObject({
      description: PLACEHOLDER_DESCRIPTION,
      images: [PLACEHOLDER_IMAGE],
      sizes: [{ label: '150ml', price: 349 }],
      routineSlot: 'gelCleanser',
    });
    // Generated pictures stand in for a missing photo, and each one is really in the site.
    for (const id of GENERATED_PHOTOS) {
      const image = `/images/products/${id}.jpg`;
      expect(preview.find((p) => p.id === id)?.images).toEqual([image]);
      expect(existsSync(`public${image}`), image).toBe(true);
    }
  });

  it('grows an existing range without touching what the owner has done', async () => {
    // As a shop that launched with the first drafts: one missing, one with no concerns, one the owner tagged, one of their own.
    await ctx.client.exec(`
      DELETE FROM inventory WHERE product_id = 'avyora-rich-cream';
      DELETE FROM product_pricing WHERE product_id = 'avyora-rich-cream';
      DELETE FROM catalog_variants WHERE product_id = 'avyora-rich-cream';
      DELETE FROM catalog_products WHERE id = 'avyora-rich-cream';
      UPDATE catalog_products SET concerns = '[]' WHERE id = 'avyora-face-wash';
      UPDATE catalog_products SET concerns = '["texture"]' WHERE id = 'avyora-retinol';
      UPDATE catalog_products SET status = 'live' WHERE id = 'face-wash';`);
    expect(await setUpLaunchCatalogue(db(), 'owner')).toEqual({ hidden: 0, created: 1 });
    const by = new Map((await listEditableProducts(db())).map((p) => [p.id, p]));
    expect(by.get('avyora-face-wash')!.concerns).toEqual(['face-wash', 'acne', 'oil-control']);
    expect(by.get('avyora-retinol')!.concerns).toEqual(['texture']);
    expect(by.get('face-wash')!.status).toBe('live');
    await ctx.client.exec(`UPDATE catalog_products SET status = 'hidden' WHERE id = 'face-wash'`);
  });

  it('covers every concern the routine finder asks about, with tags the shop filter offers', () => {
    const offered = new Set(CONCERNS.map((c) => c.id));
    for (const d of LAUNCH_DRAFTS) expect(d.concerns.filter((c) => !offered.has(c))).toEqual([]);
    for (const [concern, tags] of Object.entries(CONCERN_CATALOGUE_TAGS))
      expect(
        LAUNCH_DRAFTS.filter((d) => d.concerns.some((c) => tags.includes(c))).length,
        concern
      ).toBeGreaterThanOrEqual(2);
  });

  it('creates a product with its size, price, cost and an empty stock row', async () => {
    const saved = await saveProduct(db(), form(), 'owner');
    expect(saved).toEqual({ ok: true, id: 'mineral-sunscreen-spf-50' });
    const [stock] = (
      await ctx.client.query<{ quantity: number }>(
        `SELECT quantity FROM inventory WHERE product_id = 'mineral-sunscreen-spf-50'`
      )
    ).rows;
    expect(stock.quantity).toBe(0);
    expect(await saveProduct(db(), form(), 'owner')).toMatchObject({ ok: false });
  });

  it('will not put a product live without cost prices, or below the profit floor', async () => {
    const id = 'mineral-sunscreen-spf-50';
    const noCost = await saveProduct(
      db(),
      form({ id, status: 'live', sizes: [{ label: '50ml', pricePaise: 59900, costPaise: null }] }),
      'owner'
    );
    expect(noCost.ok).toBe(false);
    const tooCheap = await saveProduct(
      db(),
      form({ id, status: 'live', sizes: [{ label: '50ml', pricePaise: 20000, costPaise: 18000 }] }),
      'owner'
    );
    expect(tooCheap).toMatchObject({ ok: false, errors: [expect.stringContaining('below its profit floor')] });
    expect(await saveProduct(db(), form({ id, status: 'live' }), 'owner')).toEqual({ ok: true, id });
  });

  it('publishes only live products, with the placeholder image and routine slot', async () => {
    const live = await liveCatalogue(db());
    expect(live.map((p) => p.id)).toEqual(['mineral-sunscreen-spf-50']);
    // The preview adds the launch drafts around it.
    expect((await previewCatalogue(db())).length).toBe(LAUNCH_DRAFTS.length + 1);
    expect(live[0]).toMatchObject({ images: [PLACEHOLDER_IMAGE], routineSlot: 'sunscreen', price: 599 });
  });

  it('retires a size removed from the form instead of deleting it', async () => {
    const id = 'mineral-sunscreen-spf-50';
    await saveProduct(db(), form({ id, sizes: [{ label: '30ml', pricePaise: 39900, costPaise: 11000 }] }), 'owner');
    const p = (await listEditableProducts(db())).find((x) => x.id === id)!;
    expect(p.sizes.map((s) => s.label)).toEqual(['30ml']);
    const rows = (await ctx.client.query(`SELECT id FROM catalog_variants WHERE product_id = '${id}'`)).rows;
    expect(rows).toHaveLength(2);
  });
});

describe('publishing', () => {
  it('stores the exact products published, so later builds repeat them rather than re-reading the editor', async () => {
    const { recordPublish, publishRecord } = await import('../product-store');
    const published = await liveCatalogue(db());
    await recordPublish(db(), 'owner', published);
    // An edit saved after publishing must not reach the shop until the next publish.
    await saveProduct(db(), form({ id: 'mineral-sunscreen-spf-50', name: 'Renamed later', status: 'live' }), 'owner');
    const record = await publishRecord(db());
    expect(record?.products?.map((p) => p.name)).toEqual(published.map((p) => p.name));
    expect(record?.products?.map((p) => p.name)).not.toContain('Renamed later');
  });
});
