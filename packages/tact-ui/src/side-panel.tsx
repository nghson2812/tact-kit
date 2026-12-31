import type { ComponentProps, ReactNode, Ref } from "react";
import { SheetContent, SheetFooter, SheetHeader } from "./sheet";

// Rightward motion sets only X, so clear the bottom sheet's Y motion at md.
const rightFromMd =
  "overflow-hidden md:top-0 md:left-auto md:max-h-none md:max-w-[calc(100dvw-var(--spacing)*8)] md:rounded-none md:border-t-0 md:border-l md:border-border md:data-[state=open]:[--tw-enter-translate-y:0] md:data-[state=closed]:[--tw-exit-translate-y:0] md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right";

const widths = { normal: "md:w-[calc(var(--spacing)*112)]", wide: "md:w-[40rem]" };

/**
 * The frame of a detail panel: a bottom sheet on phones, a right panel from md.
 * The title area and the bottom area stay in place, and only the body scrolls.
 * The caller supplies the Sheet, and puts a SheetTitle in the header.
 */
export function SidePanel({ width = "normal", flush = false, header, children, actions, note, alert, bodyRef, busy, ...described }: {
  /** 28rem or 40rem from md. */
  width?: keyof typeof widths;
  /** Let full-width body blocks supply their own gutters. Other areas keep the frame gutter. */
  flush?: boolean;
  header: ReactNode;
  children: ReactNode;
  /** Buttons at the bottom right. A full-width line above them can explain them. */
  actions?: ReactNode;
  /** A quiet line at the bottom left, for a panel without buttons. */
  note?: string;
  /** A failed change. It stays above the bottom line. */
  alert?: ReactNode;
  bodyRef?: Ref<HTMLDivElement>;
  busy?: boolean;
  [data: `data-${string}`]: string | undefined;
} & Pick<ComponentProps<typeof SheetContent>, "aria-describedby">) {
  return (
    <SheetContent side="bottom" data-side-panel={width} className={`${rightFromMd} ${widths[width]}${flush ? " gap-0 bg-card px-4 pt-4 pb-[calc(var(--spacing)*4+env(safe-area-inset-bottom))] md:p-5" : ""}`} {...described}>
      <SheetHeader className="shrink-0 border-b border-border pb-3">{header}</SheetHeader>
      {/* The inner space keeps the focus ring of a control at the edge of the scroll area. */}
      <div
        ref={bodyRef}
        data-slot="side-panel-body"
        aria-busy={busy}
        className={flush
          ? "-mx-4 -my-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-0 py-1 md:-mx-5 [&>*]:shrink-0"
          : "-mx-2 -my-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-2 py-1 [&>*]:shrink-0"}
      >
        {children}
      </div>
      {alert ? (flush ? <div className="shrink-0 py-2">{alert}</div> : alert) : null}
      {actions && <SheetFooter className="shrink-0 border-t border-border pt-3">{actions}</SheetFooter>}
      {note && <p className="m-0 shrink-0 border-t border-border pt-3 type-caption text-muted-foreground">{note}</p>}
    </SheetContent>
  );
}
