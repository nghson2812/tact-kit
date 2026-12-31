import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-normal whitespace-nowrap [&_svg]:size-icon-sm [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        neutral: "border-border bg-secondary text-secondary-foreground",
        new: "border-primary/40 bg-brand-muted text-brand-muted-foreground",
        success: "border-border bg-card text-foreground [&_svg]:text-success",
        warning: "border-border bg-card text-foreground [&_svg]:text-warning",
        error: "border-border bg-card text-foreground [&_svg]:text-destructive",
        info: "border-border bg-card text-foreground [&_svg]:text-info",
        outside: "border-outside-border bg-transparent text-outside",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

/**
 * Pill badge. A status badge includes a dot and a word, never color alone.
 * A badge is not a button.
 */
function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
