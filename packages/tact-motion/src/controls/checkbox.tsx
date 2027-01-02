"use client";
import { forwardRef, useEffect, useMemo, useRef, type ChangeEvent, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, snapSpring, useScene, type Size } from "./scene.ts";
import { PENCIL, Pencil, Sparkles, drawSparkles, place } from "./things.tsx";
import { composeHandlers, mergeRefs, useControllableState } from "./utils.ts";

type Point = { x: number; y: number };
/** One part of the trip: a drawn stroke, or a hop through the air. */
type Leg = { a: Point; b: Point; long: number; speed: number; kind: "check" | "line" | "air" };
const CHECK: Point[] = [{ x: 15, y: 27 }, { x: 23, y: 35.5 }, { x: 38, y: 17.5 }];
const MID = 26;
const REACH = { x: 37, y: -33 };

/**
 * Ink lives in the box. He draws the check mark, runs along the words and strikes them.
 * One distance describes the whole trip, so a change of mind turns him round on the spot.
 */
class CheckboxScene extends Scene {
  ink = new Ink(this, "ink", MID, MID, 0);
  private fill = this.spring(0, 420, 26);
  private pencil = this.spring(0, 380, 24);
  /** 0 writes with the tip. 1 rubs with the eraser. */
  private flip = this.spring(0, 260, 22);
  private legs: Leg[] = [];
  private total = 0;
  private at = 0;
  private speed = 0;
  private way: 1 | -1 = -1;
  private phase: "rest" | "ready" | "go" | "bye" = "rest";
  private popAt = -9;
  private hover = false;
  /** The person pressed this box. A parent box can also change because of its children. */
  pressed = false;
  private watch: ResizeObserver | null = null;

  constructor(private on: boolean, private mixed: boolean, private strike: boolean) {
    super();
    snapSpring(this.fill, on || mixed ? 1 : 0);
    for (const axis of [this.ink.x, this.ink.y]) {
      axis.k = 620;
      axis.c = 36;
    }
    this.way = on ? 1 : -1;
  }

  override mount(root: HTMLElement) {
    const stop = super.mount(root);
    // The words can wrap again while the box keeps its size.
    if (typeof ResizeObserver !== "undefined") {
      this.watch = new ResizeObserver(() => {
        this.layout();
        this.wake();
      });
      this.watch.observe(root.parentElement!);
    }
    const label = root.parentElement!;
    const enter = (event: PointerEvent) => event.pointerType === "mouse" && this.peek(true);
    const leave = () => this.peek(false);
    label.addEventListener("pointerenter", enter);
    label.addEventListener("pointerleave", leave);
    return () => {
      this.watch?.disconnect();
      label.removeEventListener("pointerenter", enter);
      label.removeEventListener("pointerleave", leave);
      stop();
    };
  }

  protected override layout() {
    const done = this.total > 0 ? this.at / this.total : this.on ? 1 : 0;
    const legs: Leg[] = [];
    const add = (kind: Leg["kind"], a: Point, b: Point, speed: number) => {
      const long = Math.hypot(b.x - a.x, b.y - a.y);
      legs.push({ a, b, long, kind, speed: kind === "air" ? long / 0.17 : speed });
    };
    add("check", CHECK[0]!, CHECK[1]!, 130);
    add("check", CHECK[1]!, CHECK[2]!, 190);
    if (this.strike) {
      const lines = this.lines();
      const speed = Math.max(880, lines.reduce((sum, line) => sum + line.b.x - line.a.x, 0) / 0.85);
      let from = CHECK[2]!;
      for (const line of lines) {
        add("air", from, line.a, 0);
        add("line", line.a, line.b, speed);
        from = line.b;
      }
    }
    this.legs = legs;
    this.total = legs.reduce((sum, leg) => sum + leg.long, 0);
    this.at = done * this.total;
  }
  /** The middle of each line of words, in stage units. */
  private lines() {
    const words = this.root.nextElementSibling;
    if (!words) return [];
    const range = document.createRange();
    range.selectNodeContents(words);
    const box = this.root.getBoundingClientRect();
    const lines: { left: number; right: number; top: number; bottom: number }[] = [];
    for (const rect of range.getClientRects()) {
      if (rect.width < 1) continue;
      const same = lines.find((line) => rect.top < line.bottom - 4 && rect.bottom > line.top + 4);
      if (same) {
        same.left = Math.min(same.left, rect.left);
        same.right = Math.max(same.right, rect.right);
      } else lines.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
    }
    return lines.map((line) => {
      const y = ((line.top + line.bottom) / 2 - box.top) / this.s + 2;
      return { a: { x: (line.left - box.left) / this.s - 4, y }, b: { x: (line.right - box.left) / this.s + 4, y } };
    });
  }

