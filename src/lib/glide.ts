import type { MouseEvent } from "react";

/** Lasts a little longer the farther it goes, but nobody should have to wait for it. */
export const glideTime = (screens: number) =>
  Math.min(1500, 690 + 110 * Math.abs(screens));

/** Leaves gently, lands softer still, and never rushes in between. */
export const glideEase = (t: number) => {
  const u = 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 1.3);
  return u * u * (3 - 2 * u);
};

const TAKES_OVER = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
let stop: (() => void) | null = null;

/**
 * For links to a place on this page. The browser's own smooth scrolling passes two
 * screens in a tenth of a second on the way to Experience. Any touch of the wheel,
 * screen or keyboard hands the page back to the visitor.
 */
export function glide(event: MouseEvent<HTMLAnchorElement>) {
  const { hash } = event.currentTarget;
  const target = document.getElementById(hash.slice(1));
  const elsewhere =
    event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  if (!target || elsewhere || event.defaultPrevented) return;
  stop?.();
  // Without motion the browser jumps there at once
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  event.preventDefault();

  const from = window.scrollY;
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  // Asked again on the way, since pictures may still load above it
  const goal = () =>
    Math.max(
      0,
      Math.min(
        target.getBoundingClientRect().top + window.scrollY - margin,
        document.documentElement.scrollHeight - window.innerHeight
      )
    );
  const time = glideTime((goal() - from) / window.innerHeight);
  const began = performance.now();
  let frame = 0;
  const finish = () => {
    cancelAnimationFrame(frame);
    TAKES_OVER.forEach((name) => window.removeEventListener(name, finish));
    stop = null;
  };
  const step = () => {
    const t = (performance.now() - began) / time;
    const top = from + (goal() - from) * glideEase(t);
    window.scrollTo({ top, behavior: "instant" });
    if (t < 1) {
      frame = requestAnimationFrame(step);
      return;
    }
    finish();
    // Already there: this keeps the address, the back button and the Tab key right
    window.location.hash = hash;
  };
  TAKES_OVER.forEach((name) =>
    window.addEventListener(name, finish, { passive: true })
  );
  stop = finish;
  frame = requestAnimationFrame(step);
}
