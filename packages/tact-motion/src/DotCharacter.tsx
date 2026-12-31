import { useEffect, useRef } from "react";
import { buildEyePath } from "./eyes.ts";
import { isFinePointer, useReducedMotion } from "./media.ts";
import {
  MOOD_TARGETS,
  TONE_TUNING,
  resolveTier,
  type CompanionMood,
  type CompanionTier,
  type CompanionTone,
} from "./moods.ts";
import { wakeScheduler } from "./scheduler.ts";
import {
  clamp,
  createSpring,
  isSpringSettled,
  mix,
  seededNoise,
  snapSpring,
  stepSpring,
  type Spring,
} from "./springs.ts";

export interface DotCharacterProps {
  /** Rendered width and height in CSS pixels. */
  size?: number;
  /** Emotional target state of the dot. */
  mood?: CompanionMood;
  /** "calm" (default, subtle) or "playful" (bouncier springs, wider squash). */
  tone?: CompanionTone;
  /** Override automatic size tier (micro <24px, compact 24–43px, hero >=44px). */
  tier?: CompanionTier;
  /** Track pointer gaze on mouse/trackpad devices (ignored on touch). */
  trackPointer?: boolean;
  /** Normalized gaze override (-1..1). */
  gaze?: { x: number; y: number } | null;
  /** Incremented by parent controls to trigger a tactile squash/hop impulse. */
  impulseKey?: number;
  /** Direction/strength of impulse (negative squashes flat, positive stretches tall). */
  impulse?: number;
  /** Optional custom body fill (defaults to --tact-motion-body). */
  bodyFill?: string;
  /** Optional custom body stroke for contrast against matching backgrounds. */
  bodyStroke?: string;
  /** Optional stroke width in the 100x100 SVG coordinate space. */
  bodyStrokeWidth?: number;
  /** Optional custom eye/stroke fill (defaults to --tact-motion-ink). */
  inkFill?: string;
  /** Show subtle depth shadow underneath the dot. */
  shadow?: boolean;
  /** Optional forced reduced-motion override for demos/playgrounds. */
  reducedMotion?: boolean;
  className?: string;
}

interface DotRig {
  open: Spring;
  widen: Spring;
  squeeze: Spring;
  slant: Spring;
  curve: Spring;
  happy: Spring;
  gazeX: Spring;
  gazeY: Spring;
  squash: Spring;
  tilt: Spring;
}

function createRig(mood: CompanionMood): DotRig {
  const target = MOOD_TARGETS[mood];
  return {
    open: createSpring(target.open, 520, 40),
    widen: createSpring(target.widen, 480, 34),
    squeeze: createSpring(target.squeeze, 560, 40),
    slant: createSpring(target.slant, 290, 28),
    curve: createSpring(target.curve, 760, 54),
    happy: createSpring(target.happy, 440, 22),
    gazeX: createSpring(target.gazeX ?? 0, 180, 22),
    gazeY: createSpring(target.gazeY ?? 0, 180, 22),
    squash: createSpring(0, 380, 24),
    tilt: createSpring(target.tilt ?? 0, 240, 20),
  };
}

/**
 * Reusable expressive dot primitive (`100 × 100` SVG coordinate space).
 * Animates via direct SVG attribute writes inside a lazy shared scheduler:
 * zero React re-renders per frame and zero CPU usage once settled.
 */
