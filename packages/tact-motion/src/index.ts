export { DotCharacter, type DotCharacterProps } from "./DotCharacter.tsx";
export { CopyDotButton, type CopyDotButtonProps } from "./CopyDotButton.tsx";
export { FocusDotToggle, type FocusDotToggleProps } from "./FocusDotToggle.tsx";
export { DotSwitch, type DotSwitchProps } from "./DotSwitch.tsx";
export { HoldDotButton, type HoldDotButtonProps } from "./HoldDotButton.tsx";
export { WaterlineProgress, type WaterlineProgressProps } from "./WaterlineProgress.tsx";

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
