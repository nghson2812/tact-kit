/**
 * Tactile action button (Refresh, Sync, Retry, Save, Load More) pairing
 * `TactPress` whole-button spring rebound with a live `DotIndicator`.
 */
import type { ComponentProps, ReactNode } from "react";
import type { TactState } from "./contract.ts";
import { useDirectorTone } from "./director.tsx";
import { DotIndicator } from "./DotIndicator.tsx";
import type { CompanionTone } from "./moods.ts";
import { TactPress } from "./TactPress.tsx";

export interface DotActionButtonProps extends Omit<ComponentProps<"button">, "children"> {
  state?: TactState;
  label: ReactNode;
  workingLabel?: ReactNode;
  doneLabel?: ReactNode;
  errorLabel?: ReactNode;
  tone?: CompanionTone;
  size?: "compact" | "default";
  reducedMotion?: boolean;
}

export function DotActionButton({
  state = { phase: "idle" },
  label,
  workingLabel,
  doneLabel,
  errorLabel,
  tone: toneProp,
  size = "default",
  disabled,
  className,
  reducedMotion,
  type = "button",
  ...props
}: DotActionButtonProps) {
  const tone = useDirectorTone(toneProp ?? "calm");
  const phase = state.phase ?? "idle";
  const isBusy = phase === "working";
  const dotSize = size === "compact" ? 24 : 26;

  const shownLabel =
    phase === "working" && workingLabel
      ? workingLabel
      : phase === "done" && doneLabel
        ? doneLabel
        : phase === "error" && errorLabel
          ? errorLabel
          : label;

  return (
    <TactPress tone={tone} disabled={disabled || isBusy} reducedMotion={reducedMotion}>
      <button
        type={type}
        disabled={disabled || isBusy}
        aria-busy={isBusy || undefined}
        data-phase={phase}
        className={
          className
            ? `tm-btn tm-action-btn ${size === "compact" ? "tm-action-compact" : ""} ${className}`
            : `tm-btn tm-action-btn ${size === "compact" ? "tm-action-compact" : ""}`
        }
        {...props}
      >
        <DotIndicator
          size={dotSize}
          tier="compact"
          tone={tone}
          state={state}
          reducedMotion={reducedMotion}
          bodyStroke="var(--tact-motion-border, rgb(15 23 42 / 0.14))"
          bodyStrokeWidth={3}
        />
        <span>{shownLabel}</span>
      </button>
    </TactPress>
  );
}
