import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function reducedMotionQuery(): MediaQueryList | undefined {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function")
    return undefined;
  return window.matchMedia(QUERY);
}

/**
 * Reads the reduced-motion setting. CSS patterns already guard themselves with
 * `motion-safe:` or a `prefers-reduced-motion: no-preference` block; use this
 * hook only where JavaScript has to decide, such as waiting a frame before a
 * transition or measuring an exit.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => reducedMotionQuery()?.matches ?? false,
  );
  useEffect(() => {
    const query = reducedMotionQuery();
    if (!query) return;
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
