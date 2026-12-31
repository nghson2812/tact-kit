import type { ReactNode } from "react";
import { cn } from "./cn";

export interface Fact {
  label: string;
  value: ReactNode;
  /** A long text. It goes on its own line below its label. */
  long?: boolean;
  /** A 32px avatar or icon at the left of the label and its value. The fact fills the row. */
  lead?: ReactNode;
}

/** Labels with their values, for the details of one record. The value sits next to its label. */
export function FactList({ facts, className }: { facts: Fact[]; className?: string }) {
  return (
    <dl data-slot="fact-list" className={cn("m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3", className)}>
      {facts.map(({ label, value, long, lead }, index) => (
        <div key={`${index}-${label}`} className={lead ? "relative col-span-2 flex min-h-9 min-w-0 flex-col justify-center pl-11" : long ? "col-span-2 flex min-w-0 flex-col gap-1" : "contents"}>
          <dt className="m-0 type-label text-muted-foreground">{lead && <span className="absolute top-0.5 left-0 inline-flex">{lead}</span>}{label}</dt>
          <dd className={cn("m-0 type-body tabular-nums [overflow-wrap:anywhere]", long && "whitespace-pre-wrap")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
