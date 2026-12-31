import * as React from "react";
import { Button } from "./button";
import { cn } from "./cn";

/**
 * One square architectural icon button: 44px for touch, 32px for desktop mouse.
 * Accessible name comes from `aria-label` or `title`.
 */
export function IconButton({
  className,
  variant = "ghost",
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant={variant}
      className={cn(
        "size-11 md:size-8 pointer-coarse:md:size-11 shrink-0 p-0",
        className,
      )}
      {...props}
      data-icon-only=""
    />
  );
}
