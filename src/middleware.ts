import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth';
import { staffSessionFrom } from '@/lib/staff-auth';
import { contentSecurityPolicy, isAllowedCrawler, isBlockedAgent, securityHeaders } from '@/lib/security';
import { edgeRateLimit } from '@/lib/edge-rate-limit';
import { trustedClientIp } from '@/lib/client-ip';
import { isNoIndexPath, isPrivatePath, PRIVATE_CACHE_CONTROL } from '@/lib/cache-policy';
import { REQUEST_ID_HEADER, normaliseRequestId } from '@/infrastructure/request-id';

/**
 * Edge middleware: security headers, bot mitigation, and the admin gate.
 *
 * It runs on every request that is not a static asset. The matcher at the
 * bottom excludes `_next/static`, images and the like, because adding headers
 * to immutable assets costs latency on every page for no benefit.
 */

/** Requests per minute for an ordinary visitor. Generous; this targets bulk pulls. */
const BROWSE_LIMIT = { limit: 120, windowSeconds: 60 };

export async function middleware(request: NextRequest) {
  const userAgent = request.headers.get('user-agent') ?? '';
  const path = request.nextUrl.pathname;

  /* ----------------------------------------------------- bot mitigation --- */

  // Known scrapers and vulnerability scanners. Search engines are checked
  // first so a rule change can never accidentally deindex the shop.
  if (!isAllowedCrawler(userAgent) && isBlockedAgent(userAgent)) {
    return new NextResponse('Not available', {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  // Throttle bulk browsing. Search engines are exempt, since crawling fast is
  // their job and blocking them costs organic traffic.
  //
  // Counted in memory, not in Postgres: the driver cannot open a socket from
  // the Edge runtime, so the database-backed limiter failed on every request
  // here and — once it started hanging instead of erroring — took the site
  // down. See lib/edge-rate-limit.ts for what this does and does not promise.
  //
  // Only with a trusted address (lib/client-ip.ts): an address taken from a
  // spoofable header could be rotated to dodge this, or aimed at someone else.
  const address = trustedClientIp(request.headers);
  if (address && !isAllowedCrawler(userAgent) && !path.startsWith('/api/')) {
    const browse = edgeRateLimit(`browse:${address}`, BROWSE_LIMIT.limit, BROWSE_LIMIT.windowSeconds);
    if (!browse.allowed) {
      return new NextResponse('Too many requests', {
        status: 429,
        headers: {
          'Retry-After': String(browse.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      });
    }
  }

  /* ------------------------------------------------------------- admin --- */

  // Exact segment match, not a prefix: `startsWith('/admin')` also matches
  // `/admin-login`, which made the operator login page redirect to itself.
  //
  // The role is checked here too, not only in the layouts. Next renders a page
  // alongside its layout, so when only the layout redirects, the page's data is
  // already in the response: a manager could read the owner's figures that way.
  const isOwnerArea = path === '/admin' || path.startsWith('/admin/');
  const isStaffArea = isOwnerArea || path === '/manager' || path.startsWith('/manager/');

  if (isStaffArea) {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = await staffSessionFrom(token);

    if (!session || (isOwnerArea && session.role !== 'owner')) {
      // The operator entrance, not the customer one.
      const loginUrl = new URL('/admin-login', request.url);
      loginUrl.searchParams.set('next', path);
      const redirect = NextResponse.redirect(loginUrl);
      // A manager who opened an owner page is still signed in to the stockroom.
      if (token && !session) redirect.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 });
      return redirect;
    }
  }

  /* ----------------------------------------------------------- headers --- */

  const isDev = process.env.NODE_ENV !== 'production';

  /*
   * Stamp the request id on the way in and on the way out.
   *
   * Forwarded as a request header so every server component, action and route
   * handler downstream can read it; echoed as a response header so a customer
   * reporting a problem, or a support tool, can quote it back. Assigned here
   * because middleware is the one place every request passes through.
   */
  const requestId = normaliseRequestId(request.headers.get(REQUEST_ID_HEADER));
  const forwarded = new Headers(request.headers);
  forwarded.set(REQUEST_ID_HEADER, requestId);

  const response = NextResponse.next({ request: { headers: forwarded } });
  response.headers.set(REQUEST_ID_HEADER, requestId);

  response.headers.set('Content-Security-Policy', contentSecurityPolicy(isDev));
  for (const [key, value] of Object.entries(securityHeaders(path))) {
    response.headers.set(key, value);
  }

  // Personal pages and APIs are never stored by a shared cache (lib/cache-policy.ts).
  if (isPrivatePath(path)) {
    response.headers.set('Cache-Control', PRIVATE_CACHE_CONTROL);
    response.headers.set('Vary', 'Cookie');
  }
  // Private, token and internal pages are never indexed (order links carry access tokens).
  if (isNoIndexPath(path)) response.headers.set('X-Robots-Tag', 'noindex, nofollow');

  return response;
}

export const config = {
  matcher: [
    /*
     * Everything except static assets and the image optimiser. Those are
     * immutable and cached at the edge; running middleware on them would add
     * latency to every page load for no security benefit.
     */
    {
      source: '/((?!_next/static|_next/image|favicon.ico|logo.*\\.png|og-image\\.jpg|icon\\.png).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
    /*
     * The consoles again, with no exemption: a caller chooses its own headers, so
     * claiming to be a prefetch must not skip the staff sign-in check above.
     */
    '/admin/:path*',
    '/manager/:path*',
  ],
};
