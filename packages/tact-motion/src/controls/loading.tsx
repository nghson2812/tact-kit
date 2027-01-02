"use client";
import { forwardRef, useEffect, useMemo, type ComponentPropsWithoutRef } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, useScene, type Size } from "./scene.ts";
import { Sparkles, drawSparkles } from "./things.tsx";
import { mergeRefs } from "./utils.ts";

const MID = 32;
const FLIGHT = 0.6;
const HOLD = 0.17;
const BEAT = FLIGHT + HOLD;
const SIDE = [{ x: MID - 23, y: 35 }, { x: MID + 23, y: 35 }] as const;
const HEAD = { x: MID, y: 20 };
type Point = { x: number; y: number };
type Dot = { t: number; from: Point; to: Point; side: 0 | 1; size: number; caught: boolean };

/** The three loading dots are real things here: Ink has to keep them in the air. */
class LoadingScene extends Scene {
  protected override readonly high = 60;
  ink = new Ink(this, "ink", MID, 41, 17.5);
  private done = false;
  private since = 0;
  private slipAt = 5;
  private spark = -9;
  private dots: Dot[] = [];

  constructor() {
    super();
    this.deal();
  }
  private deal() {
    this.dots = [0, 1, 2].map((i) => {
      const side = (i % 2) as 0 | 1;
      return { t: -i * BEAT * (2 / 3), from: SIDE[side], to: SIDE[side === 0 ? 1 : 0], side, size: 0, caught: false };
    });
    this.since = 0;
    this.slipAt = 5;
    this.ink.feel("alert");
  }
  set(done: boolean) {
    if (done === this.done) return;
    this.done = done;
    this.drop();
    this.ink.tilt.t = 0;
    if (!done) this.deal();
    else if (this.quiet) this.ink.feel("joy");
    this.wake();
  }

  /** A dot comes down: throw it back, let it fall on his head, or catch it for good. */
  private landed(dot: Dot) {
    const { ink } = this;
    const onHead = dot.to === HEAD;
    if (this.done) {
      dot.caught = true;
      ink.kick(3);
      if (this.dots.every((other) => other.caught)) {
        ink.look(0, 0);
        ink.feel("joy");
        ink.y.d = -210;
        this.spark = this.time;
        this.cue("calm", 1.6, () => ink.feel("normal"));
      }
      return;
    }
    dot.from = dot.to;
    dot.t = onHead ? HOLD : 0;
    if (onHead) {
      ink.kick(8);
      ink.feel("dazed");
      this.cue("recover", 0.7, () => ink.feel("determined"));
      this.cue("focus", 1.7, () => ink.feel("alert"));
      dot.to = SIDE[dot.side];
      return;
    }
    dot.side = dot.side === 0 ? 1 : 0;
    // He nudges each throw with his body.
    ink.kick(2.1);
    ink.tilt.d += dot.from === SIDE[0] ? 60 : -60;
    if (this.since > this.slipAt) {
      this.slipAt = this.since + 7;
      dot.to = HEAD;
      // The next landing on this side keeps the rhythm of the other two.
    } else dot.to = SIDE[dot.side];
  }

  protected override busy() {
    return !this.quiet && (!this.done || this.dots.some((dot) => !dot.caught));
  }
  protected override step(dt: number) {
    if (this.quiet) return;
    this.since += dt;
    let top: Dot | null = null;
    for (const dot of this.dots) {
      if (dot.caught) {
        dot.size = Math.max(0, dot.size - dt * 9);
        continue;
      }
      dot.t += dt;
      dot.size = Math.min(1, dot.size + (dot.t > -0.1 ? dt * 7 : 0));
      if (dot.t >= BEAT) this.landed(dot);
      if (!top || this.point(dot).y < this.point(top).y) top = dot;
    }
    // He watches the highest dot. That is the one that can fall on him.
    if (top && !this.dots.every((dot) => dot.caught)) {
      const at = this.point(top);
      this.ink.look((at.x - MID) / 22, (at.y - 34) / 24);
    }
  }
  private point(dot: Dot): Point {
    const u = clamp((dot.t - HOLD) / FLIGHT);
    const rest = clamp(dot.t / HOLD);
    const to = this.done ? { x: MID, y: 38 } : dot.to;
    const dip = u === 0 ? 3 * Math.sin(rest * Math.PI) : 0;
    return { x: mix(dot.from.x, to.x, u), y: mix(dot.from.y, to.y, u) - 4 * 28 * u * (1 - u) + dip };
  }
  protected draw() {
    [...this.part("dots").children].forEach((node, i) => {
      const dot = this.dots[i]!;
      const at = this.quiet ? { x: MID + (i - 1) * 15, y: 12 } : this.point(dot);
      node.setAttribute("cx", at.x.toFixed(2));
      node.setAttribute("cy", at.y.toFixed(2));
      node.setAttribute("r", (4.7 * (this.quiet ? (this.done ? 0 : 1) : dot.size)).toFixed(2));
    });
    drawSparkles(this.part("sparks"), MID, 36, this.quiet ? 1 : clamp((this.time - this.spark) / 0.55));
    this.ink.draw();
  }
}

export type LoadingProps = Omit<ComponentPropsWithoutRef<"div">, "children"> & {
  /** What loads, in words. */
  label: string;
  /** Set it for the short moment before the content replaces the loader. */
  done?: boolean;
  doneLabel?: string;
  /** Show Ink only. A screen reader still gets the label. */
  hideLabel?: boolean;
  size?: Size;
};

export const Loading = forwardRef<HTMLDivElement, LoadingProps>(function Loading(
  { label, done = false, doneLabel = "Ready", hideLabel = false, size = "default", className = "", style, role, ...props },
  ref,
) {
  const [root, scene] = useScene<HTMLSpanElement, LoadingScene>(() => new LoadingScene());
  const mergedRef = useMemo(() => mergeRefs<HTMLDivElement>(ref), [ref]);
  useEffect(() => scene.set(done), [scene, done]);
  return (
    <div
      {...props}
      ref={mergedRef}
      className={`tm tm-loading ${className}`}
      style={style}
      data-size={size}
      role={role ?? "status"}
    >
      <span ref={root} className="tm-juggle" aria-hidden="true">
        <svg className="tm-stage">
          <Sparkles />
          <InkShape name="ink" />
          <g data-p="dots"><circle className="tm-dot" /><circle className="tm-dot" /><circle className="tm-dot" /></g>
        </svg>
      </span>
      <span className={hideLabel ? "tm-sr" : "tm-loading-label"}>{done ? doneLabel : label}</span>
    </div>
  );
});
