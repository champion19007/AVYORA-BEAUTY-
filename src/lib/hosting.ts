/**
 * Where the app is running. Vercel and Render each set their own marker
 * (`VERCEL=1`, `RENDER=true`) at build and run time; anything else is a
 * developer's machine or a CI check.
 *
 * Checks that must never pass on a public site (demo sign-in codes, writing
 * the catalogue to local disk) ask `isDeployed()`, not one host's variable,
 * so moving host cannot quietly switch them back on.
 */
export const isDeployed = (env: Record<string, string | undefined> = process.env) => Boolean(env.VERCEL || env.RENDER);

/** The deployed commit, short, for the health check. Null off-host. */
export const deployedCommit = (env: Record<string, string | undefined> = process.env) =>
  (env.VERCEL_GIT_COMMIT_SHA ?? env.RENDER_GIT_COMMIT)?.slice(0, 7) ?? null;

/**
 * The site's public address: set explicitly, else the host's own, else the old default.
 *
 * `process.env.NEXT_PUBLIC_SITE_URL` is written out literally because that is the
 * only form Next.js inlines into browser code; RENDER_EXTERNAL_URL exists on the server only.
 */
export const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'https://avyora-beauty.vercel.app').replace(
    /\/$/,
    ''
  );
