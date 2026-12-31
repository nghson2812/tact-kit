/*
 * Cohesive Letterpress Detent motion for overlays and drawers.
 * Reads Radix data-state attributes; reduced-motion collapses transitions cleanly.
 */

/** Scrim: fade in with the sheet, fade out briskly. */
export const scrimMotion =
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-slow data-[state=open]:ease-enter data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-fast data-[state=closed]:ease-exit motion-reduce:animate-none";

/** Centered dialog & command palette: crisp 6px editorial rise with damped settle. */
export const dialogMotion =
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2 data-[state=open]:duration-base data-[state=open]:ease-enter data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:slide-out-to-bottom-1 data-[state=closed]:duration-fast data-[state=closed]:ease-exit motion-reduce:animate-none";

/** Bottom sheet on phone, centered editorial dialog from md. */
export const responsiveDialogMotion =
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom data-[state=open]:duration-slow data-[state=open]:ease-enter data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom data-[state=closed]:duration-fast data-[state=closed]:ease-exit md:data-[state=open]:zoom-in-95 md:data-[state=open]:slide-in-from-bottom-2 md:data-[state=closed]:zoom-out-95 md:data-[state=closed]:slide-out-to-bottom-1 motion-reduce:animate-none";

/** Floating proof sheet panel: soft border on phone and centered dialog from md. */
export const responsivePanel =
  "fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-(--radius-surface-facing) border-t border-border bg-popover text-popover-foreground shadow-float md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-h-[calc(100dvh-4rem)] md:w-full md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-(--radius-surface-facing) md:border md:border-border";

/** Menus, popovers, and tooltips: short crisp fade away from trigger. */
export const popMotion =
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:duration-fast data-[state=open]:ease-enter data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:duration-fast data-[state=closed]:ease-exit data-[side=top]:slide-in-from-bottom-1 data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 motion-reduce:animate-none";

/** Floating proof surface for menus, popovers, dialogs, and sheets. */
export const floatSurface =
  "z-50 border border-border bg-popover text-popover-foreground shadow-float";

/** The 44px corner close button used by Dialog and Sheet. */
export const cornerCloseButton =
  "absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-(--radius-small-facing) text-muted-foreground transition-[background-color,color] duration-fast ease-standard hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
