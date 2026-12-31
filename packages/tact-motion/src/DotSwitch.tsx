import { useState } from "react";
import { DotCharacter } from "./DotCharacter.tsx";
import type { CompanionTone } from "./moods.ts";

export interface DotSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  tone?: CompanionTone;
  size?: "compact" | "roomy";
  checkedMood?: "sleep" | "happy" | "idle";
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Accessible pill switch where the thumb dot slides, squashes slightly on press,
 * and sleeps or celebrates in its resting state.
 */
export function DotSwitch({
  checked,
  onChange,
  label,
  tone = "calm",
  size = "roomy",
  checkedMood = "sleep",
  reducedMotion,
  className,
}: DotSwitchProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [impulseKey, setImpulseKey] = useState(0);

  const trackW = size === "roomy" ? 104 : 62;
  const trackH = size === "roomy" ? 54 : 34;
  const pad = size === "roomy" ? 5 : 4;
  const thumb = trackH - pad * 2;
  const travel = trackW - trackH;

  const mood = checked
    ? checkedMood === "sleep" && hovered
      ? "peek"
      : checkedMood
    : pressed
      ? "focus"
      : "idle";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        setImpulseKey((k) => k + 1);
        onChange(!checked);
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      className={className ? `tm-btn tm-track ${className}` : "tm-btn tm-track"}
      style={{
        width: trackW,
        height: trackH,
        padding: pad,
        justifyContent: "flex-start",
        background: checked
          ? "var(--tact-motion-accent, #1d4ed8)"
          : "var(--tact-motion-track, #e2e8f0)",
        borderColor: checked
          ? "var(--tact-motion-accent, #1d4ed8)"
          : "var(--tact-motion-border, #cbd5e1)",
        transition: reducedMotion
          ? "none"
          : "background-color 220ms ease, border-color 220ms ease",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "inline-flex",
          transform: `translate3d(${checked ? travel : 0}px, 0, 0)`,
          transition: reducedMotion
            ? "none"
            : tone === "playful"
              ? "transform 340ms cubic-bezier(0.22, 1.35, 0.36, 1)"
              : "transform 240ms cubic-bezier(0.2, 0, 0, 1)",
        }}
      >
        <DotCharacter
          size={thumb}
          tone={tone}
          mood={mood}
          impulseKey={impulseKey}
          impulse={pressed ? -0.22 : checked ? 0.2 : -0.2}
          bodyFill="var(--tact-motion-surface, #ffffff)"
          bodyStroke={checked ? undefined : "var(--tact-motion-border, #cbd5e1)"}
          bodyStrokeWidth={2.5}
          inkFill="var(--tact-motion-surface-fg, #0b1222)"
          shadow
          reducedMotion={reducedMotion}
          trackPointer={!checked || checkedMood !== "sleep"}
        />
      </span>
    </button>
  );
}
