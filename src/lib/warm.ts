/** Someone who asked their browser to save data gets pictures only as they come into view. */
const savesData = () =>
  Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

/**
 * Lazy pictures wait until they are close, and then a visitor sees the empty stage first.
 * Once the page has loaded, nothing is held up any more by fetching them ahead.
 * Returns a function that calls it off.
 */
export function loadLazyPictures() {
  if (savesData()) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = () => {
    // A moment for the lake, which is drawn about now
    timer = setTimeout(() => {
      document
        .querySelectorAll<HTMLImageElement>('img[loading="lazy"]')
        .forEach((picture) => (picture.loading = "eager"));
    }, 300);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  return () => {
    clearTimeout(timer);
    window.removeEventListener("load", start);
  };
}

/** Fetches pictures that are not on the page yet, once `near` is within a screen of view. */
export function fetchWhenNear(near: Element, pictures: { src: string; srcSet: string; sizes: string }[]) {
  if (savesData()) return () => {};
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      for (const { src, srcSet, sizes } of pictures) {
        const picture = new Image();
        // After whatever is on the screen
        picture.fetchPriority = "low";
        // Sizes first, or the browser may choose a copy before it knows how wide it is
        picture.sizes = sizes;
        picture.srcset = srcSet;
        picture.src = src;
      }
    },
    { rootMargin: "100% 0px" }
  );
  observer.observe(near);
  return () => observer.disconnect();
}