export function DotCharacter({
  size = 48,
  mood = "idle",
  tone = "calm",
  tier: tierProp,
  trackPointer = true,
  gaze = null,
  impulseKey = 0,
  impulse = -0.22,
  bodyFill,
  bodyStroke,
  bodyStrokeWidth = 4,
  inkFill,
  shadow = true,
  reducedMotion: reducedOverride,
  className,
}: DotCharacterProps) {
  const systemReduced = useReducedMotion();
  const reduced = reducedOverride ?? systemReduced;
  const tier = tierProp ?? resolveTier(size);

  const svgRef = useRef<SVGSVGElement>(null);
  const bodyGroupRef = useRef<SVGGElement>(null);
  const shadowRef = useRef<SVGEllipseElement>(null);
  const bodyRef = useRef<SVGEllipseElement>(null);
  const eyeGroupRef = useRef<SVGGElement>(null);
  const leftEyeRef = useRef<SVGPathElement>(null);
  const rightEyeRef = useRef<SVGPathElement>(null);

  const rigRef = useRef<DotRig>(createRig(mood));
  const stateRef = useRef({
    mood,
    tone,
    tier,
    reduced,
    gaze,
    visible: true,
    pointerX: 0,
    pointerY: 0,
    blinking: false,
    blinkTimer: 0,
    lastImpulseKey: impulseKey,
  });
  const stopSchedulerRef = useRef<(() => void) | null>(null);
  const paintRef = useRef<() => void>(() => {});
  const wakeRef = useRef<() => void>(() => {});

  // Keep latest props available to the imperative animation loop without re-subscribing.
  stateRef.current.mood = mood;
  stateRef.current.tone = tone;
  stateRef.current.tier = tier;
  stateRef.current.reduced = reduced;
  stateRef.current.gaze = gaze;

  useEffect(() => {
    const paint = () => {
      const rig = rigRef.current;
      const st = stateRef.current;
      const tuning = TONE_TUNING[st.tone];
      const baseR = 40;
      const sq = clamp(rig.squash.v, -0.35, 0.35) * (tuning.squashStrength / 0.14);
      const rx = baseR * (1 - sq * 0.65);
      const ry = baseR * (1 + sq * 0.65);
      const tiltDeg = rig.tilt.v * tuning.tiltStrength;

      if (bodyGroupRef.current) {
        bodyGroupRef.current.setAttribute(
          "transform",
          `translate(50 50) rotate(${tiltDeg.toFixed(2)})`,
        );
      }
      if (bodyRef.current) {
        bodyRef.current.setAttribute("rx", Math.max(8, rx).toFixed(2));
        bodyRef.current.setAttribute("ry", Math.max(8, ry).toFixed(2));
      }
      if (shadowRef.current) {
        shadowRef.current.setAttribute("rx", Math.max(8, rx * 0.96).toFixed(2));
        shadowRef.current.setAttribute("ry", Math.max(8, ry * 0.96).toFixed(2));
        shadowRef.current.setAttribute("cy", "4.5");
      }

      if (st.tier === "micro") {
        eyeGroupRef.current?.setAttribute("visibility", "hidden");
        return;
      }

      eyeGroupRef.current?.setAttribute("visibility", "visible");
      const eyeScale = st.tier === "compact" ? 0.86 : 0.92;
      const gap = st.tier === "compact" ? 15.5 : 14.2;
      const ex = rig.gazeX.v * tuning.eyeGazeRange;
      const ey = -1.5 - rig.happy.v * 1.2 + rig.gazeY.v * (tuning.eyeGazeRange * 0.85);
      const strokeW = mix(3.0, 5.2, Math.max(clamp(rig.squeeze.v), 1 - clamp((rig.open.v - 0.02) / 0.32))) * eyeScale;
      eyeGroupRef.current?.setAttribute("stroke-width", strokeW.toFixed(2));

      const leftD = buildEyePath({
        cx: ex - gap,
        cy: ey,
        open: rig.open.v,
        widen: rig.widen.v,
        squeeze: rig.squeeze.v,
        side: -1,
        scale: eyeScale,
        slant: rig.slant.v,
        curve: rig.curve.v,
        happy: rig.happy.v,
      });
      const rightD = buildEyePath({
        cx: ex + gap,
        cy: ey,
        open: rig.open.v,
        widen: rig.widen.v,
        squeeze: rig.squeeze.v,
        side: 1,
        scale: eyeScale,
        slant: rig.slant.v,
        curve: rig.curve.v,
        happy: rig.happy.v,
      });
      leftEyeRef.current?.setAttribute("d", leftD);
      rightEyeRef.current?.setAttribute("d", rightD);
    };

    const applyTargets = () => {
      const rig = rigRef.current;
      const st = stateRef.current;
      const target = MOOD_TARGETS[st.mood];
      const tuning = TONE_TUNING[st.tone];

      rig.open.t = st.blinking ? 0 : target.open;
      rig.widen.t = target.widen;
      rig.squeeze.t = target.squeeze;
      rig.slant.t = target.slant;
      rig.curve.t = target.curve;
      rig.happy.t = target.happy;
      rig.squash.t = 0;
      rig.squash.k = tuning.stiffness;
      rig.squash.c = tuning.damping;
      rig.tilt.t = target.tilt ?? 0;

      if (st.gaze) {
        rig.gazeX.t = clamp(st.gaze.x, -1, 1);
        rig.gazeY.t = clamp(st.gaze.y, -1, 1);
      } else if (target.gazeX !== undefined || target.gazeY !== undefined) {
        rig.gazeX.t = target.gazeX ?? 0;
        rig.gazeY.t = target.gazeY ?? 0;
      } else {
        rig.gazeX.t = st.pointerX;
        rig.gazeY.t = st.pointerY;
      }
    };

    const wake = () => {
      applyTargets();
      if (stateRef.current.reduced) {
        for (const key of Object.keys(rigRef.current) as (keyof DotRig)[]) {
          snapSpring(rigRef.current[key]);
        }
        paint();
        return;
      }
      if (stopSchedulerRef.current) return;
      stopSchedulerRef.current = wakeScheduler((substeps) => {
        const rig = rigRef.current;
        const st = stateRef.current;
        if (st.reduced) {
          applyTargets();
          for (const key of Object.keys(rig) as (keyof DotRig)[]) {
            snapSpring(rig[key]);
          }
          paint();
          stopSchedulerRef.current = null;
          return false;
        }
        applyTargets();
        for (let i = 0; i < substeps; i++) {
          for (const key of Object.keys(rig) as (keyof DotRig)[]) {
            stepSpring(rig[key]);
          }
        }
        paint();
        const settled = (Object.keys(rig) as (keyof DotRig)[]).every((k) =>
          isSpringSettled(rig[k], 0.0018),
        );
        if (settled && !st.blinking) {
          stopSchedulerRef.current = null;
          return false;
        }
        return true;
      });
    };

    paintRef.current = paint;
    wakeRef.current = wake;
    applyTargets();
    paint();

    return () => {
      stopSchedulerRef.current?.();
      stopSchedulerRef.current = null;
    };
  }, []);

  // React to mood, tone, tier, gaze, or reduced-motion updates.
  useEffect(() => {
    wakeRef.current();
  }, [mood, tone, tier, reduced, gaze?.x, gaze?.y]);

  // Tactile squash/stretch impulse trigger.
  useEffect(() => {
    if (impulseKey === stateRef.current.lastImpulseKey) return;
    stateRef.current.lastImpulseKey = impulseKey;
    if (stateRef.current.reduced) return;
    rigRef.current.squash.d += impulse * 14;
    wakeRef.current();
  }, [impulseKey, impulse]);

  // Pause idle work when scrolled offscreen.
  useEffect(() => {
    const node = svgRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        stateRef.current.visible = entries.some((entry) => entry.isIntersecting);
      },
      { rootMargin: "48px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Optional pointer gaze on mouse/trackpad devices only.
  useEffect(() => {
    if (!trackPointer || tier === "micro" || !isFinePointer()) return;
    const onMove = (event: PointerEvent) => {
      if (!stateRef.current.visible || stateRef.current.gaze) return;
      if (stateRef.current.mood === "sleep" || stateRef.current.mood === "done") return;
      const node = svgRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const mag = Math.min(1, dist / 220);
      stateRef.current.pointerX = (dx / dist) * mag;
      stateRef.current.pointerY = (dy / dist) * mag;
      wakeRef.current();
    };
    const onLeave = () => {
      stateRef.current.pointerX = 0;
      stateRef.current.pointerY = 0;
      wakeRef.current();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [trackPointer, tier]);

  // Low-frequency timer wakes the scheduler only during a short blink (0% CPU between blinks).
  useEffect(() => {
    if (reduced || tier === "micro" || mood === "sleep" || mood === "happy" || mood === "done") {
      stateRef.current.blinking = false;
      return;
    }
    if (!TONE_TUNING[tone].idleBlink) return;

    let outerTimer = 0;
    let closeTimer = 0;
    let cancelled = false;
    let count = 0;

    const schedule = () => {
      if (cancelled) return;
      count += 1;
      const waitMs = 2600 + seededNoise(count * 13 + size) * 2600;
      outerTimer = window.setTimeout(() => {
        if (cancelled) return;
        if (stateRef.current.visible && !stateRef.current.reduced) {
          stateRef.current.blinking = true;
          wakeRef.current();
          closeTimer = window.setTimeout(() => {
            stateRef.current.blinking = false;
            wakeRef.current();
          }, 125);
        }
        schedule();
      }, waitMs);
    };
    schedule();

    return () => {
      cancelled = true;
      window.clearTimeout(outerTimer);
      window.clearTimeout(closeTimer);
      stateRef.current.blinking = false;
    };
  }, [mood, tone, tier, reduced, size]);

  const resolvedBody = bodyFill ?? "var(--tact-motion-body, var(--tact-motion-accent, #1d4ed8))";
  const resolvedInk = inkFill ?? "var(--tact-motion-ink, #ffffff)";

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      className={className ? `tm-dot-svg ${className}` : "tm-dot-svg"}
    >
      <g ref={bodyGroupRef} transform="translate(50 50)">
        {shadow && (
          <ellipse
            ref={shadowRef}
            className="tm-dot-shadow"
            cx="0"
            cy="4.5"
            rx="40"
            ry="40"
            fill="var(--tact-motion-shadow, rgb(15 23 42 / 0.16))"
          />
        )}
        <ellipse
          ref={bodyRef}
          className="tm-dot-body"
          cx="0"
          cy="0"
          rx="40"
          ry="40"
          fill={resolvedBody}
          stroke={bodyStroke ?? "none"}
          strokeWidth={bodyStroke ? bodyStrokeWidth : undefined}
        />
        <g
          ref={eyeGroupRef}
          className="tm-dot-eye"
          fill={resolvedInk}
          stroke={resolvedInk}
          strokeWidth="3.2"
          strokeLinejoin="round"
          visibility={tier === "micro" ? "hidden" : "visible"}
        >
          <path ref={leftEyeRef} />
          <path ref={rightEyeRef} />
        </g>
      </g>
    </svg>
  );
}
