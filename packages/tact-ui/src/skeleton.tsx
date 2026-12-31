import * as React from "react";
import { cn } from "./cn";

/**
 * A loading shape. Match the size of the content that will replace it. The
 * opacity pulse is 1.6s and stops under reduced motion, which leaves the shape
 * still and visible.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn("motion-skeleton rounded-(--radius-small-facing) bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };
