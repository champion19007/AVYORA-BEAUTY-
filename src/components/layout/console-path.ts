/**
 * True inside the staff consoles. Matches whole segments, like the middleware:
 * `/admin-login` is the way in, not a console, and still needs the shop's store.
 */
export const isConsolePath = (pathname: string) => /^\/(admin|manager)(\/|$)/.test(pathname);
