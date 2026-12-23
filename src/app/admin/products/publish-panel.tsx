'use client';

import { useActionState } from 'react';
import { SubmitButton } from '@/components/admin/submit-button';
import { publishCatalogueAction, type PublishState } from './actions';

export function PublishPanel({
  publishedAt,
  unpublished,
  liveCount,
  draftCount,
  showingSamples,
  onShopSince,
}: {
  publishedAt: string | null;
  unpublished: number;
  liveCount: number;
  draftCount: number;
  /** The publish this running site was built from; differs from `publishedAt` while a rebuild is on its way. */
  onShopSince: string | null;
  showingSamples: boolean;
}) {
  const [state, publish, pending] = useActionState<PublishState, FormData>(publishCatalogueAction, {});
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">
          {publishedAt
            ? `Last published ${new Date(publishedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
            : 'Not published yet'}
        </p>
        <p className="text-muted-foreground">
          {showingSamples ? 'The shop is still showing the sample products. ' : ''}
          {unpublished > 0
            ? `${unpublished} ${unpublished === 1 ? 'product has' : 'products have'} changes not on the shop yet.`
            : 'The shop matches what is here.'}{' '}
          Publishing puts the {liveCount} live {liveCount === 1 ? 'product' : 'products'} on the shop.
        </p>
        {publishedAt && onShopSince !== publishedAt && (
          <p className="mt-2 text-amber-800">
            Waiting for the shop to update: it still shows{' '}
            {onShopSince
              ? `the version published ${new Date(onShopSince).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
              : 'the sample products'}
            . A rebuild takes about 3 minutes; reload this page to check. If it does not change, the rebuild failed: see
            Vercel&apos;s deployments.
          </p>
        )}
        {state.message && <p className="mt-2 text-emerald-700">{state.message}</p>}
        {state.error && (
          <p role="alert" className="mt-2 text-destructive">
            {state.error}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {/* Shows drafts too, labelled as samples, with ordering off: for before the real details are in. */}
        <form action={publish}>
          <input type="hidden" name="mode" value="preview" />
          <SubmitButton
            variant="outline"
            pendingLabel="Publishing preview…"
            disabled={pending || draftCount + liveCount === 0}
          >
            Publish as preview (not for sale)
          </SubmitButton>
        </form>
        <form action={publish}>
          <SubmitButton pendingLabel="Publishing…" disabled={pending || liveCount === 0}>
            Publish to shop
          </SubmitButton>
        </form>
      </div>
    </section>
  );
}
