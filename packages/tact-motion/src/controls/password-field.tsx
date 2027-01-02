"use client";
import * as React from "react";
import type { ComponentProps } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, tune, useScene, type Size } from "./scene.ts";
import { Flashlight, place } from "./things.tsx";
import { composeHandlers, mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

const UP = 82;
const Y = 27;

/** Hidden: Ink keeps his eyes shut. Shown: he opens them and lights the text with a flashlight. */
class PasswordScene extends Scene {
  ink = new Ink(this, "ink", 0, 26, 18);
  shown = false;
  /** The end of the typed text in screen pixels. */
  caret = 0;
  private started = false;
  private aim = this.spring(UP, 250, 17);
  private push = this.spring(0, 380, 16);
  /** Zero: no light. One: the light reaches the far end of the field. */
  private reach = this.spring(0, 70, 17);
  private power = this.spring(1, 900, 50);

  private get seat() {
    return this.w - 25;
  }
  protected override layout() {
    this.ink.x.t = this.seat;
    if (this.ink.x.v === 0) this.ink.x.v = this.seat;
    this.ink.walls = [0, this.w - 3];
    if (!this.started) {
      this.started = true;
      this.ink.feel(this.shown ? "normal" : "sleep");
    }
  }

  init(shown: boolean) {
    this.shown = shown;
    this.aim.t = shown ? 0 : UP;
    this.reach.t = shown ? 1 : 0;
  }
  toggle(shown: boolean) {
    if (shown === this.shown) return;
    this.shown = shown;
    this.drop();
    const { ink } = this;
    this.power.t = 1;
    ink.shake = 0;
    if (shown) {
      ink.feel("alert");
      ink.look(-0.4, 0.2);
      ink.y.d = -190;
      ink.kick(-3);
      tune(this.aim, 0, 270, 16);
      const click = () => {
        // The switch of the flashlight pushes back.
        this.push.d += 95;
        ink.x.d += 60;
        ink.feel("shock");
        tune(this.reach, 1, 62, 16);
        this.cue("read", 0.42, () => {
          ink.feel("normal");
          ink.look(-1, 0.1);
        });
        this.cue("happy", 0.95, () => ink.feel("joy"));
        this.cue("calm", 1.7, () => {
          ink.feel("normal");
          ink.look(-0.8, 0.1);
        });
        this.cue("dim", 5.5, () => this.weakBattery());
      };
      if (this.quiet || this.reach.v > 0.2) click();
      else this.cue("click", 0.17, click);
    } else {
      tune(this.reach, 0, 210, 29);
      ink.feel("strain");
      ink.look(0.2);
      ink.kick(4);
      this.cue("lower", 0.09, () => tune(this.aim, UP, 170, 17));
      this.cue("shut", 0.5, () => ink.feel("sleep"));
    }
    this.wake();
  }
  /** After a while the light flickers. He gives the flashlight a knock. The text stays readable. */
  private weakBattery() {
    const { ink } = this;
    ink.feel("skeptic");
    ink.look(-0.9, 0.3);
    [0.35, 0.8, 0.3, 0.6].forEach((power, i) => this.cue(`dim${i}`, i * 0.13, () => (this.power.t = power)));
    this.cue("knock", 0.75, () => {
      ink.feel("strain");
      ink.x.d -= 170;
      this.push.d -= 120;
      this.power.t = 1;
    });
    this.cue("calm", 1.15, () => {
      ink.feel("normal");
      ink.look(-0.8, 0.1);
    });
  }
  type(caret: number) {
    this.caret = caret;
    const { ink } = this;
    if (!this.shown) {
      // Good manners: he presses his eyes shut while you type.
      ink.feel("strain");
      ink.look(0.3);
      ink.kick(1.8);
      this.cue("shut", 0.5, () => {
        ink.feel("sleep");
        ink.look(0);
      });
    }
    this.wake();
  }
  point(hover: boolean) {
    if (this.shown) return;
    this.drop("shut");
    this.ink.feel(hover ? "wink" : "sleep");
    if (hover) this.ink.look(-0.5);
    this.wake();
  }

  protected draw() {
    const { ink, w, s } = this;
    ink.draw();
    const reach = clamp(this.reach.v);
    const x = w - 60 + this.push.v + (ink.x.v - this.seat) * 0.8;
    const y = Y + (ink.y.v - 26) * 0.7;
    const level = clamp(this.aim.v / UP, -0.2, 1.2);
    place(this.part("torch"), x + 6 * level, y + 1 * level, 1, this.aim.v);
    // The light leaves the lens as a cone.
    const from = x - 13;
    const to = from - (from + 6) * reach;
    const half = Math.min(30, 6.5 + (from - to) * 0.15);
    const bend = Math.max(to, from - 157);
    this.part("beam").setAttribute(
      "d",
      `M${from.toFixed(1)} ${(y - 6.5).toFixed(1)}L${bend.toFixed(1)} ${(y - half).toFixed(1)}H${to.toFixed(1)}Q${(to - 14).toFixed(1)} ${y.toFixed(1)} ${to.toFixed(1)} ${(y + half).toFixed(1)}H${bend.toFixed(1)}L${from.toFixed(1)} ${(y + 6.5).toFixed(1)}Z`,
    );
    this.part("beam").style.opacity = (clamp(reach * 6) * this.power.v).toFixed(3);
    this.part("shade").style.opacity = reach.toFixed(3);
    this.part("bulb").style.opacity = (clamp(reach * 8) * this.power.v).toFixed(3);
    // The light changes each dot into its letter as it passes.
    const front = this.shown ? Math.max(0, to * s) : 0;
    this.part("input").style.clipPath = this.shown && front > 0 ? `inset(0 0 0 ${front.toFixed(1)}px)` : "";
    const dots = this.part("dots");
    dots.style.visibility = this.shown && front > 0 ? "visible" : "hidden";
    dots.style.clipPath = `inset(0 calc(100% - ${front.toFixed(1)}px) 0 0)`;
  }
}

export type PasswordFieldProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "type" | "size" | "ref"> & {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
  /** What is wrong, and what to do. It also marks the input invalid. */
  error?: string;
  /** Help below the field. An error takes its place. */
  help?: string;
  size?: Size;
  labels?: {
    show?: string;
    hide?: string;
  };
};

export const PasswordField = React.forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { label, value, defaultValue, onValueChange, visible, onVisibleChange, error, help, size = "default", labels, className = "", style, id, onChange, onScroll, ...props },
  forwardedRef,
) {
  const auto = React.useId();
  const light = React.useId();
  const inputId = id ?? auto;
  const [own, setOwn] = React.useState(false);
  const shown = visible ?? own;
  const input = React.useRef<HTMLInputElement>(null);
  const dots = React.useRef<HTMLSpanElement>(null);
  const ref = React.useMemo(() => mergeRefs(forwardedRef, input), [forwardedRef]);
  const [current, setValue] = useControllableState<string>({ value, defaultValue: defaultValue ?? "", onChange: onValueChange });
  const [root, scene] = useScene<HTMLDivElement, PasswordScene>(() => {
    const made = new PasswordScene();
    made.init(shown);
    return made;
  });
  React.useEffect(() => scene.toggle(shown), [scene, shown]);
  const lastError = React.useRef(error);
  useIsomorphicLayoutEffect(() => {
    if (error) lastError.current = error;
  }, [error]);
  const describedBy = [props["aria-describedby"], error ? `${inputId}-error` : help ? `${inputId}-help` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`tm tm-group tm-entry ${className}`} data-size={size} data-status={error ? "error" : undefined} style={style}>
      <label className="tm-label" htmlFor={inputId}>{label}</label>
      <div ref={root} className="tm-field tm-password" data-visible={shown || undefined}>
        <svg className="tm-stage" aria-hidden="true">
          <rect data-p="shade" className="tm-shade" width="100%" height="100%" />
          <linearGradient id={light}><stop className="tm-beam-far" /><stop offset="0.62" className="tm-beam-mid" /><stop offset="1" className="tm-beam-near" /></linearGradient>
          <path data-p="beam" fill={`url(#${light})`} />
        </svg>
        <input
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="none"
          {...props}
          ref={ref}
          id={inputId}
          data-p="input"
          type={shown ? "text" : "password"}
          value={current}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={describedBy}
          onChange={composeHandlers(onChange, (event) => {
            setValue(event.target.value);
            scene.type(event.target.selectionStart ?? 0);
          })}
          onScroll={composeHandlers(onScroll, (event) => {
            if (dots.current) dots.current.scrollLeft = event.currentTarget.scrollLeft;
          })}
        />
        <span ref={dots} data-p="dots" className="tm-dots" aria-hidden="true">{"•".repeat([...current].length)}</span>
        <svg className="tm-stage" aria-hidden="true"><Flashlight /><InkShape name="ink" /></svg>
        <button
          type="button"
          className="tm-reveal"
          disabled={props.disabled}
          aria-label={shown ? labels?.hide ?? "Hide password" : labels?.show ?? "Show password"}
          aria-pressed={shown}
          aria-controls={inputId}
          onPointerEnter={(event) => event.pointerType === "mouse" && scene.point(true)}
          onPointerLeave={() => scene.point(false)}
          onClick={() => {
            if (visible === undefined) setOwn(!shown);
            onVisibleChange?.(!shown);
          }}
        />
      </div>
      {help && <div className="tm-entry-fold" data-open={!error} aria-hidden={Boolean(error) || undefined}><p id={`${inputId}-help`}>{help}</p></div>}
      <div className="tm-entry-fold tm-entry-error" data-open={Boolean(error)}>{error ? <p key={error} id={`${inputId}-error`} role="alert">{error}</p> : <p aria-hidden="true">{lastError.current}</p>}</div>
    </div>
  );
});
