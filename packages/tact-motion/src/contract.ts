/**
 * Shared state contract decoupling any UI component library from @tact-kit/motion.
 * UI components report facts (`TactState`); motion components decide the reaction.
 */
import type { CompanionMood } from "./moods.ts";

export type TactPhase = "idle" | "active" | "working" | "done" | "error" | "empty";

export interface TactState {
  /** Primary lifecycle phase of the control or region. */
  phase?: TactPhase;
  /** Expanded/open state for disclosures, expandable rows, and popovers. */
  open?: boolean;
  /** Checked/selected state for checkboxes, switches, and toggles. */
  checked?: boolean;
  /** Focused/active-input state for search boxes and fields. */
  focused?: boolean;
  /** Active pointer/key press state for tactile squash & rebound. */
  pressed?: boolean;
  /** Continuous progress from 0 to 1. */
  progress?: number;
  /** Bump this counter to trigger a one-shot impulse (copy, save, tab switch). */
  signal?: number;
}

export interface TactReaction {
  mood: CompanionMood;
  impulse: number;
  gaze?: { x: number; y: number } | null;
}

/**
 * Default reaction table mapping pure `TactState` facts into dot mood & impulse.
 * Apps can override `mood` per slot without reimplementing spring physics.
 */
export function resolveTactReaction(
  state: TactState,
  overrides?: {
    idleMood?: CompanionMood;
    emptyMood?: CompanionMood;
    activeMood?: CompanionMood;
  },
): TactReaction {
  const { phase, open, checked, focused, pressed } = state;

  if (phase === "working") {
    return { mood: "working", impulse: pressed ? -0.2 : 0.1 };
  }
  if (phase === "error") {
    return { mood: "caution", impulse: -0.26 };
  }
  if (phase === "done") {
    return { mood: "done", impulse: 0.24 };
  }
  if (phase === "empty") {
    return { mood: overrides?.emptyMood ?? "peek", impulse: -0.06 };
  }
  if (open === false) {
    return { mood: "sleep", impulse: -0.1 };
  }
  if (open === true) {
    return { mood: overrides?.activeMood ?? "curious", impulse: 0.18 };
  }
  if (checked === true) {
    return { mood: "happy", impulse: 0.22 };
  }
  if (checked === false) {
    return { mood: overrides?.idleMood ?? "idle", impulse: -0.14 };
  }
  if (focused === true) {
    return { mood: overrides?.activeMood ?? "curious", impulse: 0.12 };
  }
  if (pressed === true) {
    return { mood: overrides?.activeMood ?? "focus", impulse: -0.26 };
  }
  if (phase === "active") {
    return { mood: overrides?.activeMood ?? "focus", impulse: 0.1 };
  }
  return { mood: overrides?.idleMood ?? "idle", impulse: 0 };
}
