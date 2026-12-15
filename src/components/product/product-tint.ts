/**
 * Product packaging colour tints for cards and gallery backdrops.
 *
 * Keyed by product id so each SKU carries its own packaging tint across the
 * catalogue grid, home product rail, product detail gallery and cart drawer.
 * Unknown or newly published ids fall back by category, then to cloud.
 */
export const PRODUCT_TINTS = {
  sage: '#E3EBDD', // face wash
  ivory: '#F3F0E8', // cleanser
  cloud: '#EEF0F3', // moisturiser
  sand: '#F1E6D6', // sunscreen
  amber: '#F6E3C8', // vitamin C
  lilac: '#E9E3F2', // retinol
} as const;

export type ProductTintName = keyof typeof PRODUCT_TINTS;

export const PRODUCT_TINT_BY_ID: Readonly<Record<string, string>> = {
  // Cleansers
  'face-wash': PRODUCT_TINTS.sage,
  'rice-bran-cleansing-oil': PRODUCT_TINTS.ivory,
  'centella-cleansing-balm': PRODUCT_TINTS.ivory,
  'papaya-enzyme-powder': PRODUCT_TINTS.ivory,

  // Exfoliators
  'pha-refining-fluid': PRODUCT_TINTS.ivory,
  'lha-sebum-control': PRODUCT_TINTS.sage,
  'bifida-exfoliating-pads': PRODUCT_TINTS.ivory,

  // Toners & essences
  'ha-toner': PRODUCT_TINTS.cloud,
  'rice-toner': PRODUCT_TINTS.ivory,
  'heartleaf-liquid': PRODUCT_TINTS.sage,
  'galacto-essence': PRODUCT_TINTS.ivory,
  'snail-essence': PRODUCT_TINTS.sand,
  'kombucha-essence': PRODUCT_TINTS.amber,

  // Serums & ampoules
  'vitamin-c-serum': PRODUCT_TINTS.amber,
  'niacinamide-drops': PRODUCT_TINTS.cloud,
  retinol: PRODUCT_TINTS.lilac,
  'copper-peptide': PRODUCT_TINTS.cloud,
  'pdrn-booster': PRODUCT_TINTS.lilac,
  'propolis-ampoule': PRODUCT_TINTS.amber,

  // Masks
  'collagen-mask': PRODUCT_TINTS.lilac,
  'eye-patches': PRODUCT_TINTS.cloud,

  // Moisturisers & sun protection
  'ceramide-cream': PRODUCT_TINTS.cloud,
  'sorbet-moisturizer': PRODUCT_TINTS.cloud,
  sunscreen: PRODUCT_TINTS.sand,
  'sun-stick': PRODUCT_TINTS.sand,
  'lip-mask': PRODUCT_TINTS.ivory,

  // Body
  'body-lotion': PRODUCT_TINTS.cloud,
};

const CATEGORY_FALLBACK: Readonly<Record<string, string>> = {
  cleanser: PRODUCT_TINTS.ivory,
  moisturizer: PRODUCT_TINTS.cloud,
  sun: PRODUCT_TINTS.sand,
  serum: PRODUCT_TINTS.amber,
  toner: PRODUCT_TINTS.cloud,
  essence: PRODUCT_TINTS.ivory,
  exfoliator: PRODUCT_TINTS.sage,
  mask: PRODUCT_TINTS.lilac,
  lip: PRODUCT_TINTS.ivory,
  body: PRODUCT_TINTS.cloud,
};

/** Returns the hex background tint for a product card or image frame. */
export function productTint(productId: string, category?: string): string {
  return PRODUCT_TINT_BY_ID[productId] ?? (category ? CATEGORY_FALLBACK[category] : undefined) ?? PRODUCT_TINTS.cloud;
}
