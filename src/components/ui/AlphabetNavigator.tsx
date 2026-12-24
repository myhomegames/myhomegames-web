import { useState, useEffect } from "react";
import type { GameItem } from "../../types";
type AlphabetNavigatorProps = {
  games: GameItem[];
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  itemRefs?: React.RefObject<Map<string, HTMLElement>>;
  ascending?: boolean;
  virtualizedGridRef?: React.RefObject<any>; // Ref to react-window Grid
  virtualizedListRef?: React.RefObject<any>; // Ref to react-window List
  viewMode?: "grid" | "detail" | "table";
  coverSize?: number; // For grid view to calculate column count
};

export default function AlphabetNavigator({
  games,
  scrollContainerRef,
  itemRefs,
  ascending = true,
  virtualizedGridRef,
  virtualizedListRef,
  viewMode,
  coverSize,
}: AlphabetNavigatorProps) {
  const [needsScroll, setNeedsScroll] = useState(false);
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [confirmedLetter, setConfirmedLetter] = useState<string | null>(null);

  // Check if scrolling is needed
  useEffect(() => {
    const checkScrollNeeded = () => {
      const container = scrollContainerRef.current;
      if (!container) {
        setNeedsScroll(false);
        return;
      }

      // Use requestAnimationFrame to check after DOM updates
      requestAnimationFrame(() => {
        if (!container) {
          setNeedsScroll(false);
          return;
        }
        
        // Check if virtual scrolling is being used by checking the container for the ref
        // This handles cases where the component is remounted (e.g., when navigating back)
        const containerAny = container as any;
        const hasVirtualizedGrid = containerAny.__virtualizedGridRef?.current;
        const hasVirtualizedList = containerAny.__virtualizedListRef?.current;
        const hasVirtualizedRef = virtualizedGridRef?.current || virtualizedListRef?.current || hasVirtualizedGrid || hasVirtualizedList;
        
        // If using virtual scrolling, always show navigator if there are many games
        if (hasVirtualizedRef) {
          setNeedsScroll(games.length > 10); // Show if more than 10 games
          return;
        }
        
        // Check if content height exceeds container height
        const hasScroll = container.scrollHeight > container.clientHeight;
        setNeedsScroll(hasScroll);
      });
    };

    // Check initially and after delays to account for rendering
    checkScrollNeeded();
    const timeoutId1 = setTimeout(checkScrollNeeded, 100);
    const timeoutId2 = setTimeout(checkScrollNeeded, 300);
    const timeoutId3 = setTimeout(checkScrollNeeded, 500);
    const timeoutId4 = setTimeout(checkScrollNeeded, 1000); // Additional check for when returning to page

    // Also check on window resize
    window.addEventListener("resize", checkScrollNeeded);

    // Check when games change - use MutationObserver to detect DOM changes
    if (scrollContainerRef.current) {
      // Use ResizeObserver to detect when container size changes
      const resizeObserver = new ResizeObserver(() => {
        // Add a small delay after resize to allow content to settle
        setTimeout(checkScrollNeeded, 50);
      });
      resizeObserver.observe(scrollContainerRef.current);

      // Use MutationObserver to detect when content is added/removed or attributes change
      const mutationObserver = new MutationObserver(() => {
        // Add a small delay after mutation to allow content to settle
        setTimeout(checkScrollNeeded, 50);
      });
      mutationObserver.observe(scrollContainerRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class'],
      });

      return () => {
        clearTimeout(timeoutId1);
        clearTimeout(timeoutId2);
        clearTimeout(timeoutId3);
        clearTimeout(timeoutId4);
        window.removeEventListener("resize", checkScrollNeeded);
        resizeObserver.disconnect();
        mutationObserver.disconnect();
      };
    }

    return () => {
      clearTimeout(timeoutId1);
      clearTimeout(timeoutId2);
      clearTimeout(timeoutId3);
      clearTimeout(timeoutId4);
      window.removeEventListener("resize", checkScrollNeeded);
    };
  }, [games, scrollContainerRef, virtualizedGridRef, virtualizedListRef]);

  const alphabet = ascending
    ? ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")]
    : [..."ZYXWVUTSRQPONMLKJIHGFEDCBA".split(""), "#"];

  // Get first letter of each game title (ignore leading "The "/"A ", accented chars → base letter)
  const getTitleForAlphabet = (title: string): string => {
    if (!title) return "";
    return title.trim().replace(/^(The|A)\s+/i, "").trim();
  };

  const getFirstLetter = (title: string): string => {
    const raw = getTitleForAlphabet(title);
    if (!raw.length) return "#";
    // Normalize so É → E, À → A, etc.; take first code point (base letter)
    const first = raw.charAt(0).normalize("NFD").charAt(0).toUpperCase();
    if (/[A-Z]/.test(first)) {
      return first;
    }
    if (/[0-9]/.test(first)) {
      return "#";
    }
    // First char not A-Z/0-9: find first letter in title (after normalization)
    const normalized = raw.normalize("NFD");
    const match = normalized.match(/[A-Z]/i);
    return match ? match[0].toUpperCase() : "#";
  };

  // Check if a letter has games
  const hasGamesForLetter = (letter: string): boolean => {
    return games.some((game) => getFirstLetter(game.title) === letter);
  };

  // Scroll to first game starting with letter
  const scrollToLetter = (letter: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;

    // Find first game starting with this letter
    const firstGameIndex = games.findIndex(
      (game) => getFirstLetter(game.title) === letter
    );
    if (firstGameIndex === -1) return;

    const game = games[firstGameIndex];

    // Check if virtual scrolling is being used by checking the container for the ref
    // This handles cases where the component is remounted (e.g., when navigating back)
    const containerAny = container as any;
    const gridRefFromContainer = containerAny.__virtualizedGridRef?.current;
    const listRefFromContainer = containerAny.__virtualizedListRef?.current;
    const actualGridRef = virtualizedGridRef?.current || gridRefFromContainer;
    const actualListRef = virtualizedListRef?.current || listRefFromContainer;

    // If using virtualized grid (grid view with virtualization)
    if (actualGridRef && viewMode === "grid") {
      const grid = actualGridRef;
      if (grid && typeof grid.scrollToCell === "function") {
        // Prefer the grid's live column count (tags/library/collections gutters differ).
        // Recomputing with a hardcoded width-40 formula over-counts columns and lands
        // on earlier letters (e.g. T → E).
        const storedColumnCount = Number(containerAny.__virtualizedColumnCount);
        let columnCount =
          Number.isFinite(storedColumnCount) && storedColumnCount > 0
            ? Math.floor(storedColumnCount)
            : 0;
        if (columnCount <= 0) {
          // Match VirtualizedTagList / VirtualizedGamesList gutters (not width-40).
          const GAP = 40;
          const MIN_SIDE_GUTTER = 56;
          const rect = container.getBoundingClientRect();
          const usableWidth = Math.max(
            coverSize || 150,
            rect.width - MIN_SIDE_GUTTER * 2,
          );
          const itemWidth = (coverSize || 150) + GAP;
          columnCount = Math.max(
            1,
            usableWidth <= 0 ? 1 : Math.floor((usableWidth + GAP) / itemWidth),
          );
        }
        const rowCount = Math.ceil(games.length / columnCount);

        const rowIndex = Math.min(
          Math.floor(firstGameIndex / columnCount),
          Math.max(0, rowCount - 1),
        );
        const columnIndex = Math.min(firstGameIndex % columnCount, columnCount - 1);

        try {
          grid.scrollToCell({
            rowIndex,
            columnIndex,
            // react-window Grid uses rowAlign/columnAlign — plain `align` is ignored
            // and defaults to "auto", which only peeks the cell at the bottom so the
            // viewport is filled with earlier (previous-letter) titles.
            rowAlign: "start",
            columnAlign: "start",
            behavior: "auto",
          });
        } catch {
          // Grid may not have updated rowCount yet (navigation/cover size race)
        }
        return;
      }
    }

    // If using virtualized list (detail or table view with virtualization)
    if (actualListRef && (viewMode === "detail" || viewMode === "table")) {
      const list = actualListRef;
      if (list && typeof list.scrollToRow === 'function') {
        const safeIndex = Math.min(firstGameIndex, Math.max(0, games.length - 1));
        try {
          list.scrollToRow({
            index: safeIndex,
            align: "start",
            behavior: "auto",
          });
        } catch {
          // List may not have updated row count yet (navigation race)
        }
        return;
      }
    }

    // Try to find element using itemRefs (for non-virtualized or table view)
    if (itemRefs?.current) {
      const element = itemRefs.current.get(game.id);
      if (element) {
        const containerRect = container.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();
        
        // Check if we're in table view by looking for thead element
        const thead = container.querySelector('thead');
        const headerHeight = thead ? thead.offsetHeight : 0;
        
        // Use header height + some padding, or fallback to 20px for non-table views
        const offset = headerHeight > 0 ? headerHeight + 4 : 20;
        
        const scrollTop =
          container.scrollTop + elementRect.top - containerRect.top - offset;

        container.scrollTo({
          top: scrollTop,
          behavior: "auto",
        });
        return;
      }
    }

    // Fallback: scroll by calculating position (non-virtualized grid)
    // Same row height and column formula as VirtualizedGamesList
    const GAP = 40;
    const rect = container.getBoundingClientRect();
    const dimensionsWidth = rect.width - 40;
    const itemWidth = (coverSize ?? 150) + GAP;
    const rowHeight = (coverSize ?? 150) * 1.5 + GAP;
    const itemsPerRow = Math.max(
      1,
      dimensionsWidth <= 0 ? 1 : Math.floor((dimensionsWidth + GAP) / itemWidth)
    );
    const rowIndex = Math.floor(firstGameIndex / itemsPerRow);
    const scrollPosition = rowIndex * rowHeight;

    container.scrollTo({
      top: scrollPosition,
      behavior: "auto",
    });
  };

  // Don't render if no scroll is needed or no games
  if (!needsScroll || games.length === 0) {
    return null;
  }

  return (
    <div className="home-page-alphabet-container">
      <div className="alphabet-navigator">
        {alphabet.map((letter) => {
          const hasGames = hasGamesForLetter(letter);
          return (
            <button
              key={letter}
              onClick={() => {
                scrollToLetter(letter);
                setSelectedLetter(letter);
                setConfirmedLetter(letter);
              }}
              onFocus={() => {
                setConfirmedLetter((current) =>
                  current && current !== letter ? null : current,
                );
              }}
              onBlur={() => {
                setConfirmedLetter((current) => (current === letter ? null : current));
              }}
              disabled={!hasGames}
              className={[
                "alphabet-button",
                selectedLetter === letter ? "alphabet-button--selected" : "",
                confirmedLetter === letter ? "alphabet-button--confirmed" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-current={selectedLetter === letter ? "true" : undefined}
            >
              {letter}
            </button>
          );
        })}
      </div>
    </div>
  );
}
