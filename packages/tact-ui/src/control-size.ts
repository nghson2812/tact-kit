/**
 * The one height of a button, a field, and a select: 32px for a desktop mouse,
 * and 44px for a phone or touch. Controls in one row then always align.
 */
export const controlHeight = "min-h-11 md:min-h-8 pointer-coarse:md:min-h-11";

/** Crisp architectural corner for fields and selects (12px). */
export const controlCorner = "rounded-(--radius-control-facing)";

/** Full capsule corner for action buttons and pill controls. */
export const pillCorner = "rounded-full";

/** The block padding of a field. It leaves room for the text at each height. */
export const fieldPadding = "px-3 py-2 md:py-1 pointer-coarse:md:py-2";
