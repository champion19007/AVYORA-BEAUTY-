# Scaling: from a free demo to a 50,000-person sale

Written December 2026, after Vercel's free plan paused the site for running out
of CPU time. Prices are from render.com/pricing, render.com/docs/scaling and
neon.com/docs/introduction/plans as of that date; check them before buying.

## Where the site stands

| Ready now | Why it matters under load |
| --- | --- |
| Shop pages are built ahead of time and cached | Browsers mostly fetch ready-made pages; servers do little per visitor |
| Stock is reserved inside the order's own database transaction | No overselling, proven with 60 buyers racing for 10 units (`docs/stress-testing.md`) |
| One idempotency key per checkout, signed payment webhooks | No double orders or double charges when people retry or Cashfree resends |
| Database reached through Neon's connection pooler (`prepare: false`) | Many server copies can share one database without running out of connections |
| Rate limits stored in Postgres | Limits hold across server copies, not per copy |
| **Checkout waiting room** (`src/lib/checkout-gate.ts`) | Each server copy runs at most `CHECKOUT_CONCURRENCY` checkouts (default 10) at once; the rest are told "busy" before anything is written, and the checkout page retries by itself with growing, randomised gaps, showing "keeping your place" |
| Host-neutral (`src/lib/hosting.ts`, `render.yaml`) | Runs on Render or Vercel; moving again is configuration, not code |

## What limits capacity, in order

1. **The database.** Every checkout takes the stock rows it buys, briefly, so
   that two buyers cannot take the last unit. Buyers of the *same* product
   therefore queue on that product's row: roughly tens of orders a second per
   product, however many servers there are. A bigger database shortens each
   turn; it does not remove the queue. The waiting room keeps that queue
   orderly instead of letting it time out.
2. **Server copies.** One copy served about 160 requests a second in the
   September load test. 50,000 people browsing produce thousands a second, so
   the pages must come from a cache (they do) and checkout needs several copies.
3. **The free plans.** Render's free plan is one small copy (0.1 CPU) that
   sleeps when idle; Neon's free plan is its smallest database. Fine for a demo
   and early customers, not for a sale.

## The cheap path, step by step

| Stage | Traffic | Setup | Rough monthly cost |
| --- | --- | --- | --- |
| **Demo** (now) | a few people at once | Render free + Neon free | $0 |
| **Launch** | a few hundred at once | One always-on Render instance (no sleeping), Neon Launch plan | small: one instance plus Neon compute at $0.106 per compute-hour, no minimum |
| **Sale day** | thousands at once, 50,000 visitors | Render **Pro** workspace ($25/month) for autoscaling: one copy normally, scaling out during the sale. Neon autoscaling up to 4 compute units for those hours. A domain (needed anyway) behind Cloudflare's free plan, so cached pages and images are served from Cloudflare | $25 + instances, plus a few dollars of database for the sale hours |

Extra server copies bill only for the hours they run: a sale that runs ten
copies for four hours costs a fraction of ten copies for a month. Neon's
example: 1 compute unit for 10 hours costs $1.06.

**Apply for credits first.** Render for Startups offers up to $100K in credits
(render.com/startups); Neon and Cloudflare run similar programmes. For a funded
or incubated company these cover the sale-day setup.

## Before a real sale

1. Raise `CHECKOUT_CONCURRENCY` to match the database: about the connection
   pool size per copy (`DATABASE_POOL_MAX`) times two.
2. Turn on Render autoscaling (Pro workspace) with a minimum of 2 copies, so
   a copy restarting never leaves the shop with none.
3. Move the Neon database to the Launch plan and set autoscaling to 1–4 units.
4. Put the domain behind Cloudflare (free plan), proxied.
5. Run the load test (`docs/stress-testing.md`) against a scratch copy at the
   expected peak, including checkout. Do not guess: measure.
6. Watch it live: Render metrics (CPU, instance count, response codes) and
   Sentry for errors.
