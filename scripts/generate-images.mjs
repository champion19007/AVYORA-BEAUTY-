#!/usr/bin/env node
/**
 * Generates the shop's placeholder imagery with an OpenRouter image model.
 *
 *   npm run images:generate                 make every image that is missing
 *   npm run images:generate -- hero-wide    only these ids
 *   npm run images:generate -- --force      remake even if the file exists
 *
 * Needs OPENROUTER_API_KEY in your environment or .env.local (never commit
 * it). OPENROUTER_IMAGE_MODEL picks the model; the default is a cheap,
 * capable Google image model. Each image costs a few US cents.
 *
 * These are AI placeholders until real photography exists: Avyora's own
 * packaging and generic skincare scenes only. No other brand, no
 * before-and-after, no results or medical claims (ASCI). Files get new,
 * versioned names because the CDN and the image optimiser cache by URL.
 */
import { config } from 'dotenv';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

config({ path: '.env.local' });
config();
sharp.cache(false);

const KEY = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_IMAGE_MODEL || 'google/gemini-3.1-flash-image';

const PACKSHOT =
  'Photorealistic minimalist skincare product photograph. One product only, centred, on a warm sand-beige ' +
  'background with a soft natural daylight shadow. Matte frosted packaging with a small, clean sans-serif ' +
  'wordmark reading exactly "AVYORA" and no other text, logos or brands. Premium, calm, editorial, high detail.';
const SCENE =
  'Photorealistic editorial skincare photography, natural daylight, warm neutral palette (sand, ivory, soft ' +
  'green), real skin texture, no text, no logos, no brand names, no before-and-after.';

const IMAGES = [
  // Product packshots: one per launch product, square.
  ...[
    ['avyora-face-wash', 'a soft-touch squeeze tube of gentle face wash, pale sage green'],
    ['avyora-cleanser', 'a pump bottle of creamy facial cleanser, ivory white'],
    [
      'avyora-moisturiser',
      'a short wide jar of moisturising cream with the lid off beside it, soft white cream visible',
    ],
    ['avyora-mineral-sunscreen', 'a slim squeeze tube of mineral sunscreen, warm sand colour'],
    ['avyora-vitamin-c-serum', 'an amber glass dropper bottle of vitamin C serum'],
    ['avyora-retinol', 'a dusky violet glass dropper bottle of retinol serum'],
  ].map(([id, product]) => ({
    id,
    file: `public/images/products/${id}-v1.jpg`,
    aspect: '1:1',
    width: 1200,
    prompt: `${PACKSHOT} The product: ${product}.`,
  })),
  // Campaign and section imagery.
  {
    id: 'hero-wide',
    file: 'public/images/home/hero-wide-v1.jpg',
    aspect: '16:9',
    width: 1600,
    prompt: `${SCENE} A young Indian woman with healthy, naturally textured skin, smiling softly near a sunlit window, framed in the right third, open calm space on the left.`,
  },
  {
    id: 'hero-portrait',
    file: 'public/images/home/hero-portrait-v1.jpg',
    aspect: '4:5',
    width: 1200,
    prompt: `${SCENE} Close portrait of a young Indian woman with healthy, naturally textured skin in soft morning light, calm expression, plain warm background.`,
  },
  {
    id: 'routine-shelf',
    file: 'public/images/home/routine-shelf-v1.jpg',
    aspect: '4:3',
    width: 1400,
    prompt: `${SCENE} A tidy bathroom shelf with three unbranded minimalist skincare bottles, a folded linen towel and a small plant, morning light.`,
  },
  {
    id: 'texture',
    file: 'public/images/home/texture-v1.jpg',
    aspect: '1:1',
    width: 1200,
    prompt: `${SCENE} Macro of skincare textures: a swipe of white cream, a drop of clear serum and a smear of gel on a warm sand surface.`,
  },
  {
    id: 'applying',
    file: 'public/images/home/applying-v1.jpg',
    aspect: '4:5',
    width: 1200,
    prompt: `${SCENE} An Indian man in his twenties gently applying moisturiser to his cheek with his fingertips, bathroom in soft focus behind him.`,
  },
  {
    id: 'outdoors',
    file: 'public/images/home/outdoors-v1.jpg',
    aspect: '16:9',
    width: 1600,
    prompt: `${SCENE} A young Indian woman outdoors in warm late-afternoon sun, wearing a hat, relaxed, everyday sun-care moment, subject in the right third.`,
  },
];

async function generate(image) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
      'X-Title': 'Avyora image generation',
    },
    body: JSON.stringify({
      model: MODEL,
      modalities: ['image', 'text'],
      image_config: { aspect_ratio: image.aspect },
      messages: [{ role: 'user', content: image.prompt }],
    }),
    signal: AbortSignal.timeout(180_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${body?.error?.message ?? 'no detail'}`);
  const url = body?.choices?.[0]?.message?.images?.[0]?.image_url?.url ?? '';
  const data = url.startsWith('data:') ? url.slice(url.indexOf(',') + 1) : null;
  if (!data) throw new Error('the model returned no image');
  return Buffer.from(data, 'base64');
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const todo = IMAGES.filter((i) => (only.length ? only.includes(i.id) : true)).filter(
  (i) => force || !existsSync(i.file)
);

if (!KEY) {
  console.error('Set OPENROUTER_API_KEY (openrouter.ai > Keys) in your environment or .env.local first.');
  process.exit(1);
}
if (todo.length === 0) {
  console.log('Nothing to generate: every image exists (use --force to remake).');
  process.exit(0);
}

console.log(`Generating ${todo.length} image(s) with ${MODEL}…`);
let failed = 0;
for (const image of todo) {
  try {
    const raw = await generate(image);
    const out = await sharp(raw)
      .resize({ width: image.width, withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();
    mkdirSync(path.dirname(image.file), { recursive: true });
    writeFileSync(image.file, out);
    console.log(`  ✓ ${image.id} → ${image.file} (${Math.round(out.length / 1024)} KB)`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${image.id}: ${err.message}`);
  }
}
process.exit(failed ? 1 : 0);