  private peek(hover: boolean) {
    this.hover = hover;
    if (this.phase !== "rest" || this.quiet) return;
    const show = hover && !this.on && !this.mixed;
    if (show) {
      snapSpring(this.ink.x, MID);
      snapSpring(this.ink.y, MID);
      this.ink.feel("normal");
    }
    this.ink.r.t = show ? 19 : 0;
    this.wake();
  }

  set(on: boolean, mixed: boolean) {
    if (on === this.on && mixed === this.mixed) return;
    const follows = (mixed || this.mixed) && !this.pressed;
    this.pressed = false;
    this.mixed = mixed;
    this.wake();
    if (on === this.on) return;
    this.on = on;
    this.layout();
    if (follows || mixed) {
      // Only the box that was pressed gets an Ink. A box that follows it just changes.
      this.drop();
      this.phase = "rest";
      this.at = on ? this.total : 0;
      this.pencil.t = this.ink.r.t = 0;
      return;
    }
    this.drop();
    this.way = on ? 1 : -1;
    const { ink } = this;
    const hidden = ink.r.v < 6;
    if (hidden) {
      const start = on ? { x: MID, y: MID } : this.body(this.tip().at);
      snapSpring(ink.x, start.x);
      snapSpring(ink.y, start.y);
    }
    this.pencil.t = 1;
    this.flip.t = on ? 0 : 1;
    if (hidden) snapSpring(this.flip, this.flip.t);
    // On the way back he is at the end of the words at once, so the eye goes there first.
    if (hidden && !on) ink.r.v = 15;
    ink.r.t = 25;
    ink.feel(on ? "determined" : "alert");
    ink.kick(-5);
    if (this.phase === "go") {
      // He skids first. The speed changes in `step`.
      ink.feel("shock");
      this.cue("focus", 0.2, () => ink.feel(on ? "determined" : "alert"));
      return;
    }
    this.phase = "ready";
    this.cue("go", on ? 0.13 : 0.09, () => (this.phase = "go"));
  }

  /** Where the pencil touches, and the leg he is on. */
  private tip() {
    let rest = clamp(this.at, 0, this.total);
    let leg = this.legs[0]!;
    for (leg of this.legs) {
      if (rest <= leg.long) break;
      rest -= leg.long;
    }
    const u = clamp(rest / leg.long);
    const lift = leg.kind === "air" ? 4 * 20 * u * (1 - u) : 0;
    return { leg, at: { x: mix(leg.a.x, leg.b.x, u), y: mix(leg.a.y, leg.b.y, u) - lift } };
  }
  private body(tip: Point) {
    return { x: tip.x + REACH.x, y: tip.y + REACH.y };
  }

  private arrive() {
    const { ink } = this;
    this.phase = "bye";
    this.speed = 0;
    this.pencil.t = 0;
    if (this.way === 1) {
      ink.feel("joy");
      ink.look(0, 0);
      ink.y.d = -620;
      this.cue("pop", 0.4, () => {
        ink.r.t = 0;
        this.popAt = this.time;
      });
    } else {
      // Back home: a dive into the empty box.
      ink.feel("joy");
      ink.look(0, 0);
      ink.x.t = ink.y.t = MID;
      ink.y.d = -420;
      ink.r.t = this.hover ? 19 : 0;
    }
    this.cue("rest", 0.7, () => {
      this.phase = "rest";
      ink.feel("normal");
      this.peek(this.hover);
    });
  }

