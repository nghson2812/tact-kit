import * as React from "react";
import { Button } from "./button";
import { cn } from "./cn";

/** One quiet action at the right edge of a text field. Pass it as `Input`'s `action`. */
export function InputAction({ label, width = "icon", className, ...props }: Omit<React.ComponentProps<typeof Button>, "variant" | "aria-label"> & {
  /** The action name for assistive technology. It repeats the visible words. */
  label: string;
  /** "label" shows words in the action, with a hairline between the text and the action. */
  width?: "icon" | "label";
}) {
  return <Button {...props} type="button" variant="ghost" aria-label={label} className={cn(
    "absolute inset-y-0 right-0 rounded-l-none text-primary [&>svg]:shrink-0",
    width === "label"
      ? "whitespace-nowrap px-4 before:absolute before:inset-y-3 before:left-0 md:before:inset-y-2 pointer-coarse:md:before:inset-y-3 before:w-px before:bg-border"
      : "w-12 px-0",
    className,
  )} />;
}
