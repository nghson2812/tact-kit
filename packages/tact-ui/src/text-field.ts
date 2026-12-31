import { controlCorner, controlHeight, fieldPadding } from "./control-size";

/** One architectural look for Input and Textarea across all offices. */
export const textFieldLook =
  `type-body ${controlHeight} ${controlCorner} ${fieldPadding} w-full min-w-0 border border-input bg-card text-foreground placeholder:text-muted-foreground transition-[border-color,outline-color] duration-fast ease-standard focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive`;

/** The large writing area of the Notes editor. Pass it as `Textarea`'s `size`. */
export const textAreaEditorLook = "min-h-48";
