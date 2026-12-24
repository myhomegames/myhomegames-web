import { afterEach, describe, expect, it, vi } from "vitest";
import {
  coverAlphabetLetter,
  coverIntersectsScrollViewport,
  resolveCoverFocusInViewport,
} from "./tvCoverViewport";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function mockBox(
  el: HTMLElement,
  box: { top: number; left: number; width: number; height: number },
): void {
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue({
    top: box.top,
    left: box.left,
    right: box.left + box.width,
    bottom: box.top + box.height,
    width: box.width,
    height: box.height,
    x: box.left,
    y: box.top,
    toJSON: () => ({}),
  } as DOMRect);
}

function makeScrollParent(): HTMLDivElement {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  Object.defineProperty(parent, "clientHeight", { value: 200, configurable: true });
  Object.defineProperty(parent, "scrollHeight", { value: 800, configurable: true });
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () => ({ overflowY: "auto", overflowX: "hidden" }) as CSSStyleDeclaration,
  );
  mockBox(parent, { top: 0, left: 0, width: 300, height: 200 });
  return parent;
}

function makeCover(
  parent: HTMLElement,
  box: { top: number; left: number; width: number; height: number },
): HTMLButtonElement {
  const cover = document.createElement("button");
  cover.className = "games-list-cover";
  parent.appendChild(cover);
  mockBox(cover, box);
  return cover;
}

describe("coverIntersectsScrollViewport", () => {
  it("rejects a mounted overscan cover above the scrollport", () => {
    const parent = makeScrollParent();
    const cover = makeCover(parent, { top: -160, left: 0, width: 120, height: 140 });
    expect(coverIntersectsScrollViewport(cover)).toBe(false);
  });

  it("accepts a cover inside the scrollport", () => {
    const parent = makeScrollParent();
    const cover = makeCover(parent, { top: 20, left: 0, width: 120, height: 140 });
    expect(coverIntersectsScrollViewport(cover)).toBe(true);
  });
});

describe("resolveCoverFocusInViewport", () => {
  it("keeps the previous cover when it is still on screen", () => {
    const parent = makeScrollParent();
    const first = makeCover(parent, { top: 10, left: 0, width: 120, height: 80 });
    const previous = makeCover(parent, { top: 100, left: 0, width: 120, height: 80 });
    expect(resolveCoverFocusInViewport([first, previous], previous)).toBe(previous);
  });

  it("does not restore an off-screen cover after the list jumped", () => {
    const parent = makeScrollParent();
    const overscan = makeCover(parent, { top: -90, left: 0, width: 120, height: 80 });
    const visible = makeCover(parent, { top: 16, left: 0, width: 120, height: 80 });
    const previous = makeCover(parent, { top: -400, left: 0, width: 120, height: 80 });
    expect(resolveCoverFocusInViewport([overscan, visible], previous)).toBe(visible);
  });

  it("lands on the first visible cover of the selected letter", () => {
    const parent = makeScrollParent();
    const previousLetter = makeCover(parent, { top: 16, left: 0, width: 120, height: 80 });
    previousLetter.textContent = "Lure of the Temptress";
    const selected = makeCover(parent, { top: 16, left: 130, width: 120, height: 80 });
    selected.textContent = "M.A.C.H. 3";
    expect(coverAlphabetLetter(selected)).toBe("M");
    expect(resolveCoverFocusInViewport([previousLetter, selected], null, "M")).toBe(selected);
  });
});
