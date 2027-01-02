"use client";
import { forwardRef, useId, useMemo, useRef, useState, type ComponentPropsWithoutRef, type KeyboardEvent } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, smoothstep, useScene, type Size, type Spring } from "./scene.ts";
import { mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

/** A star with the size of an Ink ball. Its stroke makes the corners round. */
const STAR = `M${Array.from({ length: 10 }, (_, i) => {
  const angle = -Math.PI / 2 + (i * Math.PI) / 5;
  const reach = i % 2 ? 24.5 : 39;
  return `${(Math.cos(angle) * reach).toFixed(1)} ${(Math.sin(angle) * reach).toFixed(1)}`;
}).join("L")}Z`;

/**
 * The stars react as a group. One star is lonely, two look at each other, a full row does
 * a stadium wave, and almost full makes everyone hop.
 */
class CrowdScene extends Scene {
  protected override readonly high = 0;
  private readonly stars: { ink: Ink; flip: Spring; wake: Spring; turn: Spring; x: number; y: number }[];
  private since = 9;
  private before = 0;

  constructor(private count: number, private readonly max: number) {
    super();
    this.stars = Array.from({ length: max }, (_, i) => {
      const ink = new Ink(this, `star-${i}`, 0, 0, 16);
      ink.shadow = ink.grounded = false;
      ink.y.k = 330;
      ink.y.c = 13;
      ink.awake = i < count ? 1 : 0;
      // The first frame already shows how a saved score feels.
      if (count > 1 && (count === max || (count >= 3 && count === max - 1))) ink.feel("joy");
      else if (count === 1 && max > 1) ink.feel("sad");
      else if (count === 2) ink.look(i ? -0.9 : 0.9, 0);
      return { ink, flip: this.spring(i < count ? 1 : 0, 190, 17), wake: this.spring(ink.awake, 280, 19), turn: this.spring(0, 120, 11), x: 0, y: 0 };
    });
  }

  protected override layout() {
    const row = this.root.getBoundingClientRect();
    const zoom = row.width / (this.root.offsetWidth || 1) || 1;
    const buttons = this.root.querySelectorAll<HTMLElement>(".tm-rating-star");
    this.stars.forEach((star, i) => {
      const box = buttons[i]?.getBoundingClientRect();
      if (!box) return;
      star.x = (box.left - row.left + box.width / 2) / zoom;
      star.y = (box.top - row.top + box.height / 2) / zoom;
      for (const [spring, value] of [[star.ink.x, star.x], [star.ink.y, star.y], [star.ink.r, (box.width / zoom) * 0.43]] as const) {
        spring.v = spring.t = value;
        spring.d = 0;
      }
    });
  }

  set(count: number) {
    if (count === this.count) return;
    this.before = this.count;
    this.count = count;
    this.since = 0;
    this.drop();
    const { max, before } = this;
    const ready = 0.22 + Math.abs(count - before) * 0.07;
    const full = count === max && max > 1;
    const happy = !full && count >= 3 && count === max - 1;
    const quiet = this.quiet;
    this.stars.forEach(({ ink, flip, wake, turn, y }, i) => {
      wake.t = turn.t = 0;
      ink.y.t = y;
      ink.look(0, 0);
      const wait = count > before ? Math.max(0, i - before) * 0.07 : Math.max(0, before - 1 - i) * 0.05;
      this.cue(`flip-${i}`, 0.05 + wait, () => (flip.t = i < count ? 1 : 0));
      if (i >= count) return;
      this.cue(`wake-${i}`, ready + i * 0.04, () => {
        wake.t = 1;
        ink.feel(happy ? "joy" : "normal");
        if (count === 1 && max > 1) ink.look(1, 0);
        if (count === 2 && !full) ink.look(i ? -0.9 : 0.9, 0);
      });
      const jump = (key: string, delay: number, speed: number) => this.cue(`${key}-${i}`, ready + delay, () => {
        ink.feel("joy");
        if (!quiet) ink.y.d = -speed;
      });
      if (full) {
        jump("wave", 0.25 + i * 0.085, 230);
        jump("again", 0.8 + i * 0.085, 230);
      } else if (happy) jump("hop", 0.3, 150);
      else if (count === 2) this.cue(`lean-${i}`, ready + 0.25, () => (turn.t = quiet ? 0 : i ? -9 : 9));
      else if (count === 1 && max > 1) {
        // He looks for the others, finds nobody, and sinks a little.
        this.cue("search", ready + 0.35, () => ink.look(0.55, 0));
        this.cue("search again", ready + 0.65, () => ink.look(1, 0));
        this.cue("alone", ready + 0.95, () => {
          ink.feel("sad");
          ink.look(0, 0.2);
          if (quiet) return;
          ink.y.t = y + 3;
          turn.t = -11;
        });
      }
    });
    this.wake();
  }

  protected override busy() {
    return this.since < 0.5;
  }
  protected override step(dt: number) {
    this.since += dt;
    // A calm row looks at you.
    if (this.since > 1.5 && this.count > 2 && this.count < this.max - 1) {
      for (const { ink } of this.stars.slice(0, this.count)) ink.lookAt(this.pointer);
    }
  }

  protected draw() {
    for (const { ink, flip, wake, turn } of this.stars) {
      const side = Math.max(0.06, Math.abs(Math.cos(flip.v * Math.PI)));
      const on = flip.v > 0.5;
      ink.awake = on ? smoothstep(0.05, 0.9, wake.v) : 0;
      ink.draw();
      const node = this.part(ink.name);
      node.toggleAttribute("data-on", on);
      const [x, y] = [ink.x.v.toFixed(2), ink.y.v.toFixed(2)];
      node.setAttribute("transform", `translate(${x} ${y}) rotate(${clamp(turn.v, -30, 30).toFixed(2)}) scale(${side.toFixed(3)} 1) translate(${-ink.x.v.toFixed(2)} ${-ink.y.v.toFixed(2)})`);
    }
  }
}

export type RatingProps = Omit<ComponentPropsWithoutRef<"div">, "children" | "defaultValue" | "onChange"> & {
  label?: string;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  max?: number;
  disabled?: boolean;
  size?: Size;
  labels?: { star?: (n: number, max: number) => string };
};

type RowProps = Omit<ComponentPropsWithoutRef<"div">, "onChange"> & {
  current: number;
  max: number;
  disabled: boolean;
  name?: (n: number, max: number) => string;
  onPick: (next: number) => void;
};

/** One scene has a fixed number of stars, so another `max` starts a new row. */
function Row({ current, max, disabled, name, onPick, ...props }: RowProps) {
  const [hover, setHover] = useState(0);
  const [row, scene] = useScene<HTMLDivElement, CrowdScene>(() => new CrowdScene(current, max));
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  useIsomorphicLayoutEffect(() => scene.set(current), [scene, current]);
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>, star: number) => {
    if (disabled) return;
    let next: number;
    switch (event.key) {
      case "ArrowRight": case "ArrowDown": next = star === max ? 1 : star + 1; break;
      case "ArrowLeft": case "ArrowUp": next = star === 1 ? max : star - 1; break;
      case "Home": next = 1; break;
      case "End": next = max; break;
      default: return;
    }
    event.preventDefault();
    setHover(0);
    onPick(next);
    buttons.current[next - 1]?.focus({ preventScroll: true });
  };
  return (
    <div {...props} ref={row} className="tm-rating-row" role="radiogroup" aria-disabled={disabled || undefined} onPointerLeave={() => setHover(0)}>
      {Array.from({ length: max }, (_, index) => {
        const star = index + 1;
        return (
          <button
            key={star} ref={(node) => { buttons.current[index] = node; }} type="button" role="radio"
            aria-checked={current === star} aria-label={name?.(star, max) ?? `${star} of ${max} stars`}
            disabled={disabled} tabIndex={disabled ? -1 : star === (current || 1) ? 0 : -1}
            className="tm-rating-star" data-filled={star <= current || undefined}
            onPointerEnter={(event) => { if (!disabled && event.pointerType === "mouse") setHover(star); }}
            onClick={() => { if (!disabled) { setHover(0); onPick(star); } }}
            onKeyDown={(event) => keyDown(event, star)}
          />
        );
      })}
      <svg className="tm-stage" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => (
          <InkShape key={i} name={`star-${i}`} body={<path className="tm-rating-body" data-preview={i < hover || undefined} d={STAR} />} />
        ))}
      </svg>
    </div>
  );
}

