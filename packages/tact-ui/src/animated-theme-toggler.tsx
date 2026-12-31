import * as React from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "@phosphor-icons/react";
import { Button } from "./button";
import { cn } from "./cn";
import { usePrefersReducedMotion } from "./reduced-motion";

export type ThemeTransitionShape = "circle" | "square" | "diamond";

export interface AnimatedThemeTogglerProps
  extends Omit<React.ComponentProps<typeof Button>, "onClick" | "onToggle"> {
  duration?: number;
  shape?: ThemeTransitionShape;
  fromCenter?: boolean;
  /** localStorage key used to persist the selected theme (default: "theme"). */
  storageKey?: string;
  onToggle?: (nextTheme: "light" | "dark") => void;
}

function readIsDark(): boolean {
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  return (
    root.classList.contains("dark") ||
    (!root.classList.contains("light") &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

function buildClipPath(
  shape: ThemeTransitionShape,
  x: number,
  y: number,
): [string, string] {
  if (shape === "square") {
    return [
      `inset(${y.toFixed(2)}% ${(100 - x).toFixed(2)}% ${(100 - y).toFixed(2)}% ${x.toFixed(2)}%)`,
      "inset(0% 0% 0% 0%)",
    ];
  }
  if (shape === "diamond") {
    const reach = Math.max(x, 100 - x) + Math.max(y, 100 - y);
    return [
      `polygon(${x.toFixed(2)}% ${y.toFixed(2)}%, ${x.toFixed(2)}% ${y.toFixed(2)}%, ${x.toFixed(2)}% ${y.toFixed(2)}%, ${x.toFixed(2)}% ${y.toFixed(2)}%)`,
      `polygon(${x.toFixed(2)}% ${(y - reach).toFixed(2)}%, ${(x + reach).toFixed(2)}% ${y.toFixed(2)}%, ${x.toFixed(2)}% ${(y + reach).toFixed(2)}%, ${(x - reach).toFixed(2)}% ${y.toFixed(2)}%)`,
    ];
  }
  const maxRadius = Math.hypot(Math.max(x, 100 - x), Math.max(y, 100 - y));
  return [
    `circle(0% at ${x.toFixed(2)}% ${y.toFixed(2)}%)`,
    `circle(${maxRadius.toFixed(2)}% at ${x.toFixed(2)}% ${y.toFixed(2)}%)`,
  ];
}

/**
 * Toggles light and dark theme with an optional View Transition clip-path
 * reveal, falling back to an immediate swap under reduced motion.
 */
export function AnimatedThemeToggler({
  className,
  variant = "outline",
  duration = 300,
  shape = "circle",
  fromCenter = false,
  storageKey = "theme",
  onToggle,
  "aria-label": ariaLabel = "Switch light or dark theme",
  title,
  ...props
}: AnimatedThemeTogglerProps) {
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const reduced = usePrefersReducedMotion();
  const [isDark, setIsDark] = React.useState(readIsDark);

  React.useEffect(() => {
    setIsDark(readIsDark());
    if (typeof document === "undefined") return;

    const observer = new MutationObserver(() => {
      setIsDark(readIsDark());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const query =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : undefined;
    const onMediaChange = () => setIsDark(readIsDark());
    query?.addEventListener("change", onMediaChange);

    return () => {
      observer.disconnect();
      query?.removeEventListener("change", onMediaChange);
    };
  }, []);

  const applyTheme = React.useCallback(
    (nextTheme: "light" | "dark") => {
      try {
        localStorage.setItem(storageKey, nextTheme);
      } catch {
        // Ignore storage failures in restricted contexts.
      }
      document.documentElement.className = nextTheme;
      setIsDark(nextTheme === "dark");
      onToggle?.(nextTheme);
    },
    [onToggle, storageKey],
  );

  const handleToggle = React.useCallback(async () => {
    const nextTheme = readIsDark() ? "light" : "dark";
    const startViewTransition =
      typeof document !== "undefined" &&
      typeof document.startViewTransition === "function"
        ? document.startViewTransition.bind(document)
        : undefined;

    if (reduced || !startViewTransition) {
      applyTheme(nextTheme);
      return;
    }

    let x = 50;
    let y = 50;
    if (!fromCenter && buttonRef.current && typeof window !== "undefined") {
      const rect = buttonRef.current.getBoundingClientRect();
      x = ((rect.left + rect.width / 2) / Math.max(window.innerWidth, 1)) * 100;
      y = ((rect.top + rect.height / 2) / Math.max(window.innerHeight, 1)) * 100;
    }

    const [clipStart, clipEnd] = buildClipPath(shape, x, y);
    const root = document.documentElement;
    root.dataset.magicuiThemeVt = "active";

    try {
      const transition = startViewTransition(() => {
        flushSync(() => {
          applyTheme(nextTheme);
        });
      });
      if (typeof transition.finished?.finally === "function") {
        void transition.finished.finally(() => {
          delete root.dataset.magicuiThemeVt;
        });
      }
      await transition.ready;
      if (typeof root.animate === "function") {
        root.animate(
          { clipPath: [clipStart, clipEnd] },
          {
            duration,
            easing: "ease-in-out",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      }
      if (typeof transition.finished?.finally !== "function") {
        delete root.dataset.magicuiThemeVt;
      }
    } catch {
      delete root.dataset.magicuiThemeVt;
      applyTheme(nextTheme);
    }
  }, [applyTheme, duration, fromCenter, reduced, shape]);

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant={variant}
      className={cn(
        "size-11 md:size-8 pointer-coarse:md:size-11 shrink-0 px-0",
        className,
      )}
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
      onClick={handleToggle}
      {...props}
    >
      {isDark ? (
        <Sun size={18} aria-hidden="true" />
      ) : (
        <Moon size={18} aria-hidden="true" />
      )}
    </Button>
  );
}
