/**
 * The addresses the app answers from the shell document instead of a file of
 * their own.
 *
 * Every public page is prerendered to its own HTML file, so Pages serves it
 * without help. These screens live inside the single-page app: they have an
 * address, but no document on disk, so a request for them falls back to the
 * shell exactly like a wrong link does. The catch-all Function needs to know
 * which is which, and only these few need naming.
 *
 * tests/notFoundRouting.test.ts keeps this list in step with the app's own
 * route tables, so a screen that gains an address fails the build until it is
 * listed here.
 */
const EXACT_ROUTES = new Set([
  '/book',
  '/install',
  '/profile',
  '/my-bookings',
  '/admin',
  // Old addresses that public/_redirects answers with a permanent redirect.
  // They are left to those rules instead of being read as a wrong link.
  '/el-alamein-airport',
  '/faq',
  '/login',
]);

/** A screen is either one of the addresses above or a path beneath /admin. */
export function isKnownAppRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (EXACT_ROUTES.has(path)) return true;
  return path.startsWith('/admin/');
}

export { EXACT_ROUTES };
