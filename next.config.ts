import type { NextConfig } from 'next';

import path from 'node:path';

/*
 * A production deployment without a database would prerender the public pages
 * from catalogue fallbacks (no stock, no journal) and cache them as if real.
 * Refuse that build outright; `npm run build:offline` exists for verifying the
 * build where no database is available, and refuses to run on Vercel.
 */
if ((process.env.VERCEL_ENV === 'production' || process.env.RENDER) && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set for this production build. Refusing to prerender pages without a database.');
}

/** Host of STORAGE_PUBLIC_BASE_URL (admin uploads), when configured. */
const uploadsHost = (() => {
  try {
    return new URL(process.env.STORAGE_PUBLIC_BASE_URL ?? '').hostname;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  /**
   * Pin the workspace root to this project.
   *
   * There is a package-lock.json in the user's home directory, and Next's
   * root inference picked that over the project, warning "We detected multiple
   * lockfiles". Left alone it traces server dependencies from the wrong
   * directory, which matters for the standalone output the Dockerfile builds:
   * files can be missed or the wrong tree copied into the image.
   */
  outputFileTracingRoot: path.join(__dirname),

  // Type errors must fail the build: a missing import previously shipped to
  // production as a runtime crash on the dashboard.
  typescript: {
    ignoreBuildErrors: false,
  },
  // Lint runs in CI and in the build. It was disabled here, which is the same
  // pattern that let a missing import ship as a runtime crash.
  eslint: {
    ignoreDuringBuilds: false,
  },

  // Ship smaller client bundles: only the icons actually imported, and
  // package-level tree shaking for the heavier UI dependencies.
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts', 'date-fns'],
    // Media uploads go through a server action, whose default limit is 1 MB.
    // Vercel refuses request bodies over 4.5 MB whatever this says, so the
    // upload code caps images at 4 MB to fail with a readable message first.
    serverActions: { bodySizeLimit: '5mb' },
  },

  // A self-contained server bundle for container deploys (ECS, App Runner).
  // Only enabled for Docker builds so Vercel's own build pipeline is untouched.
  ...(process.env.DOCKER_BUILD === '1' ? { output: 'standalone' as const } : {}),

  // The x-powered-by header tells attackers the stack and helps nobody.
  poweredByHeader: false,
  compress: true,

  // A second build folder lets a production preview (`next build` + `next start`)
  // run beside `next dev`, which owns `.next`; sharing it breaks both.
  distDir: process.env.NEXT_DIST_DIR || '.next',

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com', port: '', pathname: '/**' },
      // Product photos uploaded in the admin, served from the storage bucket.
      ...(uploadsHost ? [{ protocol: 'https' as const, hostname: uploadsHost, port: '', pathname: '/**' }] : []),
    ],
    // WebP only. AVIF is a little smaller but many times slower to encode, and
    // on a small server (Render's free plan: a tenth of a CPU, cache wiped on
    // every sleep) each first view of an image waited seconds for it.
    formats: ['image/webp'],
    // Optimised images are immutable once generated; cache them hard so the
    // optimiser is not re-invoked per viewer under load.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },

  async headers() {
    return [
      {
        // Brand assets are content-stable and requested on every page.
        source: '/:file(og-image.jpg)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ];
  },
};

export default nextConfig;
