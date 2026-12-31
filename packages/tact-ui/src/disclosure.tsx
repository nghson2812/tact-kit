import { useId, useState, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { cn } from "./cn";

export type DisclosureLeadingState = {
  open: boolean;
  phase: "idle" | "active";
};

type DisclosureProps = {
  /** The always-visible row that opens and closes the panel. */
  summary: ReactNode;
  children: ReactNode;
  /** Uncontrolled starting state. Ignored when `open` is passed. */
  defaultOpen?: boolean;
  /** Controlled open state. Omit it to let the disclosure hold its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  /** Optional state-driven leading slot (for example, a @tact-kit/motion DotIndicator). */
  renderLeading?: (state: DisclosureLeadingState) => ReactNode;
  /** Wraps the row in a heading, so a section toggle stays in the heading outline. */
  headingLevel?: "h2" | "h3";
  /**
   * Aligns the trigger label with the content beside it, for a disclosure that
   * sits inside a row or a section rather than on a surface of its own. The
   * label lands on the same left edge as the surrounding text; the hover
   * surface still reaches 12px past it.
   */
  flush?: boolean;
};

/**
 * A disclosure that opens and closes by its content height in --duration-base.
 * The panel is a grid row of 0fr to 1fr, so nothing is measured and the content
 * below never jumps. Closed content is inert, so it stays out of the tab order.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
  renderLeading,
  headingLevel: Heading,
  flush = false,
}: DisclosureProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen);
  const shown = open ?? uncontrolled;
  const panelId = useId();
  const set = (next: boolean) => {
    if (open === undefined) setUncontrolled(next);
    onOpenChange?.(next);
  };
  const row = (
    <button
      type="button"
      aria-expanded={shown}
      aria-controls={panelId}
      onClick={() => set(!shown)}
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-stack-md rounded-(--radius-control-facing) text-left type-label transition-[background-color,color] duration-fast ease-standard hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        // A flush row pulls its hover surface out by its own padding, so the
        // label sits on the content edge of the row that holds it.
        flush ? "-mx-3 px-3" : "px-3",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {renderLeading && (
          <span className="inline-flex shrink-0 items-center">
            {renderLeading({ open: shown, phase: shown ? "active" : "idle" })}
          </span>
        )}
        <span className="min-w-0">{summary}</span>
      </span>
      <CaretDown
        aria-hidden="true"
        data-open={shown}
        className="size-icon-md shrink-0 text-muted-foreground transition-transform duration-fast ease-standard data-[open=true]:rotate-180 motion-reduce:transition-none"
      />
    </button>
  );
  return (
    <div data-slot="disclosure" className={cn("min-w-0", className)}>
      {Heading ? <Heading className="m-0">{row}</Heading> : row}
      <div
        id={panelId}
        data-state={shown ? "open" : "closed"}
        className="motion-disclosure"
        inert={!shown}
      >
        <div className={shown ? "pt-stack-sm" : undefined}>{children}</div>
      </div>
    </div>
  );
}
