/**
 * Homepage photography: AI-generated campaign stills until photographed
 * campaign images exist.
 *
 * Imported, not referenced by path: Next reads each file at build time, so a
 * missing file fails the build, the URL carries a content hash (replace a file
 * freely, caches cannot serve the old one), and a tiny blurred copy is inlined
 * in the HTML to show while the full photo loads.
 *
 * Only two photos are used: every still in the set shares the same sky, so
 * more of them read as one picture repeated. Other sections use solid colour.
 */

import type { StaticImageData } from 'next/image';
import about from '../../../../public/images/home/campaign-about.jpg';
import testimonial from '../../../../public/images/home/campaign-testimonial.jpg';

export type PhotoSlot = {
  src: StaticImageData;
  alt: string;
  /** Darkens the photo where white text sits on it, keeping it at 4.5:1. */
  scrim?: string;
  /** Focal point, so narrow (mobile) crops keep the subject in frame. */
  pos?: string;
};

/** A portrait file on a landscape screen: `center_30%` keeps the face, not the forehead, in frame. */
export const HERO_IMAGE: PhotoSlot = {
  src: about,
  pos: 'object-[center_30%]',
  alt: 'A woman with long blonde hair and glowing skin in golden sunlight against a blue sky',
};

export const PHOTO_SLOTS = {
  testimonial: {
    src: testimonial,
    pos: 'object-top',
    alt: 'A smiling woman with curly hair touching her cheek in the sun',
  },
} satisfies Record<string, PhotoSlot>;
