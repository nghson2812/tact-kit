"use client";
/** Text that moves once, for a reason: it arrives, it changes, or it matters. No text waits for its movement. */
import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { prefersReduced } from "./scene.ts";
import { mergeRefs, useIsomorphicLayoutEffect } from "./utils.ts";

/** A heading that never receives an intersection event still appears after this delay. */
const REVEAL_FALLBACK_MS = 800;

/** True from the first time that the element is on the screen. */
function useSeen<E extends Element>() {
  const ref = useRef<E | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (seen) return;
    const node = ref.current;
    const reveal = () => setSeen(true);
    if (!node || typeof window === "undefined") {
      reveal();
      return;
    }

    const printQuery = typeof window.matchMedia === "function" ? window.matchMedia("print") : null;
    if (typeof IntersectionObserver === "undefined" || prefersReduced() || printQuery?.matches) {
      reveal();
      return;
    }

    let done = false;
    let timer = 0;
    let watch: IntersectionObserver | null = null;

    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      window.removeEventListener("beforeprint", finish);
      watch?.disconnect();
      watch = null;
      setSeen(true);
    };

    watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) finish();
      },
      { threshold: 0 },
    );
    watch.observe(node);

    // Reveal at once when the element is already in the viewport or has no layout box,
    // such as in a server-rendered test or a hidden ancestor. Otherwise keep the timeout
    // as a safety net so that text never stays invisible.
    const rect = node.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement?.clientWidth || 0;
    const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 0;
    const hasBox = rect.width > 0 || rect.height > 0;
    const inViewport =
      !hasBox ||
      (rect.top < viewportHeight && rect.bottom > 0 && rect.left < viewportWidth && rect.right > 0);

    window.addEventListener("beforeprint", finish);
    if (inViewport) {
      finish();
    } else {
      timer = window.setTimeout(finish, REVEAL_FALLBACK_MS);
    }

    return () => {
      done = true;
      window.clearTimeout(timer);
      window.removeEventListener("beforeprint", finish);
      watch?.disconnect();
    };
  }, [seen]);

  return [ref, seen] as const;
}

export type HeadingProps = Omit<ComponentPropsWithoutRef<"header">, "children"> & {
  children: string;
  level?: 1 | 2 | 3 | 4;
  /** The heading element to render. It takes priority over `level`. */
  as?: 1 | 2 | 3 | 4 | "h1" | "h2" | "h3" | "h4";
  /** A short line above, for example the section. */
  eyebrow?: ReactNode;
  /** One sentence below. */
  text?: ReactNode;
  /** End with a drop of ink in place of a full stop. */
  dot?: boolean;
};

function headingLevel(as: HeadingProps["as"], level: HeadingProps["level"]): 1 | 2 | 3 | 4 {
  const value = as ?? level ?? 1;
  if (typeof value === "number") return value;
  const parsed = Number(value.slice(1));
  return parsed === 2 || parsed === 3 || parsed === 4 ? parsed : 1;
}

/** The words of a heading. Words rise in order, and the drop lands after the last one. */
function Words({ children, dot }: { children: string; dot: boolean }) {
  const words = children.split(/\s+/).filter(Boolean);
  const last = words.length - 1;
  return words.map((word, i) => {
    // The drop is the full stop that you see. The page text keeps the written one.
    const stop = dot && i === last && word.endsWith(".");
    const body = <span className="tm-heading-word"><span style={wait(words, i)}>{stop ? <>{word.slice(0, -1)}<span className="tm-heading-stop">.</span></> : word}</span></span>;
    // The drop stays on the line of the last word.
    return i === last
      ? <span key={i} className="tm-heading-last">{body}{dot && <span className="tm-heading-dot" style={wait(words, i + 3)} aria-hidden="true" />}</span>
      : <span key={i}>{body} </span>;
  });
}
/** A long heading does not take longer than a short one. */
const wait = (words: readonly string[], i: number) => ({ "--tm-wait": `${Math.round(i * Math.min(55, 330 / words.length))}ms` }) as CSSProperties;

export type RisingTextProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  children: string;
  dot?: boolean;
};

