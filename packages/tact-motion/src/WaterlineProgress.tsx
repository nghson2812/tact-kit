import { DotCharacter } from "./DotCharacter.tsx";
import type { CompanionTone } from "./moods.ts";

export interface WaterlineProgressProps {
  /** 0..100 progress percentage. */
  value: number;
  label?: string;
  doneLabel?: string;
  tone?: CompanionTone;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Waterline progress pill: fill rises along the track while the floating dot
 * follows the level and celebrates briefly when complete.
 */
export function WaterlineProgress({
  value,
  label = "Saving media",
  doneLabel = "Saved",
  tone = "calm",
  reducedMotion,
  className,
}: WaterlineProgressProps) {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  const done = pct >= 100;
  const mood = done ? "done" : pct > 82 ? "focus" : pct > 0 ? "working" : "idle";

  return (
    <div
      role="progressbar"
      aria-label={done ? doneLabel : label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={className ? `tm-track ${className}` : "tm-track"}
      style={{
        height: 54,
        width: "100%",
        maxWidth: 320,
        paddingInline: 12,
        gap: 12,
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          width: `${pct}%`,
          background: done
            ? "var(--tact-motion-success, #146c38)"
            : "var(--tact-motion-accent, #1d4ed8)",
          opacity: 0.2,
          transition: reducedMotion ? "none" : "width 240ms cubic-bezier(0.2, 0, 0, 1), background-color 200ms ease",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "relative",
          zIndex: 1,
          display: "inline-flex",
          transform: `translate3d(0, ${done ? -2 : 0}px, 0)`,
          transition: reducedMotion ? "none" : "transform 220ms ease",
        }}
      >
        <DotCharacter
          size={34}
          tone={tone}
          mood={mood}
          bodyFill={done ? "var(--tact-motion-success, #146c38)" : "var(--tact-motion-accent, #1d4ed8)"}
          inkFill="#ffffff"
          shadow={false}
          reducedMotion={reducedMotion}
          trackPointer={!done}
        />
      </div>
      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flex: 1,
          minWidth: 0,
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          fontSize: 14,
          fontWeight: 500,
          color: "var(--tact-motion-surface-fg, #0b1222)",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {done ? doneLabel : label}
        </span>
        <span style={{ fontVariantNumeric: "tabular-nums", opacity: 0.78 }}>{pct}%</span>
      </div>
    </div>
  );
}
