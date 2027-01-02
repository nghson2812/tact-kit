"use client";
import { forwardRef, useId, useMemo, useRef, useState, type ComponentPropsWithoutRef, type KeyboardEvent, type PointerEvent } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, useScene, type Size } from "./scene.ts";
import { place } from "./things.tsx";
import { mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

const THUMB = 12;
const FRIEND = 10;
/** The distance between the two centers while they hug. */
const HUG = 19;
/** Below this share the ink between them tears. */
const TEAR = 0.83;

const n = (value: number) => value.toFixed(2);

/**
 * Ink is the thumb, and a smaller Ink waits at the end. He blushes as Ink comes near.
 * At the maximum they hug. When you pull them apart, the ink stretches, tears, and they look back.
 */
class ReunionScene extends Scene {
  protected override readonly high = 0;
  readonly ink = new Ink(this, "ink", 0, 0, THUMB);
  readonly friend = new Ink(this, "friend", 0, 0, FRIEND);
  private readonly at: ReturnType<Scene["spring"]>;
  private readonly bond = this.spring(0, 260, 17);
  private readonly hug = this.spring(0, 210, 13);
  private readonly lean = this.spring(0, 140, 15);
  private middle = 22;
  private held = false;
  private joined = false;
  /** Time since the last hug, tear, and change. */
  private hugged = 9;
  private torn = 9;
  private changed = 9;
  private leaving = 0;
  private hop = 0;

  constructor(private share: number) {
    super();
    this.at = this.spring(share, 1100, 62);
    this.joined = share >= 1;
    this.bond.v = this.bond.t = this.hug.v = this.hug.t = this.joined ? 1 : 0;
    for (const ink of this.inks) {
      ink.shadow = false;
      ink.grounded = false;
      ink.squash.k = 400;
      ink.squash.c = 13;
    }
  }

  /** The travel of the center of the thumb. */
  get from() {
    return THUMB + 2;
  }
  get to() {
    return Math.max(this.from + 1, this.w - FRIEND - 2 - HUG);
  }
  protected override layout() {
    this.middle = this.root.offsetHeight / 2;
  }

  set(share: number, held: boolean) {
    if (share !== this.share) {
      this.changed = 0;
      this.leaving = share < this.share ? 1 : 0;
    }
    if (this.held && !held) this.cue("blink", 0.24, () => this.inks.forEach((ink) => ink.blink(this.time)));
    this.share = share;
    this.held = held;
    this.at.t = share;
    this.wake();
  }

  /** The friend hops while you move the thumb toward him. */
  private get eager() {
    return this.joined || this.quiet || !(this.held || this.changed < 0.7) ? 0 : clamp((this.at.v - 0.3) / 0.3);
  }
  protected override busy() {
    return this.eager > 0 || this.hugged < 2.4 || this.torn < 2.3 || this.changed < 0.8;
  }

  protected override step(dt: number) {
    const { ink, friend, at } = this;
    this.hugged += dt;
    this.torn += dt;
    this.changed += dt;
    const share = clamp(at.v);
    if (!this.joined && this.share >= 1 && share > 0.985) {
      this.joined = true;
      this.hugged = 0;
      ink.kick(4);
      friend.kick(-4);
    } else if (this.joined && share < TEAR) {
      this.joined = false;
      this.torn = 0;
      ink.kick(-5);
      friend.kick(5);
      this.bond.v = 0;
    }
    this.bond.t = this.joined ? 1 : 0;
    this.hug.t = this.joined && share > 0.975 ? 1 : 0;
    this.lean.t = this.quiet ? 0 : clamp(at.d * 7, -14, 14);

    const hug = clamp(this.hug.v, 0, 1.1);
    const near = clamp((share - 0.62) / 0.3);
    const far = clamp((0.2 - share) / 0.15);
    const sway = this.quiet ? 0 : hug * Math.sin(this.hugged * 5.2) * 5 * Math.exp(-Math.max(0, this.hugged - 1) * 2.4);
    this.hop = this.eager ? Math.abs(Math.sin(this.time * mix(6, 10, near))) * 5 * this.eager : 0;

    const hold = (body: Ink, x: number, y: number) => {
      body.x.v = body.x.t = x;
      body.y.v = body.y.t = y;
      body.x.d = body.y.d = 0;
    };
    hold(ink, mix(this.from, this.to, share) + hug + sway * 0.17, this.middle);
    hold(friend, this.w - FRIEND - 2 - near * (1 - hug) * 2.5 + sway * 0.17, this.middle - this.hop);

    const snug = hug > 0.5;
    const back = this.torn < 1.6 && this.leaving > 0;
    ink.feel(snug ? "joy" : back ? "sad" : "normal");
    ink.look(snug ? 0.35 : 0.85, snug ? 0.1 : 0);
    ink.tilt.t = this.lean.v + hug * 9 + sway;
    friend.feel(snug ? "joy" : this.torn < 2.2 || far > 0.5 ? "sad" : this.eager > 0.5 && near > 0.2 ? "joy" : "normal");
    friend.look(snug ? -0.35 : -0.85, far > 0.5 ? 0.45 : 0);
    friend.tilt.t = -hug * 11 + sway - near * (1 - hug) * 7;
    friend.squash.t = far * 0.14;
  }

  protected draw() {
    const { ink, friend } = this;
    const share = clamp(this.at.v);
    const near = clamp((share - 0.62) / 0.3);
    const hug = clamp(this.hug.v);
    this.part("fill").style.width = `${n(mix(ink.x.v, this.w - FRIEND - 2, clamp((share - 0.97) / 0.03)))}px`;
    for (const body of this.inks) {
      const halo = this.part(`${body.name}-halo`);
      halo.setAttribute("cx", n(body.x.v));
      halo.setAttribute("cy", n(this.middle));
      halo.setAttribute("r", n(body.r.v + 2.5));
      body.draw();
      const blush = this.part(`${body.name}-blush`);
      const warm = Math.max(body === ink ? near * (this.leaving ? 0.4 : 1) : this.torn < 1.5 ? 0 : near, hug);
      blush.style.opacity = n(clamp(warm) * 0.95);
      place(blush, body.at.x + body.lookX.v * body.r.v * 0.2, body.at.y + body.r.v * (0.36 + body.lookY.v * 0.2), body.r.v / 10, 0);
    }

    const bond = this.part("bond");
    const thick = this.bond.v;
    bond.style.display = thick > 0.02 ? "" : "none";
    if (thick > 0.02) {
      const [ax, ay, bx, by] = [ink.x.v, ink.y.v, friend.x.v, friend.y.v];
      const long = bx - ax;
      const waist = Math.max(1.2, mix(8.5, 1.3, clamp((long - 17) / 42))) * clamp(thick);
      const [ra, rb] = [THUMB * 0.86, FRIEND * 0.86];
      bond.setAttribute(
        "d",
        `M${n(ax + 2)} ${n(ay - ra)}C${n(ax + long * 0.45)} ${n(ay - waist)} ${n(ax + long * 0.5)} ${n(by - waist)} ${n(bx)} ${n(by - rb)}V${n(by + rb)}C${n(ax + long * 0.5)} ${n(by + waist)} ${n(ax + long * 0.45)} ${n(ay + waist)} ${n(ax + 2)} ${n(ay + ra)}Z`,
      );
    }

    [0, 1].forEach((i) => {
      const u = this.quiet ? 1 : (this.hugged - 0.12 - i * 0.28) / 0.85;
      const heart = this.part(`heart-${i}`);
      const shown = u > 0 && u < 1;
      heart.style.opacity = n(clamp((1 - u) * 2.2));
      place(
        heart,
        mix(ink.x.v, friend.x.v, 0.55) + (i ? 7 : -3) + Math.sin(u * 5) * 2,
        this.middle - 15 - u * 10,
        shown ? (0.55 + 0.5 * Math.sin(Math.min(1, u * 2.4) * 1.57)) * (i ? 0.75 : 1) : 0,
        0,
      );
    });
    const fall = this.quiet ? 1 : (this.torn - 0.15) / 0.8;
    this.part("tear").style.opacity = n(clamp((1 - fall) * 3));
    place(this.part("tear"), friend.x.v - 5, this.middle + 2 + fall * fall * 22, fall > 0 && fall < 1 ? 1 : 0, 0);
  }
}

const HEART = "M0 6C-9 0-6-7-2.6-6C-1-5.6 0-4 0-3C0-4 1-5.6 2.6-6C6-7 9 0 0 6Z";

function Friend({ name }: { name: string }) {
  return (
    <>
      <InkShape name={name} />
      <g data-p={`${name}-blush`} className="tm-blush"><ellipse cx="-5.6" rx="2" ry="1.3" /><ellipse cx="5.6" rx="2" ry="1.3" /></g>
    </>
  );
}

export type SliderProps = Omit<ComponentPropsWithoutRef<"div">, "children" | "defaultValue" | "onChange"> & {
  label?: string;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  showValue?: boolean;
  formatValue?: (value: number) => string;
  size?: Size;
};

export const Slider = forwardRef<HTMLDivElement, SliderProps>(function Slider(
  {
    label, value, defaultValue, onValueChange, min: minimum = 0, max: maximum = 100, step: increment = 1,
    disabled = false, showValue = true, formatValue = String, size = "default", className = "", style,
    "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy, ...props
  },
  ref,
) {
  const id = useId();
  const min = Number.isFinite(minimum) ? minimum : 0;
  const max = Number.isFinite(maximum) ? Math.max(min, maximum) : Math.max(min, 100);
  const step = Number.isFinite(increment) && increment > 0 ? increment : 1;
  const normalize = (next: number) => {
    if (!Number.isFinite(next) || next <= min) return min;
    if (next >= max) return max;
    return clamp(Number((min + Math.round((next - min) / step) * step).toFixed(12)), min, max);
  };
  const [state, setState] = useControllableState({ value, defaultValue: defaultValue ?? min, onChange: onValueChange });
  const current = normalize(state);
  const share = max > min ? (current - min) / (max - min) : 0;
  // The scene owns the width of the fill after the first render.
  const [first] = useState(share);
  const formatted = formatValue(current);
  const [track, scene] = useScene<HTMLDivElement, ReunionScene>(() => new ReunionScene(share));
  const mergedRef = useMemo(() => mergeRefs<HTMLDivElement>(ref), [ref]);
  const pointer = useRef<number | null>(null);

  const changeFromPointer = (clientX: number) => {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    // A page can scale the control, so convert to the pixels of the scene.
    const x = ((clientX - box.left) * scene.w) / box.width;
    setState(normalize(min + clamp((x - scene.from) / (scene.to - scene.from)) * (max - min)));
  };
  const release = () => {
    const active = pointer.current;
    pointer.current = null;
    if (active === null) return;
    try {
      if (track.current?.hasPointerCapture?.(active)) track.current.releasePointerCapture(active);
    } catch { /* A removed or cancelled pointer can already have lost capture. */ }
    scene.set(share, false);
  };

  useIsomorphicLayoutEffect(() => {
    if (disabled) release();
    scene.set(share, pointer.current !== null && !disabled);
  }, [scene, share, disabled]);

  // Continue outside the track when the browser cannot capture this pointer.
  useIsomorphicLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const move = (event: globalThis.PointerEvent) => {
      if (disabled || event.pointerId !== pointer.current || (event.target instanceof Node && track.current?.contains(event.target))) return;
      changeFromPointer(event.clientX);
    };
    const end = (event: globalThis.PointerEvent) => {
      if (event.pointerId === pointer.current) release();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  });

  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0 || event.isPrimary === false || pointer.current !== null) return;
    event.preventDefault();
    // The focus ring is for the keyboard. A script focus would also show it during a drag.
    event.currentTarget.dataset["pointer"] = "";
    event.currentTarget.focus({ preventScroll: true });
    pointer.current = event.pointerId;
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* Window listeners cover unsupported capture. */ }
    scene.set(share, true);
    changeFromPointer(event.clientX);
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    delete event.currentTarget.dataset["pointer"];
    let next: number;
    switch (event.key) {
      case "ArrowRight": case "ArrowUp": next = current + step; break;
      case "ArrowLeft": case "ArrowDown": next = current - step; break;
      case "PageUp": next = current + (max - min) / 10; break;
      case "PageDown": next = current - (max - min) / 10; break;
      case "Home": next = min; break;
      case "End": next = max; break;
      default: return;
    }
    event.preventDefault();
    setState(normalize(next));
  };

  return (
    <div {...props} ref={mergedRef} className={`tm tm-group tm-slider ${className}`} data-size={size} data-disabled={disabled || undefined} style={style}>
      {(label || showValue) && <div className="tm-slider-head">
        {label && <label id={`${id}-label`} className="tm-label">{label}</label>}
        {showValue && <span className="tm-slider-value">{formatted}</span>}
      </div>}
      <div
        ref={track} className="tm-slider-track" role="slider" tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel ?? (!label && !ariaLabelledBy ? "Value" : undefined)}
        aria-labelledby={ariaLabelledBy ?? (!ariaLabel && label ? `${id}-label` : undefined)}
        aria-describedby={ariaDescribedBy} aria-valuemin={min} aria-valuemax={max}
        aria-valuenow={current} aria-valuetext={formatted} aria-disabled={disabled || undefined}
        aria-orientation="horizontal" onKeyDown={keyDown}
        onBlur={(event) => { delete event.currentTarget.dataset["pointer"]; }}
        onPointerDown={pointerDown}
        onPointerMove={(event) => { if (!disabled && event.pointerId === pointer.current) changeFromPointer(event.clientX); }}
        onPointerUp={(event) => { if (event.pointerId === pointer.current) { if (!disabled) changeFromPointer(event.clientX); release(); } }}
        onPointerCancel={(event) => { if (event.pointerId === pointer.current) release(); }}
        onLostPointerCapture={(event) => { if (event.pointerId === pointer.current) release(); }}
      >
        <div className="tm-slider-rail"><div data-p="fill" className="tm-slider-fill" style={{ width: `${first * 100}%` }} /></div>
        <svg className="tm-stage" aria-hidden="true">
          <circle data-p="ink-halo" className="tm-halo" />
          <circle data-p="friend-halo" className="tm-halo" />
          <path data-p="bond" className="tm-ink" />
          <Friend name="friend" />
          <Friend name="ink" />
          <path data-p="heart-0" className="tm-heart" d={HEART} />
          <path data-p="heart-1" className="tm-heart" d={HEART} />
          <path data-p="tear" className="tm-tear" d="M0-4.5Q3.4 .5 0 2.6Q-3.4 .5 0-4.5Z" />
        </svg>
      </div>
    </div>
  );
});
Slider.displayName = "Slider";