  protected override busy() {
    return this.phase === "go" && !this.quiet;
  }
  protected override step(dt: number) {
    const { ink } = this;
    // The box empties when he has rubbed out the check, not before he gets there.
    this.fill.t = this.on || this.mixed || (this.at > 0 && !this.quiet) ? 1 : 0;
    if (this.quiet) {
      this.at = this.on ? this.total : 0;
      this.phase = "rest";
      ink.r.t = this.pencil.t = 0;
      return;
    }
    if (this.phase === "go") {
      const { leg } = this.tip();
      const wish = this.way * leg.speed;
      const grip = Math.max(3200, Math.abs(leg.speed) * 8) * dt;
      this.speed += clamp(wish - this.speed, -grip, grip);
      this.at += this.speed * dt;
      if (this.at >= this.total && this.way === 1) {
        this.at = this.total;
        this.arrive();
      } else if (this.at <= 0 && this.way === -1) {
        this.at = 0;
        this.arrive();
      }
      this.at = clamp(this.at, 0, this.total);
    }
    if (this.phase === "ready" || this.phase === "go") {
      const { at, leg } = this.tip();
      const body = this.body(at);
      const bounce = leg.kind === "line" ? 7 * Math.abs(Math.sin(this.at / 26)) : 0;
      ink.x.t = body.x;
      ink.y.t = body.y - bounce;
      ink.look(-0.55, 0.6);
      ink.tilt.t = leg.kind === "line" ? 10 * this.way : 0;
    } else {
      ink.tilt.t = 0;
      if (this.phase === "rest") ink.lookAt(this.pointer);
    }
  }
  protected draw() {
    const { ink } = this;
    if (this.quiet) this.at = this.on ? this.total : 0;
    this.part("fill").setAttribute("r", (MID * clamp(this.fill.v)).toFixed(2));
    let rest = this.at;
    let check = "";
    let line = "";
    for (const leg of this.legs) {
      if (rest <= 0) break;
      const u = clamp(rest / leg.long);
      const d = `M${leg.a.x.toFixed(2)} ${leg.a.y.toFixed(2)}L${mix(leg.a.x, leg.b.x, u).toFixed(2)} ${mix(leg.a.y, leg.b.y, u).toFixed(2)}`;
      if (leg.kind === "check") check += check ? d.slice(d.indexOf("L")) : d;
      if (leg.kind === "line") line += d;
      rest -= leg.long;
    }
    const mixed = this.mixed && !this.on;
    this.part("check").setAttribute("d", mixed ? "M16 26H36" : check || "M0 0");
    this.part("check").style.opacity = mixed || check ? "1" : "0";
    this.part("strike").setAttribute("d", line || "M0 0");
    this.part("strike").style.opacity = line ? "1" : "0";
    const tip = this.tip().at;
    const angle = (Math.atan2(ink.y.v - tip.y, ink.x.v - tip.x) * 180) / Math.PI;
    // The pencil turns round its own middle, so the eraser takes the place of the tip.
    const pencil = this.part("pencil");
    place(pencil, tip.x, tip.y, clamp(this.pencil.v, 0, 1.15), angle);
    pencil.setAttribute("transform", `${pencil.getAttribute("transform")} rotate(${(180 * this.flip.v).toFixed(1)} ${PENCIL / 2} 0)`);
    drawSparkles(this.part("sparks"), ink.x.v, ink.y.v, this.quiet ? 1 : clamp((this.time - this.popAt) / 0.4));
    ink.draw();
  }
}

export type CheckboxProps = Omit<
  ComponentProps<"input">,
  "size" | "type" | "checked" | "defaultChecked" | "children" | "className" | "style"
> & {
  children: ReactNode;
  /** Controlled state. Leave unset to use `defaultChecked` and internal state. */
  checked?: boolean | "indeterminate";
  /** Initial state when `checked` is not set. */
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Strike the words when the box is checked, for example in a to-do list. */
  strike?: boolean;
  size?: Size;
  /** Applied to the root `<label>` wrapper, not the native `<input>`. */
  className?: string;
  /** Applied to the root `<label>` wrapper, not the native `<input>`. */
  style?: CSSProperties;
};

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { children, checked, defaultChecked = false, onCheckedChange, strike = false, size = "default", className = "", style, onChange, disabled, ...props },
  forwardedRef,
) {
  const [state, setState] = useControllableState<boolean | "indeterminate">({
    value: checked,
    defaultValue: defaultChecked,
    onChange: (next) => onCheckedChange?.(next === true),
  });
  const on = state === true;
  const mixed = state === "indeterminate";
  const [root, scene] = useScene<HTMLSpanElement, CheckboxScene>(() => new CheckboxScene(on, mixed, strike));
  const input = useRef<HTMLInputElement>(null);
  const setInputRef = useMemo(() => mergeRefs(input, forwardedRef), [forwardedRef]);
  useEffect(() => {
    if (input.current) input.current.indeterminate = mixed;
    scene.set(on, mixed);
  }, [scene, on, mixed]);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    scene.pressed = true;
    setState(event.target.checked);
  };
  return (
    <label
      className={`tm tm-checkbox ${className}`}
      style={style}
      data-size={size}
      data-struck={(strike && on) || undefined}
      data-disabled={disabled || undefined}
    >
      <span ref={root} className="tm-box">
        <input
          {...props}
          ref={setInputRef}
          type="checkbox"
          disabled={disabled}
          checked={on}
          onChange={composeHandlers<ChangeEvent<HTMLInputElement>>(onChange, handleChange)}
        />
        <svg className="tm-stage" aria-hidden="true">
          <circle data-p="fill" className="tm-fill-primary" cx={MID} cy={MID} />
          <path data-p="check" className="tm-tick" />
          <path data-p="strike" className="tm-strike" />
          <Sparkles />
          <Pencil />
          <InkShape name="ink" />
        </svg>
      </span>
      <span className="tm-checkbox-words"><span>{children}</span></span>
    </label>
  );
});
Checkbox.displayName = "Checkbox";
