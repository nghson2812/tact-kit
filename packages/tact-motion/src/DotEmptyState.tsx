/**
 * Empty-state block with a hero companion dot.
 * Uses `DotDirectorProvider` to enforce max 1 hero dot per screen and optional
 * `pageKey` daily mood variety so empty pages feel subtly alive and intentional.
 */
import { useState, type ReactNode } from "react";
import type { TactState } from "./contract.ts";
import { useDailyDotMood, useDirectorTone, useHeroDotSlot } from "./director.tsx";
import { DotIndicator } from "./DotIndicator.tsx";
import type { CompanionMood, CompanionTone } from "./moods.ts";

export interface DotEmptyStateProps {
  /** Short heading shown below the dot. */
  title: ReactNode;
  /** Optional helper sentence. */
  description?: ReactNode;
  /** Optional button or link action. */
  action?: ReactNode;
  /** Pure state (defaults to `{ phase: "empty" }`). */
  state?: TactState;
  /** Optional route/page key to rotate idle expressions deterministically by day. */
  pageKey?: string;
  /** Optional custom mood pool for daily rotation. */
  moodPool?: readonly CompanionMood[];
  /** Explicit mood override (takes precedence over `pageKey` rotation). */
  moodOverride?: CompanionMood;
  tone?: CompanionTone;
  size?: number;
  className?: string;
  reducedMotion?: boolean;
}

export function DotEmptyState({
  title,
  description,
  action,
  state = { phase: "empty" },
  pageKey,
  moodPool,
  moodOverride,
  tone: toneProp,
  size = 64,
  className,
  reducedMotion,
}: DotEmptyStateProps) {
  const tone = useDirectorTone(toneProp ?? "calm");
  const isHero = size >= 44;
  const heroAllowed = useHeroDotSlot(isHero);
  const dailyMood = useDailyDotMood(pageKey ?? "default", moodPool);
  const [tapCount, setTapCount] = useState(0);

  const effectiveSize = heroAllowed ? size : Math.min(size, 28);
  const effectiveEmptyMood = moodOverride ?? (pageKey ? dailyMood : "peek");

  return (
    <div
      className={className ? `tm-empty ${className}` : "tm-empty"}
      data-slot="dot-empty-state"
    >
      <button
        type="button"
        className="tm-empty-dot-btn"
        aria-label="Poke companion"
        onClick={() => setTapCount((n) => n + 1)}
      >
        <DotIndicator
          size={effectiveSize}
          tier={effectiveSize >= 44 ? "hero" : "compact"}
          tone={tone}
          state={{ ...state, signal: (state.signal ?? 0) + tapCount }}
          emptyMood={effectiveEmptyMood}
          moodOverride={moodOverride}
          trackPointer
          shadow={effectiveSize >= 44}
          semanticColor={false}
          reducedMotion={reducedMotion}
        />
      </button>
      <div className="tm-empty-title">{title}</div>
      {description && <p className="tm-empty-desc">{description}</p>}
      {action && <div className="tm-empty-action">{action}</div>}
    </div>
  );
}
