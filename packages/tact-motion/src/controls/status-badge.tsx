"use client";
import { forwardRef, isValidElement, useMemo, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Scene, clamp, prefersReduced, snapSpring, tune, useScene } from "./scene.ts";
import { mergeRefs, useIsomorphicLayoutEffect } from "./utils.ts";

export type BadgeTone = "neutral" | "new" | "working" | "success" | "warning" | "error";
const X = 26;
/** The size of the dot for each meaning. A sign needs more room than a plain dot. */
const SIZE: Record<BadgeTone, number> = { neutral: 7, new: 7, working: 6, success: 14, warning: 14, error: 14 };

/** One drop of ink that takes the form of each status. */
class BadgeScene extends Scene {
  private r;
  private squash = this.spring(0, 560, 13);
  private mark;
  private width = this.spring(0, 260, 25);
  private moving = false;
  shown: BadgeTone;

  constructor(private tone: BadgeTone) {
    super();
    this.shown = tone;
    this.r = this.spring(SIZE[tone], 420, 17);
    this.mark = this.spring(1, 240, 24);
  }
  set(tone: BadgeTone) {
    if (tone === this.tone) return;
    this.tone = tone;
    this.drop();
    this.mark.t = 0;
    tune(this.r, 3.5, 700, 40);
    const turn = () => {
      this.shown = tone;
      tune(this.r, SIZE[tone], 420, 15);
      snapSpring(this.mark, 0);
      this.squash.d = 5;
      this.cue("sign", 0.1, () => (this.mark.t = 1));
    };
    if (this.quiet) turn();
    else this.cue("turn", 0.11, turn);
    this.wake();
  }
  /** The badge grows or shrinks to the new word. */
  resize(from: number, to: number) {
    snapSpring(this.width, from);
    this.width.t = to;
    this.moving = true;
    this.wake();
  }
  protected draw() {
    const badge = this.root.parentElement!;
    if (this.moving) {
      this.moving = Math.abs(this.width.v - this.width.t) > 0.2 || Math.abs(this.width.d) > 1;
      badge.style.width = this.moving ? `${this.width.v.toFixed(2)}px` : "";
    }
    const wide = 1 + clamp(this.squash.v, -0.25, 0.35);
    const dot = this.part("dot");
    dot.setAttribute("rx", Math.max(1, this.r.v * wide).toFixed(2));
    dot.setAttribute("ry", Math.max(1, this.r.v / wide).toFixed(2));
    const m = clamp(this.mark.v);
    for (const name of ["success", "warning", "error"] as const) {
      const sign = this.part(name);
      sign.style.opacity = name === this.shown && m > 0.02 ? "1" : "0";
      sign.style.strokeDashoffset = (26 * (1 - m)).toFixed(2);
    }
    this.part("orbit").style.opacity = this.shown === "working" ? m.toFixed(3) : "0";
  }
}

/** The words of a node. A change of the words starts the roll. */
function wordsOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(wordsOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return wordsOf(node.props.children);
  return String(node);
}

export type StatusBadgeProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  tone?: BadgeTone;
  /** The status in one or two words. Color is never the only sign. */
  children: ReactNode;
};

/** A status in a list. When it changes, the dot takes a new form and the word rolls over. */
export const StatusBadge = forwardRef<HTMLSpanElement, StatusBadgeProps>(function StatusBadge(
  { tone = "neutral", children, className = "", style, ...props },
  ref,
) {
  const [mark, scene] = useScene<HTMLSpanElement, BadgeScene>(() => new BadgeScene(tone));
  const mergedRef = useMemo(() => mergeRefs<HTMLSpanElement>(ref), [ref]);
  const words = wordsOf(children);
  const last = useRef({ words, children });
  const width = useRef(0);
  const [old, setOld] = useState<{ words: string; children: ReactNode } | null>(null);
  useIsomorphicLayoutEffect(() => {
    const node = mark.current!.parentElement!;
    if (last.current.words !== words) {
      const from = node.style.width ? node.offsetWidth : width.current;
      node.style.width = "";
      // A hidden badge runs no animation, so its old word would stay.
      if (!prefersReduced() && node.offsetWidth) {
        scene.resize(from, node.offsetWidth);
        setOld(last.current);
      }
    }
    last.current = { words, children };
    if (!node.style.width) width.current = node.offsetWidth;
  }, [children, mark, scene, words]);
  useIsomorphicLayoutEffect(() => scene.set(tone), [scene, tone]);
  return (
    <span {...props} ref={mergedRef} className={`tm tm-status ${className}`} style={style} data-tone={tone}>
      <span ref={mark} className="tm-status-mark" data-slot="status-dot" data-tone={tone} aria-hidden="true">
        <svg className="tm-stage">
          <g transform={`translate(${X} 26)`}>
            <ellipse data-p="dot" className="tm-status-dot" />
            <g data-p="orbit"><path className="tm-status-orbit" d="M0 -14A14 14 0 0 1 14 0" /></g>
            <path data-p="success" className="tm-status-sign" d="M-6 0.6L-1.7 5L6.2 -4.6" />
            <path data-p="warning" className="tm-status-sign" d="M0 -7V1.6M0 6.9V7" />
            <path data-p="error" className="tm-status-sign" d="M-4.8 -4.8L4.8 4.8M4.8 -4.8L-4.8 4.8" />
          </g>
        </svg>
      </span>
      <span className="tm-status-words">
        <span key={words} className={old ? "tm-status-new" : undefined}>{children}</span>
        {old && <span key={`old ${old.words}`} className="tm-status-old" aria-hidden="true" onAnimationEnd={() => setOld(null)}>{old.children}</span>}
      </span>
    </span>
  );
});
