// The one status badge of the app. Each color has one meaning, and every status
// uses it (design/DESIGN_SYSTEM.md, section 7.8). Offices keep their own words.
import type * as React from "react";
import type { IconProps } from "@phosphor-icons/react";
import { Badge } from "./badge";

/**
 * warning (orange): needs the owner, or needs care.
 * error (red): failed, urgent, or late.
 * new (blue): new, or on its way.
 * success (green): good, or finished.
 * neutral (gray): nothing to do.
 */
export type StatusMeaning = "warning" | "error" | "new" | "success" | "neutral";

export type StatusDotState = {
  phase: "idle" | "working" | "done" | "error" | "active";
  meaning: StatusMeaning;
};

const meaningPhase: Record<StatusMeaning, StatusDotState["phase"]> = {
  warning: "active",
  error: "error",
  new: "working",
  success: "done",
  neutral: "idle",
};

/** A status: one meaning, a signal dot, and a word. Never color alone. */
export function StatusBadge({
  meaning,
  icon,
  showIcon = false,
  renderDot,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Badge>, "variant"> & {
  meaning: StatusMeaning;
  /** Accepted from callers, but not shown. The badge has a dot only. */
  icon?: React.ComponentType<IconProps>;
  /** Accepted from callers, but not shown. The badge has a dot only. */
  showIcon?: boolean;
  /** Optional state-driven dot slot (for example, a @tact-kit/motion DotIndicator). */
  renderDot?: (state: StatusDotState) => React.ReactNode;
}) {
  void icon;
  void showIcon;
  return (
    <Badge variant={meaning} {...props}>
      {renderDot ? (
        <span className="inline-flex shrink-0 items-center">
          {renderDot({ phase: meaningPhase[meaning], meaning })}
        </span>
      ) : (
        <span data-slot="status-dot" data-tone={meaning} aria-hidden="true" className="tact-status-pip" />
      )}
      {children}
    </Badge>
  );
}
