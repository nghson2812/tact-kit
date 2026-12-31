import { useId, type ComponentProps, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { ListRow } from "./layout";
import { Button } from "./button";
import { cn } from "./cn";
import { uiStrings } from "./strings";

/**
 * One row of a `List` that opens its detail in place. The whole row is one
 * button, so it holds no other control: every action lives in the detail.
 *
 * Each line has one job, at every width. The top line holds a label on the left
 * and one short value on the right. Then come the title, and one line of detail
 * text. A closed row cuts only the detail text; an open row shows it in full.
 */
export function ExpandableRow({ open, onToggle, icon, label, value, title, detail, outside = false, outsideLabel = uiStrings.outside, children, className, ...props }: {
  open: boolean;
  onToggle: () => void;
  icon?: ReactNode;
  /** The left side of the top line: where the record comes from, and its state. */
  label: ReactNode;
  /** The right side of the top line: an age, a date, or an amount. */
  value?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  /** True when other people wrote the text of this row. */
  outside?: boolean;
  /** Screen-reader prefix when `outside` is true. */
  outsideLabel?: string;
  /** The detail that opens below the row. It is not in the page while closed. */
  children: ReactNode;
} & Omit<ComponentProps<typeof ListRow>, "title" | "leading" | "meta" | "trailing" | "children" | "onToggle">) {
  const panelId = useId();
  return (
    <ListRow
      data-slot="expandable-row"
      data-state={open ? "open" : "closed"}
      className={cn("p-0 md:p-0 [&>.ui-row-content]:gap-0", className)}
      {...props}
    >
      <Button
        type="button"
        variant="row"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={onToggle}
        className={cn(
          "ui-expand-trigger gap-stack-md px-3 py-3 md:px-4 md:py-3 focus-visible:outline-offset-[-2px]",
          // The list clips its edges. Follow the outer corners with the keyboard outline.
          "focus-visible:rounded-(--radius-surface-facing) aria-expanded:focus-visible:rounded-b-none",
          "[.ui-list-row:not(:first-child)_&:focus-visible]:rounded-t-none [.ui-list-row:not(:last-child)_&:focus-visible]:rounded-b-none",
        )}
      >
        {icon && (
          <span
            data-slot="expandable-row-icon"
            aria-hidden="true"
            className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-(--radius-control-facing) border transition-colors duration-base [&_svg]:size-icon-md"
          >
            {icon}
          </span>
        )}
        <span className={cn("flex min-w-0 flex-1 flex-col gap-0.5", outside && "outside-excerpt")}>
          <span data-slot="expandable-row-top" className="flex min-w-0 items-start justify-between gap-2 type-tag text-muted-foreground">
            {/* Let a status badge keep its width. A full timestamp can wrap beside it. */}
            <span className="flex-1 [overflow-wrap:anywhere]">
              {outside && <span className="sr-only">{outsideLabel}: </span>}
              {label}
            </span>
            <span className="inline-flex min-w-0 items-start gap-2 text-right tabular-nums [overflow-wrap:anywhere]">
              {value}
              <CaretDown
                aria-hidden="true"
                className={cn("size-icon-sm shrink-0 transition-transform duration-base ease-standard motion-reduce:transition-none", open && "rotate-180")}
              />
            </span>
          </span>
          <span className="text-base font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]">{title}</span>
          {detail && (
            <span
              className={cn(
                "type-caption text-muted-foreground",
                // Detail text can hold several lines. A closed row shows one.
                open ? "whitespace-pre-line [overflow-wrap:anywhere]" : "truncate",
              )}
            >
              {detail}
            </span>
          )}
        </span>
      </Button>
      {open && (
        <div
          id={panelId}
          className={cn("ui-expand-detail flex min-w-0 flex-col gap-stack-sm border-t border-border p-3 md:px-4 *:m-0", icon && "md:pl-16")}
        >
          {children}
        </div>
      )}
    </ListRow>
  );
}

/**
 * The actions of one record: two buttons at most, then one link to the source.
 * Put the main answer first. On a phone the buttons share the width equally,
 * and the link takes the line below.
 */
export function RowActions({ children, link }: {
  /** One or two buttons. Leave it out for a record that needs no answer. */
  children?: ReactNode;
  /** One `TextLink` to the page that owns the record. */
  link?: ReactNode;
}) {
  if (!children && !link) return null;
  return (
    <div data-slot="row-actions" className="flex flex-col gap-x-stack-md gap-y-stack-sm md:flex-row md:items-center md:justify-between">
      {children && <div className="grid auto-cols-fr grid-flow-col gap-stack-sm md:flex">{children}</div>}
      {link && <div className="md:ml-auto">{link}</div>}
    </div>
  );
}
