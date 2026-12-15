/**
 * The client's address, from the deployment's verified proxy only.
 *
 * Forwarded headers are client-controlled unless a proxy in front of the app
 * overwrites them. Vercel does: it replaces `x-forwarded-for` with the
 * connecting address and does not forward external values
 * (vercel.com/docs/headers/request-headers). So the header is trusted only
 * when running on Vercel, or when `TRUSTED_PROXY=x-forwarded-for` declares
 * another proxy that overwrites it (an ALB, CloudFront). Anywhere else
 * Render is different: it *appends* the visitor's address to the end of
 * `x-forwarded-for`, so the first entry is whatever the browser sent. Its edge
 * also sets `true-client-ip`, replacing any value from outside, and that is
 * the header read there. Anywhere else
 * (local development, an unknown host) the answer is null: an attacker can
 * write any address into those headers, and a limiter keyed on them could
 * be dodged per request or aimed at someone else.
 *
 * Edge-safe: no Node APIs, so middleware can use it too.
 */

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6 = /^[0-9a-f:]{2,39}$/i;

export type ProxyMode = 'vercel' | 'render' | 'x-forwarded-for' | 'none';

export function proxyMode(env: Record<string, string | undefined> = process.env): ProxyMode {
  if (env.TRUSTED_PROXY === 'x-forwarded-for') return 'x-forwarded-for';
  if (env.TRUSTED_PROXY === 'none') return 'none';
  if (env.VERCEL === '1') return 'vercel';
  return env.RENDER ? 'render' : 'none';
}

/** A syntactically valid address from the trusted header, or null. */
export function trustedClientIp(headers: Headers, mode: ProxyMode = proxyMode()): string | null {
  if (mode === 'none') return null;
  // Vercel and an overwriting proxy write the connecting address first; Render's edge sets its own header.
  const first =
    mode === 'render'
      ? (headers.get('true-client-ip')?.trim() ?? '')
      : (headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '');
  return IPV4.test(first) || (first.includes(':') && IPV6.test(first)) ? first.toLowerCase() : null;
}
