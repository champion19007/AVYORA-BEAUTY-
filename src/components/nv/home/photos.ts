/**
 * Homepage photography: AI-generated campaign stills until photographed
 * campaign images exist.
 *
 * Imported, not referenced by path: Next reads each file at build time, so a
 * missing file fails the build, the URL carries a content hash (replace a file
 * freely, caches cannot serve the old one), and a tiny blurred copy is inlined
 * in the HTML to show while the full photo loads.
 *
 * The wide shots keep the subject in the right third and leave the left side
 * as open sky, which is where the section text sits.
 */

import type { StaticImageData } from 'next/image';
import about from '../../../../public/images/home/campaign-about.jpg';
import aboutCard from '../../../../public/images/home/campaign-about-card.jpg';
import consultation from '../../../../public/images/home/campaign-consultation.jpg';
import imageBreak from '../../../../public/images/home/campaign-image-break.jpg';
import services from '../../../../public/images/home/campaign-services.jpg';
import testimonial from '../../../../public/images/home/campaign-testimonial.jpg';
import vision from '../../../../public/images/home/campaign-vision.jpg';

export type PhotoSlot = {
  src: StaticImageData;
  alt: string;
  /** Darkens the photo where white text sits on it, keeping it at 4.5:1. */
  scrim?: string;
  /** Focal point, so narrow (mobile) crops keep the subject in frame. */
  pos?: string;
};

const TEXT_ON_LEFT = 'bg-[linear-gradient(to_right,rgba(0,0,0,0.6),rgba(0,0,0,0.2)_55%,transparent)]';

/** A portrait file on a landscape screen: `center_30%` keeps the face, not the forehead, in frame. */
export const HERO_IMAGE: PhotoSlot = {
  src: about,
  pos: 'object-[center_30%]',
  alt: 'A woman with long blonde hair and glowing skin in golden sunlight against a blue sky',
};

export const PHOTO_SLOTS = {
  about: {
    src: about,
    pos: 'object-top',
    alt: 'A woman with long blonde hair and glowing skin in golden sunlight',
  },
  aboutCard: {
    src: aboutCard,
    pos: 'object-top',
    alt: '',
    scrim: 'bg-[linear-gradient(to_top,rgba(0,0,0,0.6),transparent_60%)]',
  },
  vision: { src: vision, pos: 'object-right', alt: '', scrim: TEXT_ON_LEFT },
  services: { src: services, pos: 'object-right', alt: '', scrim: TEXT_ON_LEFT },
  testimonial: {
    src: testimonial,
    pos: 'object-top',
    alt: 'A smiling woman with curly hair touching her cheek in the sun',
  },
  imageBreak: {
    src: imageBreak,
    pos: 'object-[center_25%]',
    alt: 'A woman with a blonde bob in a white shirt under a blue sky',
  },
  consultation: { src: consultation, pos: 'object-right', alt: '', scrim: TEXT_ON_LEFT },
} satisfies Record<string, PhotoSlot>;
