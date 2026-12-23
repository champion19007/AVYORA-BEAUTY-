import { describe, expect, it } from 'vitest';
import { isConsolePath } from '../console-path';

describe('isConsolePath', () => {
  it.each(['/admin', '/admin/orders/AV-1', '/manager', '/manager/stock'])('%s is a console', (path) => {
    expect(isConsolePath(path)).toBe(true);
  });

  // These need the shop's providers: the staff sign-in form reads the store and throws without it.
  it.each(['/admin-login', '/login', '/signup', '/account', '/', '/products/admin'])('%s is not', (path) => {
    expect(isConsolePath(path)).toBe(false);
  });
});
