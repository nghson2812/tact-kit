import type { ComponentProps, ReactNode } from "react";
import { CheckCircle, Clock, Info, Warning, XCircle } from "@phosphor-icons/react";
import { LoadingIcon } from "./loading-icon";
import { cn } from "./cn";

const tones = {
  info: { fill: "bg-info-muted", color: "text-info", Icon: Info },
  success: { fill: "bg-success-muted", color: "text-success", Icon: CheckCircle },
  warning: { fill: "bg-warning-muted", color: "text-warning", Icon: Warning },
  error: { fill: "bg-destructive-muted", color: "text-destructive", Icon: XCircle },
  working: { fill: "bg-muted", color: "text-primary", Icon: null },
  waiting: { fill: "bg-muted", color: "text-muted-foreground", Icon: Clock },
};

const tonePhase = {
  info: "idle",
  success: "done",
  warning: "active",
  error: "error",
  working: "working",
  waiting: "idle",
} as const;

export type NoticeLeadingState = {
  phase: (typeof tonePhase)[keyof typeof tonePhase];
  tone: keyof typeof tones;
};

/**
 * The one message box. The tone sets the fill and the icon color; the text stays
 * the foreground color. The caller owns the live region: pass `role` or
 * `aria-live`, or put the notice inside a mounted region and pass neither.
 */
export function Notice({ tone, title, action, renderLeading, children, className, ...props }: Omit<ComponentProps<"div">, "title"> & {
  tone: keyof typeof tones;
  title?: ReactNode;
  action?: ReactNode;
  /** Optional state-driven leading slot (for example, a @tact-kit/motion DotIndicator). */
  renderLeading?: (state: NoticeLeadingState) => ReactNode;
}) {
  const { fill, color, Icon } = tones[tone];
  const leading = renderLeading ? (
    <span className={cn("shrink-0 inline-flex items-center", title && "mt-0.5")}>
      {renderLeading({ phase: tonePhase[tone], tone })}
    </span>
  ) : Icon ? (
    <Icon size={16} aria-hidden="true" className={cn("shrink-0", title && "mt-0.5", color)} />
  ) : (
    <LoadingIcon className={cn(title && "mt-0.5", color)} />
  );
  return (
    <div
      data-slot="notice"
      data-tone={tone}
      className={cn(
        "flex min-w-0 flex-wrap gap-2 rounded-(--radius-control-facing) border border-border px-3 py-2.5 text-foreground [overflow-wrap:anywhere]",
        title ? "items-start" : "items-center",
        fill,
        className,
      )}
      {...props}
    >
      {leading}
      <div className={cn("min-w-0 type-body [&>p]:m-0 [&>p+p]:mt-1", action ? "flex-[1_1_min(14rem,calc(100%-1.5rem))]" : "flex-1")}>
        {title && <p className="type-label">{title}</p>}
        {children}
      </div>
      {action && <div className="ml-auto flex">{action}</div>}
    </div>
  );
}
