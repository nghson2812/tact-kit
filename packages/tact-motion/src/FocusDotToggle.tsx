import { useState } from "react";
import { DotCharacter } from "./DotCharacter.tsx";
import type { CompanionTone } from "./moods.ts";

export interface FocusDotToggleProps {
  active: boolean;
  onToggle: (next: boolean) => void;
  label?: string;
  activeLabel?: string;
  tone?: CompanionTone;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Quiet Focus toggle: the dot sleeps gently while focus holds notifications,
 * peeks on mouse hover, and wakes brightly when toggled off.
 */
export function FocusDotToggle({
  active,
  onToggle,
  label = "Focus",
  activeLabel = "Focus until 14:00",
  tone = "calm",
  reducedMotion,
  className,
}: FocusDotToggleProps) {
  const [hovered, setHovered] = useState(false);
  const [impulseKey, setImpulseKey] = useState(0);

  const mood = active ? (hovered ? "peek" : "sleep") : hovered ? "focus" : "idle";

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        setImpulseKey((k) => k + 1);
        onToggle(!active);
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      className={className ? `tm-btn ${className}` : "tm-btn"}
      style={{
        height: 44,
        paddingInline: 12,
        gap: 10,
        background: active ? "var(--tact-motion-accent-soft, color-mix(in srgb, var(--tact-motion-accent, #1d4ed8) 12%, transparent))" : undefined,
        borderColor: active ? "var(--tact-motion-accent, #1d4ed8)" : undefined,
      }}
    >
      <DotCharacter
        size={28}
        tone={tone}
        mood={mood}
        impulseKey={impulseKey}
        impulse={active ? -0.18 : 0.2}
        bodyFill={active ? "var(--tact-motion-accent, #1d4ed8)" : "var(--tact-motion-track, #e2e8f0)"}
        bodyStroke={active ? undefined : "var(--tact-motion-border, #cbd5e1)"}
        inkFill={active ? "var(--tact-motion-accent-fg, #ffffff)" : "var(--tact-motion-surface-fg, #0b1222)"}
        shadow={false}
        reducedMotion={reducedMotion}
        trackPointer={!active}
      />
      <span style={{ whiteSpace: "nowrap" }}>{active ? activeLabel : label}</span>
    </button>
  );
}
