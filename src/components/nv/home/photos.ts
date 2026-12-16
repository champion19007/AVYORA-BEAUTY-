/**
 * Homepage photography: one matched set of AI-generated campaign stills
 * (golden-hour light, open blue sky, white linen) until photographed campaign
 * images exist. Files live in `public/images/home/`; a test checks each one is
 * there.
 *
 * Filenames are versioned (`campaign-*`): the image optimiser and the CDN
 * cache by URL for 30 days, so replacing a picture means a new filename, not
 * overwriting the old one.
 *
 * Only two photos are used: every still in the set shares the same sky, so
 * more of them read as one picture repeated. Other sections use solid colour.
 */

export type PhotoSlot = {
  src: string;
  alt: string;
  /** Darkens the photo where white text sits on it, keeping it at 4.5:1. */
  scrim?: string;
  /** Focal point, so narrow (mobile) crops keep the subject in frame. */
  pos?: string;
};

/** A portrait file on a landscape screen: `center_30%` keeps the face, not the forehead, in frame. */
export const HERO_IMAGE: PhotoSlot = {
  src: '/images/home/campaign-about.jpg',
  pos: 'object-[center_30%]',
  alt: 'A woman with long blonde hair and glowing skin in golden sunlight against a blue sky',
};

export const PHOTO_SLOTS = {
  testimonial: {
    src: '/images/home/campaign-testimonial.jpg',
    pos: 'object-top',
    alt: 'A smiling woman with curly hair touching her cheek in the sun',
  },
} satisfies Record<string, PhotoSlot>;