/** The movement of a heading inside a title that you have. It keeps the font of that title. */
export const RisingText = forwardRef<HTMLSpanElement, RisingTextProps>(function RisingText(
  { children, dot = false, className = "", style, ...props },
  ref,
) {
  const [innerRef, seen] = useSeen<HTMLSpanElement>();
  const mergedRef = useMemo(() => mergeRefs(innerRef, ref), [innerRef, ref]);
  return (
    <span
      {...props}
      ref={mergedRef}
      className={`tm tm-rising ${className}`}
      style={style}
      data-seen={seen}
    >
      <Words dot={dot}>{children}</Words>
    </span>
  );
});

/** The header of a page or a section. */
export const Heading = forwardRef<HTMLElement, HeadingProps>(function Heading(
  { children, level = 1, as, eyebrow, text, dot = false, className = "", style, ...props },
  ref,
) {
  const [innerRef, seen] = useSeen<HTMLElement>();
  const mergedRef = useMemo(() => mergeRefs(innerRef, ref), [innerRef, ref]);
  const resolved = headingLevel(as, level);
  const Tag = `h${resolved}` as const;
  const words = children.split(/\s+/).filter(Boolean);
  return (
    <header
      {...props}
      ref={mergedRef}
      className={`tm tm-heading ${className}`}
      style={style}
      data-level={resolved}
      data-seen={seen}
    >
      {eyebrow && <p className="tm-eyebrow">{eyebrow}</p>}
      <Tag><Words dot={dot}>{children}</Words></Tag>
      {text && <p className="tm-heading-text" style={wait(words, words.length + 1)}>{text}</p>}
    </header>
  );
});

type Cell = { key: string; now: string; before?: string; turn: number };

export type RollingTextProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  children: string | number;
};

/** A number or a short text that changes in place. Only the characters that change roll. */
export const RollingText = forwardRef<HTMLSpanElement, RollingTextProps>(function RollingText(
  { children, className = "", style, ...props },
  ref,
) {
  const value = String(children);
  // Numbers keep their last digit in place, and words keep their first letter.
  const numeric = /^[^\p{L}]*\d[^\p{L}]*$/u.test(value);
  const cells = (text: string) => [...text].map((now, i, all) => ({ key: numeric ? `r${all.length - i}` : `l${i}`, now }));
  const [shown, setShown] = useState<{ value: string; cells: Cell[]; down: boolean }>(() => ({ value, cells: cells(value).map((cell) => ({ ...cell, turn: 0 })), down: false }));
  const mergedRef = useMemo(() => mergeRefs(ref), [ref]);
  useIsomorphicLayoutEffect(() => {
    setShown((old) => {
      if (old.value === value) return old;
      const number = (text: string) => Number(text.replace(/[^\d.-]/g, ""));
      const before = new Map(old.cells.map((cell) => [cell.key, cell]));
      return {
        value,
        down: numeric && number(value) < number(old.value),
        cells: cells(value).map((cell) => {
          const was = before.get(cell.key);
          return was?.now === cell.now ? { ...was, before: undefined } : { ...cell, before: prefersReduced() ? undefined : was?.now ?? "", turn: (was?.turn ?? 0) + 1 };
        }),
      };
    });
  });
  return (
    <span
      {...props}
      ref={mergedRef}
      className={`tm tm-rolling ${className}`}
      style={style}
      data-down={shown.down}
    >
      <span className="tm-sr">{value}</span>
      {/* The style sheet writes these characters, so the page has the text only once. */}
      <span aria-hidden="true">
        {shown.cells.map((cell) => (
          <span key={cell.key} className="tm-rolling-cell">
            <span key={cell.turn} data-text={cell.now} className={cell.before === undefined ? undefined : "tm-rolling-in"} />
            {cell.before !== undefined && <span key={`old ${cell.turn}`} data-text={cell.before} className="tm-rolling-out" />}
          </span>
        ))}
      </span>
    </span>
  );
});

export type HighlightProps = ComponentPropsWithoutRef<"mark"> & {
  tone?: "primary" | "success" | "warning";
};

/** A marker stroke under the words that matter. It draws itself when it comes on the screen. */
export const Highlight = forwardRef<HTMLElement, HighlightProps>(function Highlight(
  { children, tone = "primary", className = "", style, ...props },
  ref,
) {
  const [innerRef, seen] = useSeen<HTMLElement>();
  const mergedRef = useMemo(() => mergeRefs(innerRef, ref), [innerRef, ref]);
  return (
    <mark
      {...props}
      ref={mergedRef}
      className={`tm-highlight ${className}`}
      style={style}
      data-tone={tone}
      data-seen={seen}
    >
      {children}
    </mark>
  );
});
