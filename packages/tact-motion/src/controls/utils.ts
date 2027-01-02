"use client";
/** Shared DOM, ref, event, and state helpers for controls. */
import * as React from "react";

/** Use layout effects in the browser and passive effects during SSR. */
export const useIsomorphicLayoutEffect: typeof React.useLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

/** Assign one DOM node to several refs, including function refs and mutable ref objects. */
export function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined | null>): React.RefCallback<T> {
  return (node: T | null) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === "function") {
        ref(node);
      } else {
        (ref as { current: T | null }).current = node;
      }
    }
  };
}

/** Run the caller handler first, then the internal handler. */
export function composeHandlers<E>(caller?: (e: E) => void, internal?: (e: E) => void): (e: E) => void {
  return (e: E) => {
    caller?.(e);
    internal?.(e);
  };
}

/** Run both handlers, optionally skipping the internal one when the caller called preventDefault. */
export function composeEventHandlers<E>(
  caller?: (e: E) => void,
  internal?: (e: E) => void,
  checkDefaultPrevented = false,
): (e: E) => void {
  return (e: E) => {
    caller?.(e);
    const event = e as unknown as { defaultPrevented?: boolean } | null;
    if (checkDefaultPrevented && event?.defaultPrevented) return;
    internal?.(e);
  };
}

/** Apply the inert attribute and property without relying on React 18 DOM support. */
export function setInert(el: HTMLElement | null, inert: boolean): void {
  if (!el) return;
  if (inert) {
    el.setAttribute("inert", "");
  } else {
    el.removeAttribute("inert");
  }
  (el as HTMLElement & { inert?: boolean }).inert = inert;
}

/** Ref callback that keeps an element's inert state in sync with a boolean prop. */
export function useInertRef<T extends HTMLElement>(inert: boolean): React.RefCallback<T> {
  const node = React.useRef<T | null>(null);
  const inertRef = React.useRef(inert);

  const ref = React.useCallback<React.RefCallback<T>>((el) => {
    node.current = el;
    setInert(el, inertRef.current);
  }, []);

  useIsomorphicLayoutEffect(() => {
    inertRef.current = inert;
    setInert(node.current, inert);
  }, [inert]);

  return ref;
}

let cachedSegmenter: Intl.Segmenter | null | undefined;

function getGraphemeSegmenter(): Intl.Segmenter | null {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") {
    cachedSegmenter = null;
    return null;
  }
  try {
    cachedSegmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  } catch {
    cachedSegmenter = null;
  }
  return cachedSegmenter;
}

/** Split text into user-perceived characters without breaking combined marks or ZWJ emoji. */
export function segmentGraphemes(text: string): string[] {
  if (!text) return [];
  const segmenter = getGraphemeSegmenter();
  if (!segmenter) return Array.from(text);
  const segments: string[] = [];
  for (const { segment } of segmenter.segment(text)) segments.push(segment);
  return segments;
}

export interface ControllableStateOptions<T> {
  value?: T;
  defaultValue: T;
  onChange?: (value: T) => void;
}

/** Manage optional controlled state with a stable setter for React 18 and 19. */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: ControllableStateOptions<T>): [T, (next: T) => void] {
  const [uncontrolled, setUncontrolled] = React.useState<T>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? (value as T) : uncontrolled;

  const currentRef = React.useRef(current);
  const controlledRef = React.useRef(controlled);
  const onChangeRef = React.useRef(onChange);

  useIsomorphicLayoutEffect(() => {
    currentRef.current = current;
    controlledRef.current = controlled;
    onChangeRef.current = onChange;
  });

  const setValue = React.useCallback((next: T) => {
    if (Object.is(currentRef.current, next)) return;
    if (!controlledRef.current) {
      currentRef.current = next;
      setUncontrolled(next);
    }
    onChangeRef.current?.(next);
  }, []);

  return [current, setValue];
}
