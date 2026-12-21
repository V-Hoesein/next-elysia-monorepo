"use client";

import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";
import { useSyncExternalStore } from "react";

const media = "(prefers-reduced-motion: reduce)";
function subscribe(callback: () => void) {
  const query = window.matchMedia(media);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
const options = { autoRaf: true, anchors: true, allowNestedScroll: true, syncTouch: false };

// Mount once on a presentational page that scrolls through the window.
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(media).matches, () => true);
  return reduced ? children : <ReactLenis root options={options}>{children}</ReactLenis>;
}
