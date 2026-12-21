import type { MouseEvent } from 'react';

/**
 * A menu entry that carries a real href still navigates inside the app: the
 * browser keeps the link for a modified click, a new tab or a crawler, and the
 * app only takes over an ordinary left click.
 */
export function isPlainLeftClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return !(
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}
