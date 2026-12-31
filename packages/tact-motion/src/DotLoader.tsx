/**
 * Spring-driven loading indicator that replaces spinning rings on key actions.
 * Glances while `phase === "working"`, bounces `done` on completion, or winces `error`.
 */
import type { TactState } from "./contract.ts";
import { DotIndicator, type DotIndicatorProps } from "./DotIndicator.tsx";

export interface DotLoaderProps extends Omit<DotIndicatorProps, "state"> {
  state?: TactState;
  /** Accessible label for screen readers when rendered standalone. */
  label?: string;
}

export function DotLoader({
  state = { phase: "working" },
  size = 24,
  label,
  className,
  ...props
}: DotLoaderProps) {
  return (
    <span
      className={className ? `tm-inline-dot ${className}` : "tm-inline-dot"}
      role={label ? "status" : undefined}
      aria-label={label}
    >
      <DotIndicator
        size={size}
        state={state}
        semanticColor={state.phase === "error" || state.phase === "done"}
        {...props}
      />
    </span>
  );
}
