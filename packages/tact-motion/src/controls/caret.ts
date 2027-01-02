"use client";

const ruler =
  typeof window === "undefined" || typeof document === "undefined" || typeof document.createElement !== "function"
    ? null
    : document.createElement("canvas")?.getContext?.("2d") ?? null;

/** How far the caret is from the start of the words, in screen pixels. */
export function caretX(input: HTMLInputElement) {
  if (!ruler || typeof getComputedStyle !== "function") return 0;
  ruler.font = getComputedStyle(input).font;
  let at = input.value.length;
  // An email or a number field does not tell where its caret is.
  try {
    at = input.selectionStart ?? at;
  } catch {}
  return ruler.measureText(input.value.slice(0, at)).width - input.scrollLeft;
}
