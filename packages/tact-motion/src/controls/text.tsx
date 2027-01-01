/** Text that moves once, for a reason: it arrives, it changes, or it matters. No text waits for its movement. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { prefersReduced } from "./scene.ts";

/** True from the first time that the element is on the screen. */
function useSeen<E extends Element>() {
  const ref = useRef<E>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect();
      setSeen(true);
    }, { threshold: 0.4 });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, seen] as const;
}

export type HeadingProps = {
  children: string;
  level?: 1 | 2 | 3;
  /** A short line above, for example the section. */
  eyebrow?: ReactNode;
  /** One sentence below. */
  text?: ReactNode;
  /** End with a drop of ink in place of a full stop. */
  dot?: boolean;
  className?: string;
};

/** The header of a page or a section. The words rise in order, and the drop lands after the last one. */
export function Heading({ children, level = 1, eyebrow, text, dot = false, className = "" }: HeadingProps) {
  const [ref, seen] = useSeen<HTMLElement>();
  const Tag = `h${level}` as const;
  const words = children.split(/\s+/).filter(Boolean);
  // A long heading does not take longer than a short one.
  const step = Math.min(55, 330 / words.length);
  const wait = (i: number) => ({ "--tm-wait": `${Math.round(i * step)}ms` }) as CSSProperties;
  const last = words.length - 1;
  return (
    <header ref={ref} className={`tm tm-heading ${className}`} data-level={level} data-seen={seen}>
      {eyebrow && <p className="tm-eyebrow">{eyebrow}</p>}
      <Tag>
        {words.map((word, i) => {
          const body = <span className="tm-heading-word"><span style={wait(i)}>{word}</span></span>;
          // The drop stays on the line of the last word.
          return i === last
            ? <span key={i} className="tm-heading-last">{body}{dot && <span className="tm-heading-dot" style={wait(i + 3)} aria-hidden="true" />}</span>
            : <span key={i}>{body} </span>;
        })}
      </Tag>
      {text && <p className="tm-heading-text" style={wait(last + 2)}>{text}</p>}
    </header>
  );
}

type Cell = { key: string; now: string; before?: string; turn: number };

/** A number or a short text that changes in place. Only the characters that change roll. */
export function RollingText({ children, className = "" }: { children: string | number; className?: string }) {
  const value = String(children);
  // Numbers keep their last digit in place, and words keep their first letter.
  const numeric = /^[^\p{L}]*\d[^\p{L}]*$/u.test(value);
  const cells = (text: string) => [...text].map((now, i, all) => ({ key: numeric ? `r${all.length - i}` : `l${i}`, now }));
  const [shown, setShown] = useState<{ value: string; cells: Cell[]; down: boolean }>(() => ({ value, cells: cells(value).map((cell) => ({ ...cell, turn: 0 })), down: false }));
  useLayoutEffect(() => {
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
    <span className={`tm tm-rolling ${className}`} data-down={shown.down}>
      <span className="tm-sr">{value}</span>
      <span aria-hidden="true">
        {shown.cells.map((cell) => (
          <span key={cell.key} className="tm-rolling-cell">
            <span key={cell.turn} className={cell.before === undefined ? undefined : "tm-rolling-in"}>{cell.now}</span>
            {cell.before !== undefined && <span key={`old ${cell.turn}`} className="tm-rolling-out">{cell.before}</span>}
          </span>
        ))}
      </span>
    </span>
  );
}

/** A marker stroke under the words that matter. It draws itself when it comes on the screen. */
export function Highlight({ children, tone = "primary", className = "" }: { children: ReactNode; tone?: "primary" | "success" | "warning"; className?: string }) {
  const [ref, seen] = useSeen<HTMLElement>();
  return <mark ref={ref} className={`tm-highlight ${className}`} data-tone={tone} data-seen={seen}>{children}</mark>;
}
