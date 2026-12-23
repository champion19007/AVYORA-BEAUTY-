import { afterEach, describe, expect, it, vi } from 'vitest';
import { idleTimeoutSeconds } from '..';

afterEach(() => vi.unstubAllEnvs());

describe('idleTimeoutSeconds', () => {
  it.each([
    ['a long-lived server', 'nodejs', '', 240],
    ['Vercel', 'nodejs', '1', 20],
    ['a script', '', '', 20],
  ])('%s', (_name, runtime, vercel, seconds) => {
    vi.stubEnv('NEXT_RUNTIME', runtime);
    vi.stubEnv('VERCEL', vercel);
    expect(idleTimeoutSeconds()).toBe(seconds);
  });
});
