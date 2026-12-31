/**
 * Companion dot specifically tuned for search/filter inputs.
 * Reacts to `{ focused, phase, hasValue, resultCount }` cleanly without coupling
 * to a specific `<input>` implementation.
 */
import type { TactPhase } from "./contract.ts";
import { DotIndicator, type DotIndicatorProps } from "./DotIndicator.tsx";
import type { CompanionMood } from "./moods.ts";

export interface DotSearchCompanionProps extends Omit<DotIndicatorProps, "state"> {
  focused?: boolean;
  phase?: TactPhase;
  hasValue?: boolean;
  resultCount?: number;
}

export function DotSearchCompanion({
  focused = false,
  phase = "idle",
  hasValue = false,
  resultCount,
  size = 24,
  ...props
}: DotSearchCompanionProps) {
  let moodOverride: CompanionMood | undefined;
  let derivedPhase: TactPhase = phase;

  if (phase === "working") {
    derivedPhase = "working";
  } else if (phase === "error") {
    derivedPhase = "error";
  } else if (hasValue && resultCount === 0) {
    moodOverride = "shy";
    derivedPhase = "empty";
  } else if (hasValue && typeof resultCount === "number" && resultCount > 0) {
    moodOverride = focused ? "curious" : "happy";
    derivedPhase = "done";
  } else if (focused) {
    moodOverride = "curious";
    derivedPhase = "active";
  }

  return (
    <DotIndicator
      size={size}
      state={{ phase: derivedPhase, focused, signal: resultCount }}
      moodOverride={moodOverride}
      semanticColor={phase === "error"}
      {...props}
    />
  );
}
