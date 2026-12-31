// Editorial metric pair: quiet monospace coordinate on top, sculpted Fraunces
// or tabular figure beneath. No nested box of its own.
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

/** The group. The caller picks the columns with a `grid-cols-*` class. */
export function StatGroup({ className, ...props }: ComponentProps<"dl">) {
  return <dl data-slot="stat-group" className={cn("m-0 grid grid-cols-2 gap-x-6 gap-y-3", className)} {...props} />;
}

/**
 * Label on top, sculpted figure below, note last.
 */
export function Stat({ label, value, note, size = "sm", color, className, valueClassName, ...data }: {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  size?: "sm" | "lg";
  color?: string;
  className?: string;
  /** For a value that is a word, not a number. */
  valueClassName?: string;
  [data: `data-${string}`]: string | undefined;
}) {
  return (
    <div data-slot="stat" className={cn("flex min-w-0 flex-col gap-1", className)} {...data}>
      <dt className="flex min-w-0 items-center gap-1.5 type-eyebrow text-muted-foreground">
        {color && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: color }} />}
        {label}
      </dt>
      <dd className={cn("m-0 tabular-nums [overflow-wrap:anywhere]", size === "lg" ? "type-figure" : "type-heading", valueClassName)}>{value}</dd>
      {note && <dd className="m-0 type-caption tabular-nums text-muted-foreground">{note}</dd>}
    </div>
  );
}
