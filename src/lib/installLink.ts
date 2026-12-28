/**
 * The install link is the home page with `?install=1`, for example
 * https://al-wakeel-limousine.pages.dev/?install=1
 *
 * Browsers never install a web app from a link alone: the install dialog may
 * only open after the customer taps something on the page. This link therefore
 * opens straight onto a full-screen install card whose single button opens the
 * browser's own install dialog.
 */
export const INSTALL_LINK_PARAM = 'install';

export function isInstallLinkRequested(search: string): boolean {
  try {
    return new URLSearchParams(search).get(INSTALL_LINK_PARAM) === '1';
  } catch {
    return false;
  }
}

/** The same address without the install parameter; other parameters and the hash are kept. */
export function withoutInstallLinkParam(pathname: string, search: string, hash: string): string {
  const params = new URLSearchParams(search);
  params.delete(INSTALL_LINK_PARAM);
  const rest = params.toString();
  return pathname + (rest ? `?${rest}` : '') + hash;
}
