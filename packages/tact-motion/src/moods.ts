/** Mood targets and personality tuning presets for the Dot companion. */

export type CompanionMood =
  | "idle"
  | "focus"
  | "curious"
  | "happy"
  | "sleep"
  | "peek"
  | "shy"
  | "working"
  | "done"
  | "caution";

export type CompanionTone = "calm" | "playful";

export type CompanionTier = "micro" | "compact" | "hero";

export interface FaceTarget {
  open: number;
  widen: number;
  squeeze: number;
  slant: number;
  curve: number;
  happy: number;
  gazeX?: number;
  gazeY?: number;
  tilt?: number;
}

export interface ToneTuning {
  stiffness: number;
  damping: number;
  squashStrength: number;
  eyeGazeRange: number;
  idleBlink: boolean;
  tiltStrength: number;
  allowParticles: boolean;
}

export const TONE_TUNING: Record<CompanionTone, ToneTuning> = {
  calm: {
    stiffness: 310,
    damping: 32,
    squashStrength: 0.06,
    eyeGazeRange: 5.5,
    idleBlink: true,
    tiltStrength: 0.35,
    allowParticles: false,
  },
  playful: {
    stiffness: 420,
    damping: 20,
    squashStrength: 0.14,
    eyeGazeRange: 8.5,
    idleBlink: true,
    tiltStrength: 1.0,
    allowParticles: true,
  },
};

export function resolveTier(size: number): CompanionTier {
  if (size < 24) return "micro";
  if (size < 44) return "compact";
  return "hero";
}

export const MOOD_TARGETS: Record<CompanionMood, FaceTarget> = {
  idle: { open: 1, widen: 0, squeeze: 0, slant: 0, curve: 1, happy: 0 },
  focus: { open: 0.96, widen: 0.35, squeeze: 0, slant: 0, curve: 1, happy: 0 },
  curious: { open: 1, widen: 0.42, squeeze: 0, slant: 0.24, curve: 1, happy: 0, gazeX: 0.28, gazeY: -0.18, tilt: 11 },
  happy: { open: 1, widen: 0, squeeze: 0, slant: 0, curve: 1, happy: 0.92 },
  sleep: { open: 0, widen: 0, squeeze: 0, slant: 0, curve: 1, happy: 0, gazeX: 0, gazeY: 0.25 },
  peek: { open: 0.56, widen: 0.12, squeeze: 0, slant: 0, curve: 1, happy: 0 },
  shy: { open: 0.85, widen: 0.5, squeeze: 0, slant: -0.45, curve: 0.5, happy: 0, gazeX: -0.3, gazeY: -0.1 },
  working: { open: 0.92, widen: 0.18, squeeze: 0, slant: 0.12, curve: 1, happy: 0, gazeX: 0.55, gazeY: 0 },
  done: { open: 1, widen: 0, squeeze: 0, slant: 0, curve: 1, happy: 1 },
  caution: { open: 0.92, widen: 0.72, squeeze: 0.18, slant: -0.58, curve: -0.3, happy: 0 },
};
