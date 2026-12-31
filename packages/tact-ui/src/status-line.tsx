import NumberFlow from "@number-flow/react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

export type StatusTone = "success" | "warning" | "destructive" | "primary" | "neutral";

const pip: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
  primary: "bg-primary",
  neutral: "bg-muted-foreground",
};

/**
 * A number that rolls only when its value changes. First load and identical
 * refreshes show no motion. Respects prefers-reduced-motion.
 */
export function RollingNumber({
  value,
  locales = "en-US",
  format,
}: {
  value: number;
  locales?: ComponentProps<typeof NumberFlow>["locales"];
  format?: ComponentProps<typeof NumberFlow>["format"];
}) {
  return <NumberFlow value={value} locales={locales} format={format} />;
}

/**
 * Full-width telemetry band. Children are StatusCell items separated by 1px
 * hairlines and framed with the shared Floating Studio surface corner.
 */
export function StatusLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      data-slot="status-line"
      className="tact-telemetry-band m-0 flex list-none flex-wrap gap-px overflow-hidden rounded-(--radius-surface-facing) bg-border p-0"
    >
      {children}
    </ul>
  );
}

/** One telemetry cell: round signal dot, quiet label, and tabular value. */
export function StatusCell({
  label,
  tone = "neutral",
  order,
  children,
}: {
  label: string;
  tone?: StatusTone;
  /** Position in the band using CSS flex order. */
  order: number;
  children: ReactNode;
}) {
  return (
    <li
      style={{ order }}
      data-tone={tone}
      className="flex min-w-0 flex-[1_1_11rem] flex-col justify-between gap-2.5 bg-card/85 px-4 py-4 backdrop-blur-md md:px-5 md:py-5"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", pip[tone])} />
        <span className="type-eyebrow truncate text-muted-foreground">{label}</span>
      </span>
      <span className="status-cell-value type-figure text-foreground tabular-nums [overflow-wrap:anywhere]">
        {children}
      </span>
    </li>
  );
}
