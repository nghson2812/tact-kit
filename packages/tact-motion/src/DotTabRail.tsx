/**
 * Spring-driven travelling dot indicator for any tab bar (`@tact-kit/ui` Tabs,
 * Radix Tabs, or plain HTML). Finds the active `[aria-selected="true"]` or
 * `[data-state="active"]` tab inside the parent container and flies there on a spring.
 */
import { useEffect, useRef } from "react";
import { useDirectorTone } from "./director.tsx";
import { useReducedMotion } from "./media.ts";
import { TONE_TUNING, type CompanionTone } from "./moods.ts";
import { wakeScheduler } from "./scheduler.ts";
import { createSpring, isSpringSettled, snapSpring, stepSpring } from "./springs.ts";

export interface DotTabRailProps {
  /** Key or index of the active tab (triggers measurement + spring flight). */
  activeKey: string | number;
  tone?: CompanionTone;
  /** Diameter of the travelling dot in px. */
  size?: number;
  /** Vertical offset in px below the tab bar's bottom edge. */
  offsetY?: number;
  reducedMotion?: boolean;
  className?: string;
}

export function DotTabRail({
  activeKey,
  tone: toneProp,
  size = 6,
  offsetY = 2,
  reducedMotion: reducedOverride,
  className,
}: DotTabRailProps) {
  const tone = useDirectorTone(toneProp ?? "calm");
  const systemReduced = useReducedMotion();
  const reduced = reducedOverride ?? systemReduced;

  const dotRef = useRef<HTMLSpanElement>(null);
  const xSpring = useRef(createSpring(0, TONE_TUNING[tone].stiffness, TONE_TUNING[tone].damping));
  const stretchSpring = useRef(createSpring(0, 420, 26));
  const mountedRef = useRef(false);
  const stopRef = useRef<(() => void) | null>(null);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  useEffect(() => {
    const dot = dotRef.current;
    const container = dot?.parentElement;
    if (!dot || !container) return;

    const measure = () => {
      const target = container.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"], [data-state="active"]',
      );
      if (!target) {
        dot.style.opacity = "0";
        return;
      }
      const cRect = container.getBoundingClientRect();
      const tRect = target.getBoundingClientRect();
      const nextX = tRect.left - cRect.left + container.scrollLeft + tRect.width / 2 - size / 2;

      const xs = xSpring.current;
      const ss = stretchSpring.current;
      const tuning = TONE_TUNING[tone];
      xs.k = tuning.stiffness;
      xs.c = tuning.damping;
      const dist = nextX - xs.v;
      xs.t = nextX;
      dot.style.opacity = "1";

      if (!mountedRef.current || reducedRef.current) {
        mountedRef.current = true;
        snapSpring(xs);
        ss.v = 0;
        ss.d = 0;
        ss.t = 0;
        dot.style.transform = `translate3d(${xs.v.toFixed(2)}px, 0, 0)`;
        return;
      }

      if (Math.abs(dist) > 2) {
        ss.d += Math.min(18, Math.abs(dist) * 0.14);
      }
      if (stopRef.current) return;
      stopRef.current = wakeScheduler((substeps) => {
        if (reducedRef.current) {
          snapSpring(xs);
          ss.v = 0;
          ss.d = 0;
          dot.style.transform = `translate3d(${xs.v.toFixed(2)}px, 0, 0)`;
          stopRef.current = null;
          return false;
        }
        for (let i = 0; i < substeps; i++) {
          stepSpring(xs);
          stepSpring(ss);
        }
        const stretch = Math.min(1.6, Math.max(0, Math.abs(xs.d) * 0.0022 + Math.abs(ss.v) * 0.25));
        const sx = 1 + stretch * (tone === "playful" ? 1.1 : 0.7);
        const sy = 1 / Math.sqrt(sx);
        dot.style.transform = `translate3d(${xs.v.toFixed(2)}px, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
        if (isSpringSettled(xs, 0.08) && isSpringSettled(ss, 0.01)) {
          dot.style.transform = `translate3d(${xs.t.toFixed(2)}px, 0, 0)`;
          stopRef.current = null;
          return false;
        }
        return true;
      });
    };

    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [activeKey, tone, size, reduced]);

  useEffect(() => {
    return () => {
      stopRef.current?.();
      stopRef.current = null;
    };
  }, []);

  return (
    <span
      ref={dotRef}
      aria-hidden="true"
      data-slot="dot-tab-rail"
      className={className ? `tm-tab-dot ${className}` : "tm-tab-dot"}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        bottom: `${offsetY}px`,
      }}
    />
  );
}
