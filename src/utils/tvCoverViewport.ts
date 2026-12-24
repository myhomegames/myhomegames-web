/** Ignore sub-pixel slack when deciding if a cover intersects the scrollport. */
const VIEWPORT_SLACK_PX = 2;

function canScrollY(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  const overflow = style.overflowY;
  if (overflow !== "auto" && overflow !== "scroll" && overflow !== "overlay") {
    return false;
  }
  return el.scrollHeight > el.clientHeight + VIEWPORT_SLACK_PX;
}

function findVerticalScrollParent(el: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = el.parentElement;
  while (node && node !== document.body && node !== document.documentElement) {
    if (canScrollY(node)) return node;
    node = node.parentElement;
  }
  return null;
}

function overlapPx(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): number {
  return Math.min(aEnd, bEnd) - Math.max(aStart, bStart);
}

/**
 * True when `el` overlaps its nearest vertical scrollport (or the window).
 * Virtualized overscan rows stay mounted off-screen; size-only visibility is not enough.
 */
export function coverIntersectsScrollViewport(
  el: HTMLElement,
  slackPx: number = VIEWPORT_SLACK_PX,
): boolean {
  if (!el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= slackPx || rect.height <= slackPx) return false;

  const parent = findVerticalScrollParent(el);
  const port = parent
    ? parent.getBoundingClientRect()
    : {
        top: 0,
        left: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
      };

  return (
    overlapPx(rect.top, rect.bottom, port.top, port.bottom) > slackPx &&
    overlapPx(rect.left, rect.right, port.left, port.right) > slackPx
  );
}

/** Same grouping as AlphabetNavigator: ignore leading The/A, fold accents. */
export function coverAlphabetLetter(cover: HTMLElement): string {
  const item =
    cover.closest(".games-list-item, .tag-list-item, .collections-list-item") ?? cover;
  const titleEl = item.querySelector(
    ".games-list-title, .games-list-title-wrapper, .tag-list-title, .collections-list-title",
  );
  const rawTitle = String(titleEl?.textContent || item.textContent || "")
    .trim()
    .replace(/^(The|A)\s+/i, "")
    .trim();
  if (!rawTitle.length) return "#";
  const first = rawTitle.charAt(0).normalize("NFD").charAt(0).toUpperCase();
  if (/[A-Z]/.test(first)) return first;
  if (/[0-9]/.test(first)) return "#";
  const match = rawTitle.normalize("NFD").match(/[A-Z]/i);
  return match ? match[0].toUpperCase() : "#";
}

/**
 * Prefer `preferred` only while it is still on screen. After an A–Z jump the
 * previous cover is often still mounted in overscan but no longer in view.
 * When `letter` is set, land on the first on-screen cover in that group.
 */
export function resolveCoverFocusInViewport(
  covers: HTMLElement[],
  preferred: HTMLElement | null,
  letter?: string | null,
): HTMLElement | null {
  if (preferred?.isConnected && coverIntersectsScrollViewport(preferred)) {
    return preferred;
  }
  const visible = covers.filter((cover) => coverIntersectsScrollViewport(cover));
  const wanted = String(letter || "").trim();
  if (wanted) {
    const match = visible.find((cover) => coverAlphabetLetter(cover) === wanted);
    if (match) return match;
  }
  return visible[0] ?? covers[0] ?? null;
}
