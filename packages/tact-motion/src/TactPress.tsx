/**
 * Adds tactile spring press/release scale physics to any element or component
 * via direct DOM transform writes (zero React re-renders per frame).
 */
import { useEffect, useRef, type ComponentProps, type PointerEvent, type KeyboardEvent } from "react";
import { useReducedMotion } from "./media.ts";
import { TONE_TUNING, type CompanionTone } from "./moods.ts";
import { wakeScheduler } from "./scheduler.ts";
import { createSpring, isSpringSettled, snapSpring, stepSpring } from "./springs.ts";
import { useDirectorTone } from "./director.tsx";

export interface TactPressProps extends ComponentProps<"span"> {
  tone?: CompanionTone;
  /** Target scale while pressed (defaults to 0.96 calm / 0.93 playful). */
  pressScale?: number;
  /** Disable spring press while keeping children interactive. */
  disabled?: boolean;
  /** Optional explicit pressed state from a parent component (`TactState.pressed`). */
  pressed?: boolean;
  reducedMotion?: boolean;
}

export function TactPress({
  tone: toneProp,
  pressScale,
  disabled = false,
  pressed: controlledPressed,
  reducedMotion: reducedOverride,
  className,
  style,
  children,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPointerLeave,
  onKeyDown,
  onKeyUp,
  ...props
}: TactPressProps) {
  const tone = useDirectorTone(toneProp ?? "calm");
  const systemReduced = useReducedMotion();
  const reduced = reducedOverride ?? systemReduced;

  const ref = useRef<HTMLSpanElement>(null);
  const scaleSpring = useRef(createSpring(1, TONE_TUNING[tone].stiffness, TONE_TUNING[tone].damping));
  const stopRef = useRef<(() => void) | null>(null);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  const targetDown = pressScale ?? (tone === "playful" ? 0.93 : 0.965);

  const driveTo = (target: number, kick = 0) => {
    const sp = scaleSpring.current;
    const tuning = TONE_TUNING[tone];
    sp.k = tuning.stiffness;
    sp.c = tuning.damping;
    sp.t = target;
    sp.d += kick;
    if (reducedRef.current) {
      snapSpring(sp);
      if (ref.current) ref.current.style.transform = "";
      return;
    }
    if (stopRef.current) return;
    stopRef.current = wakeScheduler((substeps) => {
      if (reducedRef.current) {
        snapSpring(sp);
        if (ref.current) ref.current.style.transform = "";
        stopRef.current = null;
        return false;
      }
      for (let i = 0; i < substeps; i++) stepSpring(sp);
      if (ref.current) {
        ref.current.style.transform = Math.abs(sp.v - 1) < 0.001 ? "" : `scale(${sp.v.toFixed(4)})`;
      }
      if (isSpringSettled(sp, 0.001)) {
        if (ref.current && Math.abs(sp.t - 1) < 0.001) ref.current.style.transform = "";
        stopRef.current = null;
        return false;
      }
      return true;
    });
  };

  useEffect(() => {
    if (controlledPressed === undefined) return;
    if (disabled) {
      driveTo(1);
      return;
    }
    driveTo(controlledPressed ? targetDown : 1, controlledPressed ? -0.35 : 0.45);
  }, [controlledPressed, disabled, targetDown]);

  useEffect(() => {
    return () => {
      stopRef.current?.();
      stopRef.current = null;
    };
  }, []);

  const handleDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (!disabled && event.button === 0) driveTo(targetDown, -0.35);
    onPointerDown?.(event);
  };
  const handleUp = (event: PointerEvent<HTMLSpanElement>) => {
    if (!disabled) driveTo(1, tone === "playful" ? 0.9 : 0.35);
    onPointerUp?.(event);
  };
  const handleCancel = (event: PointerEvent<HTMLSpanElement>) => {
    driveTo(1);
    onPointerCancel?.(event);
  };
  const handleLeave = (event: PointerEvent<HTMLSpanElement>) => {
    driveTo(1);
    onPointerLeave?.(event);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (!disabled && (event.key === " " || event.key === "Enter") && !event.repeat) {
      driveTo(targetDown, -0.3);
    }
    onKeyDown?.(event);
  };
  const handleKeyUp = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (!disabled && (event.key === " " || event.key === "Enter")) {
      driveTo(1, tone === "playful" ? 0.75 : 0.3);
    }
    onKeyUp?.(event);
  };

  return (
    <span
      ref={ref}
      className={className ? `tm-press ${className}` : "tm-press"}
      style={style}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleCancel}
      onPointerLeave={handleLeave}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      {...props}
    >
      {children}
    </span>
  );
}
