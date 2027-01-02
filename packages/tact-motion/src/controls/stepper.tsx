"use client";
import { forwardRef, useId, useMemo, useState, type ComponentPropsWithoutRef } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, smoothstep, useScene, type Size } from "./scene.ts";
import { mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

export type StepperProps = Omit<ComponentPropsWithoutRef<"div">, "children" | "defaultValue" | "onChange"> & {
  label?: string;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  size?: Size;
  labels?: { decrement?: string; increment?: string };
};

const SMALL = 13;
const BIG = 17.5;
/** The time a drop needs between a button and Ink. */
const FLIGHT = 0.2;
const DROPS = 4;

/**
 * Ink holds the number. Plus feeds him a drop and minus takes one out, so he grows and shrinks.
 * At a limit he opens his eyes and shakes his head.
 */
class BellyScene extends Scene {
  protected override readonly high = 0;
  readonly ink = new Ink(this, "ink", 0, 0, SMALL);
  private readonly roll = this.spring(0, 300, 20);
  private readonly open = this.spring(0, 320, 22);
  private readonly half = this.spring(SMALL, 300, 22);
  private drops: { side: 1 | -1; at: number }[] = [];
  private refused = -9;
  private middle = 0;
  private reach = 48;
  private text = "";

  constructor() {
    super();
    const { ink } = this;
    ink.shadow = ink.grounded = false;
    ink.awake = 0;
    ink.r.k = 260;
    ink.r.c = 13;
    ink.squash.k = 420;
    ink.squash.c = 14;
  }

  protected override layout() {
    const count = this.part("count");
    const plus = this.part("plus");
    this.middle = this.root.offsetHeight / 2;
    this.reach = Math.max(1, plus.offsetLeft + plus.offsetWidth / 2 - this.w / 2);
    this.ink.x.v = this.ink.x.t = this.w / 2;
    this.ink.y.v = this.ink.y.t = this.middle;
    // A long number makes him a pill.
    const words = count.offsetWidth / 2;
    this.half.t = words > 12 ? words + 7 : 0;
  }

  /** `share` is how full he is, from 0 to 1. */
  show(text: string, share: number, side: 1 | -1 | 0) {
    const first = this.text === "";
    if (text === this.text) return;
    const write = () => {
      this.text = text;
      this.part("count").textContent = text;
      this.ink.r.t = mix(SMALL, BIG, share);
      this.layout();
      if (first || !side || this.quiet) return;
      this.ink.kick(side * 5.5);
      this.roll.v = side * 0.6;
    };
    this.refused = -9;
    if (side && !this.quiet) {
      this.drops = [...this.drops, { side, at: this.time }].slice(-DROPS);
    }
    if (side > 0 && !this.quiet) this.cue("write", FLIGHT, write);
    else {
      this.drop("write");
      write();
    }
    this.wake();
  }
  refuse() {
    this.refused = this.time;
    this.ink.feel("normal");
    this.wake();
  }

  protected override busy() {
    return this.drops.length > 0 || this.time - this.refused < 0.9;
  }
  protected override step() {
    const u = this.time - this.refused;
    const refusing = u < 0.75;
    this.drops = this.drops.filter((one) => this.time - one.at <= FLIGHT);
    this.open.t = refusing ? 1 : 0;
    const shake = refusing && !this.quiet ? Math.sin(u * 21) * clamp(1 - u / 0.75) : 0;
    this.ink.x.v = this.ink.x.t = this.w / 2 + shake * 2.5;
    this.ink.lookX.v = this.ink.lookX.t = shake;
  }

  protected draw() {
    const { ink } = this;
    const open = clamp(this.open.v);
    ink.awake = smoothstep(0.15, 0.9, open);
    const unit = 46 / Math.max(1, ink.r.v);
    const half = Math.max(46, this.half.v * unit);
    const body = this.part("body");
    body.setAttribute("x", (-half).toFixed(2));
    body.setAttribute("width", (half * 2).toFixed(2));
    ink.draw();
    const count = this.part("count");
    count.style.opacity = (1 - smoothstep(0, 0.7, open)).toFixed(3);
    count.style.transform = `translate(-50%, -50%) translate(${(ink.x.v - this.w / 2).toFixed(2)}px, ${(this.roll.v * 6).toFixed(2)}px)`;
    for (let i = 0; i < DROPS; i++) {
      const node = this.part(`drop-${i}`);
      const one = this.drops[i];
      node.style.display = one ? "" : "none";
      if (!one) continue;
      const u = smoothstep(0, 1, (this.time - one.at) / FLIGHT);
      node.setAttribute("cx", (this.w / 2 + one.side * this.reach * (one.side > 0 ? 1 - u : u)).toFixed(2));
      node.setAttribute("cy", this.middle.toFixed(2));
      node.setAttribute("r", (one.side > 0 ? 4.5 : 4.5 * (1 - u * 0.6)).toFixed(2));
    }
  }
}

const decimals = (value: number) => {
  const [digits, exponent = "0"] = String(value).toLowerCase().split("e");
  return Math.max(0, (digits!.split(".")[1]?.length ?? 0) - Number(exponent));
};

export const Stepper = forwardRef<HTMLDivElement, StepperProps>(function Stepper(
  { label, value, defaultValue = 0, onValueChange, min, max, step = 1, disabled = false, size = "default", labels, className = "", style, id, ...props },
  forwardedRef,
) {
  const auto = useId();
  const key = id ?? auto;
  const low = min !== undefined && Number.isFinite(min) ? min : -Infinity;
  const high = max !== undefined && Number.isFinite(max) ? Math.max(low, max) : Infinity;
  const stride = Number.isFinite(step) && step > 0 ? step : 1;
  const [raw, setValue] = useControllableState<number>({ value, defaultValue, onChange: onValueChange });
  const current = clamp(Number.isFinite(raw) ? raw : 0, low, high);
  const [shell, scene] = useScene<HTMLDivElement, BellyScene>(() => new BellyScene());
  const ref = useMemo(() => mergeRefs(forwardedRef), [forwardedRef]);
  // The scene writes the number after the first render, when its drop arrives.
  const [first] = useState(current);
  const [last] = useState(() => ({ value: current }));
  // Without both limits he fills up slowly and never bursts.
  const share = Number.isFinite(high - low)
    ? high > low ? (current - low) / (high - low) : 0
    : 1 - Math.exp(-Math.abs(current - (Number.isFinite(low) ? low : 0)) / stride / 10);
  useIsomorphicLayoutEffect(() => {
    const side = current === last.value ? 0 : current > last.value ? 1 : -1;
    last.value = current;
    scene.show(String(current), share, side);
  }, [scene, current, share, last]);
  const change = (side: 1 | -1) => {
    if (disabled) return;
    // Keep decimal steps exact enough to avoid displaying 0.30000000000000004.
    const precision = Math.min(100, Math.max(decimals(current), decimals(stride)));
    const next = clamp(Number((current + side * stride).toFixed(precision)), low, high);
    if (!Number.isFinite(next) || next === current) scene.refuse();
    else setValue(next);
  };
  const labelledBy = props["aria-labelledby"] ?? (label ? `${key}-label` : undefined);
  const button = (side: 1 | -1) => (
    <button
      id={side < 0 ? `${key}-decrement` : undefined}
      data-p={side < 0 ? "minus" : "plus"}
      type="button"
      className="tm-stepper-btn"
      disabled={disabled}
      aria-disabled={disabled || (side < 0 ? current <= low : current >= high) || undefined}
      aria-label={side < 0 ? labels?.decrement ?? "Decrease" : labels?.increment ?? "Increase"}
      aria-controls={`${key}-value`}
      onClick={() => change(side)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d={side < 0 ? "M3 8H13" : "M3 8H13M8 3V13"} /></svg>
    </button>
  );
  return (
    <div
      {...props}
      ref={ref}
      id={key}
      className={`tm tm-group tm-stepper ${className}`}
      data-size={size}
      data-disabled={disabled || undefined}
      style={style}
      role={props.role ?? "group"}
      aria-labelledby={labelledBy}
      aria-disabled={disabled || undefined}
    >
      {label && <label id={`${key}-label`} className="tm-label" htmlFor={`${key}-decrement`}>{label}</label>}
      <div ref={shell} className="tm-stepper-shell">
        {button(-1)}
        {/* This copy keeps the room for the number and tells it to a screen reader. */}
        <span id={`${key}-value`} className="tm-stepper-value" aria-live="polite" aria-atomic="true">{current}</span>
        {button(1)}
        <svg className="tm-stage" aria-hidden="true">
          {Array.from({ length: DROPS }, (_, i) => <circle key={i} data-p={`drop-${i}`} className="tm-ink" />)}
          <InkShape name="ink" body={<rect data-p="body" className="tm-ink" x="-46" y="-46" width="92" height="92" rx="46" />} />
        </svg>
        <span data-p="count" className="tm-stepper-count" aria-hidden="true">{first}</span>
      </div>
    </div>
  );
});
Stepper.displayName = "Stepper";
