import { useEffect, useRef, useState } from "react";
import { DotCharacter } from "./DotCharacter.tsx";
import type { CompanionTone } from "./moods.ts";

export interface HoldDotButtonProps {
  label?: string;
  confirmedLabel?: string;
  holdMs?: number;
  tone?: CompanionTone;
  reducedMotion?: boolean;
  onConfirm?: () => void;
  className?: string;
}

/**
 * Destructive hold-to-confirm prototype: the bar fills with danger color while
 * the dot watches cautiously, then relaxes into Undo/Confirmed when complete.
 */
export function HoldDotButton({
  label = "Hold to delete",
  confirmedLabel = "Undo",
  holdMs = 1200,
  tone = "calm",
  reducedMotion,
  onConfirm,
  className,
}: HoldDotButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [done, setDone] = useState(false);
  const [impulseKey, setImpulseKey] = useState(0);
  const rafRef = useRef(0);
  const startRef = useRef(0);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  function startHold() {
    if (done) {
      setDone(false);
      setProgress(0);
      setImpulseKey((k) => k + 1);
      return;
    }
    setHolding(true);
    setImpulseKey((k) => k + 1);
    startRef.current = performance.now();

    const step = (now: number) => {
      const next = Math.min(1, (now - startRef.current) / Math.max(300, holdMs));
      setProgress(next);
      if (next >= 1) {
        setHolding(false);
        setDone(true);
        setImpulseKey((k) => k + 1);
        onConfirm?.();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }

  function cancelHold() {
    if (!holding) return;
    cancelAnimationFrame(rafRef.current);
    setHolding(false);
    setProgress(0);
    setImpulseKey((k) => k + 1);
  }

  const mood = done ? "shy" : holding ? (progress > 0.3 ? "caution" : "focus") : "idle";
  const shiftX = holding ? progress * 12 : 0;

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      className={className ? `tm-btn ${className}` : "tm-btn"}
      style={{
        position: "relative",
        overflow: "hidden",
        height: 48,
        minWidth: 196,
        paddingInline: 14,
        touchAction: "none",
        borderColor: holding || done ? "var(--tact-motion-danger, #b01222)" : undefined,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          width: `${Math.round((done ? 1 : progress) * 100)}%`,
          background: "var(--tact-motion-danger, #b01222)",
          opacity: done ? 0.14 : 0.9,
          transition: holding || reducedMotion ? "none" : "width 180ms ease, opacity 180ms ease",
        }}
      />
      <span
        aria-hidden="true"
        style={{
          position: "relative",
          zIndex: 1,
          display: "inline-flex",
          transform: `translate3d(${shiftX.toFixed(1)}px, 0, 0)`,
          transition: holding || reducedMotion ? "none" : "transform 220ms ease",
        }}
      >
        <DotCharacter
          size={30}
          tone={tone}
          mood={mood}
          impulseKey={impulseKey}
          impulse={holding ? -0.26 : 0.2}
          bodyFill={holding ? "var(--tact-motion-surface, #ffffff)" : "var(--tact-motion-track, #e2e8f0)"}
          bodyStroke={done ? "var(--tact-motion-danger, #b01222)" : holding ? undefined : "var(--tact-motion-border, #cbd5e1)"}
          inkFill="var(--tact-motion-surface-fg, #0b1222)"
          shadow={false}
          reducedMotion={reducedMotion}
          trackPointer={!holding && !done}
        />
      </span>
      <span
        style={{
          position: "relative",
          zIndex: 1,
          color: holding && progress > 0.55 ? "#ffffff" : "var(--tact-motion-surface-fg, #0b1222)",
          transition: "color 120ms ease",
        }}
      >
        {done ? confirmedLabel : label}
      </span>
    </button>
  );
}
