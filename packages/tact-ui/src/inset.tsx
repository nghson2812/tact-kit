import type { ComponentProps } from "react";
import { cn } from "./cn";

/** Tonal archival proof inset inside a panel or sheet. */
export function Inset({ as: Tag = "div", className, ...props }: ComponentProps<"div"> & { as?: "div" | "section" }) {
  return <Tag data-slot="inset" className={cn("flex min-w-0 flex-col gap-stack-md rounded-(--radius-control-facing) border border-border bg-muted/75 p-3.5", className)} {...props} />;
}

/**
 * Raw technical text, such as an error detail or a call record. It wraps, and a
 * long text scrolls inside the box.
 */
export function TechnicalText({ label, className, ...props }: ComponentProps<"pre"> & { label: string }) {
  return (
    <pre
      data-slot="technical-text"
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("m-0 max-h-80 min-w-0 overflow-y-auto rounded-(--radius-control-facing) border border-border bg-muted/80 p-3.5 type-mono whitespace-pre-wrap text-foreground [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", className)}
      {...props}
    />
  );
}
