import type { ComponentProps } from "react";
import { Warning } from "@phosphor-icons/react";
import { cn } from "./cn";

/**
 * The one line for a failed action or an invalid form value. A failed load uses
 * `Notice`. The caller owns the live region: pass `role` when the line must be
 * announced.
 */
export function ErrorLine({ children, className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="error-line"
      className={cn("type-caption flex items-center gap-stack-sm text-destructive [overflow-wrap:anywhere]", className)}
      {...props}
    >
      <Warning aria-hidden="true" className="size-icon-sm shrink-0" />
      {children}
    </p>
  );
}
