import { describe, it, expect } from 'vitest';
import { PRODUCTS } from '@/data/mock-data';
import { PRODUCT_TINTS, PRODUCT_TINT_BY_ID, productTint } from '../product-tint';

describe('productTint', () => {
  it('maps the core SKUs to their packaging tints by product id', () => {
    expect(productTint('face-wash')).toBe('#E3EBDD');
    expect(productTint('rice-bran-cleansing-oil')).toBe('#F3F0E8');
    expect(productTint('centella-cleansing-balm')).toBe('#F3F0E8');
    expect(productTint('ceramide-cream')).toBe('#EEF0F3');
    expect(productTint('sorbet-moisturizer')).toBe('#EEF0F3');
    expect(productTint('sunscreen')).toBe('#F1E6D6');
    expect(productTint('vitamin-c-serum')).toBe('#F6E3C8');
    expect(productTint('retinol')).toBe('#E9E3F2');
  });

  it('covers every product in the active catalogue with a valid packaging tint', () => {
    const validHexes = new Set<string>(Object.values(PRODUCT_TINTS));
    for (const product of PRODUCTS) {
      const tint = PRODUCT_TINT_BY_ID[product.id] ?? productTint(product.id, product.category);
      expect(validHexes.has(tint)).toBe(true);
    }
  });

  it('falls back by category and then to cloud for unknown product ids', () => {
    expect(productTint('custom-cleanser-sku', 'cleanser')).toBe(PRODUCT_TINTS.ivory);
    expect(productTint('custom-sun-sku', 'sun')).toBe(PRODUCT_TINTS.sand);
    expect(productTint('unknown-sku')).toBe(PRODUCT_TINTS.cloud);
  });
});
