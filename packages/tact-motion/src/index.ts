export { DotCharacter, type DotCharacterProps } from "./DotCharacter.tsx";
export { CopyDotButton, type CopyDotButtonProps } from "./CopyDotButton.tsx";
export { FocusDotToggle, type FocusDotToggleProps } from "./FocusDotToggle.tsx";
export { DotSwitch, type DotSwitchProps } from "./DotSwitch.tsx";
export { HoldDotButton, type HoldDotButtonProps } from "./HoldDotButton.tsx";
export { WaterlineProgress, type WaterlineProgressProps } from "./WaterlineProgress.tsx";
export { DotIndicator, type DotIndicatorProps } from "./DotIndicator.tsx";
export { DotLoader, type DotLoaderProps } from "./DotLoader.tsx";
export { DotEmptyState, type DotEmptyStateProps } from "./DotEmptyState.tsx";
export { DotActionButton, type DotActionButtonProps } from "./DotActionButton.tsx";
export { DotTabRail, type DotTabRailProps } from "./DotTabRail.tsx";
export { DotSearchCompanion, type DotSearchCompanionProps } from "./DotSearchCompanion.tsx";
export { TactPress, type TactPressProps } from "./TactPress.tsx";
export {
  DotDirectorProvider,
  useDailyDotMood,
  useDirectorTone,
  useHeroDotSlot,
  type DotDirectorProviderProps,
} from "./director.tsx";
export {
  resolveTactReaction,
  type TactPhase,
  type TactReaction,
  type TactState,
} from "./contract.ts";

export { buildEyePath, type EyeParams } from "./eyes.ts";
export {
  MOOD_TARGETS,
  TONE_TUNING,
  resolveTier,
  type CompanionMood,
  type CompanionTier,
  type CompanionTone,
  type FaceTarget,
  type ToneTuning,
} from "./moods.ts";
export {
  FIXED_DT,
  clamp,
  createSpring,
  isSpringSettled,
  mix,
  seededNoise,
  smoothstep,
  snapSpring,
  stepSpring,
  type Spring,
} from "./springs.ts";
export { isSchedulerRunning, wakeScheduler, type TickHandler } from "./scheduler.ts";
export { isFinePointer, useReducedMotion } from "./media.ts";
