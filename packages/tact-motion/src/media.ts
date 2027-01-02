"use client";
import { useEffect, useState } from "react";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const FINE_POINTER_QUERY = "(pointer: fine)";

function readMedia(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(query).matches;
}

function readReducedMotion(): boolean {
  if (readMedia(REDUCED_QUERY)) return true;
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  if (!root) return false;
  return root.dataset?.motion === "reduced" || root.getAttribute?.("data-motion") === "reduced";
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const update = () => setReduced(readReducedMotion());
    update();
    const cleanups: Array<() => void> = [];

    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      const mq = window.matchMedia(REDUCED_QUERY);
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", update);
        cleanups.push(() => mq.removeEventListener("change", update));
      } else if (typeof mq.addListener === "function") {
        mq.addListener(update);
        cleanups.push(() => mq.removeListener(update));
      }
    }

    if (
      typeof document !== "undefined" &&
      document.documentElement &&
      typeof MutationObserver !== "undefined"
    ) {
      const observer = new MutationObserver(update);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
      cleanups.push(() => observer.disconnect());
    }

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, []);
  return reduced;
}

export function isFinePointer(): boolean {
  return readMedia(FINE_POINTER_QUERY);
}
