/**
 * Spatial D-Pad navigation controller for Smart TV remotes
 * (Android TV, Tizen, WebOS, Fire TV, and keyboard arrow menu navigation).
 * Moves focus between visible buttons by geometric direction without needing a mouse.
 */
export type NavDirection = 'up' | 'down' | 'left' | 'right';

export function isTvBackKey(e: KeyboardEvent): boolean {
  return (
    e.key === 'Escape' ||
    e.key === 'Backspace' ||
    e.key === 'GoBack' ||
    e.key === 'BrowserBack' ||
    e.keyCode === 10009 || // Samsung Tizen Return
    e.keyCode === 461 // LG WebOS Back
  );
}

export function isTvSelectKey(e: KeyboardEvent): boolean {
  return e.key === 'Enter' || e.key === 'NumpadEnter' || e.key === ' ';
}

export function getVisibleButtons(container: ParentNode = document): HTMLButtonElement[] {
  return Array.from(container.querySelectorAll<HTMLButtonElement>('button')).filter(
    (btn) => {
      if (btn.disabled) return false;
      const rect = btn.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && btn.offsetParent !== null;
    },
  );
}

/**
 * Picks the closest focusable button in the requested D-Pad direction using
 * weighted Euclidean distance (favoring alignment along the primary axis).
 */
export function findNextButton(
  current: HTMLElement | null,
  candidates: HTMLButtonElement[],
  dir: NavDirection,
): HTMLButtonElement | null {
  if (candidates.length === 0) return null;
  if (!current || !candidates.includes(current as HTMLButtonElement)) {
    return candidates[0];
  }

  const cr = current.getBoundingClientRect();
  const cx = cr.left + cr.width / 2;
  const cy = cr.top + cr.height / 2;

  let best: HTMLButtonElement | null = null;
  let bestScore = Infinity;

  for (const cand of candidates) {
    if (cand === current) continue;
    const r = cand.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const dx = x - cx;
    const dy = y - cy;

    let primary = 0;
    let secondary = 0;
    if (dir === 'right') {
      if (dx <= 6) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -6) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 6) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -6) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    const score = primary + secondary * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

export function focusElement(el: HTMLElement | null): void {
  if (!el) return;
  el.focus({ preventScroll: true });
}
