import { useEffect, useRef, useState } from "react";
import { DotCharacter } from "./DotCharacter.tsx";
import type { CompanionTone } from "./moods.ts";

export interface CopyDotButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  tone?: CompanionTone;
  size?: "compact" | "roomy";
  reducedMotion?: boolean;
  onCopy?: (value: string, ok: boolean) => void;
  className?: string;
}

/**
 * Real HTML copy button with an expressive dot pair: on copy, a twin dot slides
 * across with a spring squash while the real label swaps to "Copied".
 */
export function CopyDotButton({
  text,
  label = "Copy link",
  copiedLabel = "Copied",
  tone = "calm",
  size = "roomy",
  reducedMotion,
  onCopy,
  className,
}: CopyDotButtonProps) {
  const [copied, setCopied] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [impulseKey, setImpulseKey] = useState(0);
  const timerRef = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const dotSize = size === "roomy" ? 30 : 24;
  const height = size === "roomy" ? 44 : 36;
  const padX = size === "roomy" ? 10 : 8;

  async function handleClick() {
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false;
    }
    setCopied(true);
    setImpulseKey((k) => k + 1);
    onCopy?.(text, ok);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1900);
  }

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      className={className ? `tm-btn ${className}` : "tm-btn"}
      style={{
        height,
        paddingInline: padX,
        paddingRight: copied ? padX : padX + 6,
        background: copied ? "var(--tact-motion-accent, #1d4ed8)" : undefined,
        borderColor: copied ? "var(--tact-motion-accent, #1d4ed8)" : undefined,
        color: copied ? "var(--tact-motion-accent-fg, #ffffff)" : undefined,
      }}
      aria-live="polite"
    >
      <span
        aria-hidden="true"
        style={{
          display: "inline-flex",
          alignItems: "center",
          position: "relative",
          width: dotSize,
          height: dotSize,
        }}
      >
        <DotCharacter
          size={dotSize}
          tone={tone}
          mood={copied ? "happy" : hovered ? "focus" : "idle"}
          impulseKey={impulseKey}
          impulse={tone === "playful" ? -0.34 : -0.18}
          bodyFill={copied ? "var(--tact-motion-accent-fg, #ffffff)" : "var(--tact-motion-accent, #1d4ed8)"}
          inkFill={copied ? "var(--tact-motion-accent, #1d4ed8)" : "var(--tact-motion-accent-fg, #ffffff)"}
          shadow={false}
          reducedMotion={reducedMotion}
          trackPointer={!copied}
        />
      </span>
      <span className="tm-label-swap" style={{ minWidth: "4.75rem" }}>
        <span className={copied ? "tm-label-hidden" : "tm-label-visible"}>{label}</span>
        <span className={copied ? "tm-label-visible" : "tm-label-hidden"}>{copiedLabel}</span>
      </span>
      <span
        aria-hidden="true"
        style={{
          display: "inline-flex",
          width: copied ? Math.round(dotSize * 0.78) : 0,
          marginLeft: copied ? 0 : -10,
          opacity: copied ? 1 : 0,
          overflow: "visible",
          transition: reducedMotion
            ? "none"
            : "width 240ms cubic-bezier(0.2, 0.9, 0.3, 1.15), margin-left 240ms cubic-bezier(0.2, 0.9, 0.3, 1.15), opacity 180ms ease",
        }}
      >
        <DotCharacter
          size={Math.round(dotSize * 0.78)}
          tier="compact"
          tone={tone}
          mood={copied ? "done" : "idle"}
          impulseKey={impulseKey}
          impulse={0.28}
          bodyFill="var(--tact-motion-accent-fg, #ffffff)"
          inkFill="var(--tact-motion-accent, #1d4ed8)"
          shadow={false}
          reducedMotion={reducedMotion}
          trackPointer={false}
        />
      </span>
      <span className="tm-sr-only" role="status">
        {copied ? copiedLabel : ""}
      </span>
    </button>
  );
}
