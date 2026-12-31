/**
 * Compact state-driven dot indicator that plugs straight into any UI slot
 * (Notice, StatusBadge, Disclosure, Input, Button, Avatar) and reacts live
 * to the caller's `TactState`.
 */
import { useEffect, useRef, useState } from "react";
import { resolveTactReaction, type TactState } from "./contract.ts";
import { useDirectorTone } from "./director.tsx";
import { DotCharacter, type DotCharacterProps } from "./DotCharacter.tsx";
import type { CompanionMood, CompanionTone } from "./moods.ts";

export interface DotIndicatorProps
  extends Omit<DotCharacterProps, "mood" | "tone" | "impulseKey" | "impulse"> {
  /** Pure UI facts reported by the host component. */
  state?: TactState;
  /** Inherited from DotDirectorProvider when omitted. */
  tone?: CompanionTone;
  /** Optional mood overrides without rebuilding spring logic. */
  idleMood?: CompanionMood;
  emptyMood?: CompanionMood;
  activeMood?: CompanionMood;
  /** Force a specific mood, bypassing `resolveTactReaction`. */
  moodOverride?: CompanionMood;
  /** Auto-tint body fill for `done` / `error` phases when `bodyFill` is unset. */
  semanticColor?: boolean;
}

export function DotIndicator({
  state = {},
  size = 24,
  tone: toneProp,
  tier,
  idleMood,
  emptyMood,
  activeMood,
  moodOverride,
  semanticColor = true,
  bodyFill,
  shadow = false,
  trackPointer = false,
  gaze,
  ...props
}: DotIndicatorProps) {
  const tone = useDirectorTone(toneProp ?? "calm");
  const reaction = resolveTactReaction(state, { idleMood, emptyMood, activeMood });
  const mood = moodOverride ?? reaction.mood;

  // Bump impulse key automatically whenever state phase/open/checked/signal flips.
  const [impulseKey, setImpulseKey] = useState(0);
  const sigRef = useRef<string>("");
  const sig = `${mood}|${state.open ?? ""}|${state.checked ?? ""}|${state.pressed ?? ""}|${state.signal ?? 0}`;

  useEffect(() => {
    if (!sigRef.current) {
      sigRef.current = sig;
      return;
    }
    if (sigRef.current !== sig) {
      sigRef.current = sig;
      setImpulseKey((k) => k + 1);
    }
  }, [sig]);

  const resolvedFill =
    bodyFill ??
    (semanticColor
      ? state.phase === "error"
        ? "var(--tact-motion-danger, #dc2626)"
        : state.phase === "done"
          ? "var(--tact-motion-success, #16a34a)"
          : undefined
      : undefined);

  return (
    <DotCharacter
      size={size}
      tier={tier ?? (size >= 24 ? "compact" : "micro")}
      tone={tone}
      mood={mood}
      gaze={gaze ?? reaction.gaze}
      impulseKey={impulseKey}
      impulse={reaction.impulse}
      bodyFill={resolvedFill}
      shadow={shadow}
      trackPointer={trackPointer}
      {...props}
    />
  );
}