export const Rating = forwardRef<HTMLDivElement, RatingProps>(function Rating(
  {
    label, value, defaultValue = 0, onValueChange, max: maximum = 5, disabled = false, size = "default", labels,
    className = "", style, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy, ...props
  },
  ref,
) {
  const id = useId();
  const max = Number.isFinite(maximum) ? Math.max(1, Math.floor(maximum)) : 5;
  const [state, setState] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const current = Number.isFinite(state) ? clamp(Math.round(state), 0, max) : 0;
  const mergedRef = useMemo(() => mergeRefs<HTMLDivElement>(ref), [ref]);
  return (
    <div {...props} ref={mergedRef} className={`tm tm-group tm-rating ${className}`} data-size={size} data-disabled={disabled || undefined} style={style}>
      {label && <label id={`${id}-label`} className="tm-label">{label}</label>}
      <Row
        key={max} current={current} max={max} disabled={disabled} name={labels?.star} onPick={setState}
        aria-label={ariaLabel ?? (!label && !ariaLabelledBy ? "Rating" : undefined)}
        aria-labelledby={ariaLabelledBy ?? (!ariaLabel && label ? `${id}-label` : undefined)} aria-describedby={ariaDescribedBy}
      />
    </div>
  );
});
Rating.displayName = "Rating";
