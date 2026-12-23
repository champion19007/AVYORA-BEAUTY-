import type { Metadata } from 'next';
import { displayPrices } from '@/modules/catalog/storefront-data';
import { WishlistClient } from './wishlist-client';

export const metadata: Metadata = {
  title: 'Your wishlist',
  description: 'Formulations you have saved.',
  robots: { index: false, follow: false },
};

/**
 * Saved items.
 *
 * The wishlist itself already worked — the hearts on product cards and the
 * product page toggled it and wrote to localStorage — but nothing could read
 * it back. The header's heart looked like the way in and was a button with no
 * handler, so saved items were unreachable from anywhere in the interface.
 *
 * The list lives in the browser, so the grid renders on the client. Prices come
 * from here: the catalogue bundled into the browser cannot know what the owner
 * has changed since the last build.
 */
export const revalidate = 60;

export default async function WishlistPage() {
  return <WishlistClient prices={await displayPrices()} />;
}
