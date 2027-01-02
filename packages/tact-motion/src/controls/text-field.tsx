"use client";
import * as React from "react";
import type { ComponentProps, ReactNode } from "react";
import { caretX } from "./caret.ts";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, snapSpring, tune, useScene, type Size } from "./scene.ts";
import { composeHandlers, mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

export type FieldStatus = "idle" | "checking" | "valid" | "error";
/** Behind the field, and above its top edge. */
const HIDDEN = 24;
const OUT = -9;

/** Ink looks over the edge of the field that you use, and walks along with the words. */
class TextScene extends Scene {
  ink = new Ink(this, "ink", 60, HIDDEN, 15);
  private ring = this.spring(0, 95, 19);
  private nudge = this.spring(0, 620, 11);
  private mark;
  private caret = 0;
  private origin = 0;
  private labelEnd = 0;
  private focused = false;

  constructor(private status: FieldStatus, private readonly face: boolean) {
    super();
    this.ink.grounded = false;
    this.ink.shadow = false;
    this.mark = this.spring(status === "valid" || status === "error" ? 1 : 0, 210, 22);
  }
  protected override layout() {
    const label = this.root.parentElement!.querySelector<HTMLElement>(".tm-label");
    this.labelEnd = (label?.offsetWidth ?? 0) / this.s;
    this.ink.x.t = this.place();
  }
  private place() {
    return clamp(this.caret + 18, this.labelEnd + 26, this.w - 26);
  }

  focus(focused: boolean, at?: number) {
    if (focused === this.focused) return;
    this.focused = focused;
    this.drop("duck");
    if (focused) {
      this.origin = at === undefined ? 18 + this.caret : at / this.s;
      snapSpring(this.ring, 0);
      this.ring.t = 1;
      if (this.ink.y.v > HIDDEN - 4) this.ink.x.v = this.place();
      this.ink.x.t = this.place();
      this.rise();
    } else {
      this.ring.t = 0;
      this.duck();
    }
    this.wake();
  }
  private rise() {
    const { ink } = this;
    tune(ink.y, OUT, 300, 15);
    if (this.status === "error") return ink.feel("sad");
    ink.feel("alert");
    this.cue("calm", 0.4, () => ink.feel(this.status === "valid" ? "joy" : "normal"));
  }
  private duck() {
    tune(this.ink.y, HIDDEN, 420, 34);
  }
  key(caret: number, typed: boolean) {
    this.caret = caret / this.s;
    this.ink.x.t = this.place();
    if (typed && !this.quiet) this.ink.kick(2.2);
    this.wake();
  }
  set(status: FieldStatus) {
    if (status === this.status) return;
    this.status = status;
    const { ink } = this;
    this.drop("calm", "duck", "no", "stop");
    ink.shake = 0;
    this.mark.v = this.mark.d = 0;
    this.mark.t = status === "valid" || status === "error" ? 1 : 0;
    if (status === "error") {
      // The field says no. Ink comes up for a moment, also when the field is not active.
      if (!this.quiet) this.nudge.d = 260;
      tune(ink.y, OUT, 300, 15);
      ink.feel("strain");
      ink.shake = 1.6;
      this.cue("stop", 0.32, () => {
        ink.shake = 0;
        ink.feel("sad");
      });
      if (!this.focused) this.cue("duck", 1.9, () => this.duck());
    } else if (status === "valid") {
      ink.feel("joy");
      if (this.focused) ink.y.d = -190;
      this.cue("calm", 1.1, () => ink.feel("normal"));
    } else ink.feel(status === "checking" ? "inspect" : "normal");
    this.wake();
  }

  protected override step() {
    const { ink } = this;
    // He reads along.
    ink.look(clamp((this.caret + 18 - ink.x.v) / 60, -1, 1), this.status === "valid" ? 0 : 0.3);
  }
  protected draw() {
    const { ink, root } = this;
    ink.alpha = this.face && ink.y.v < HIDDEN - 1 ? 1 : 0;
    ink.draw();
    root.style.transform = Math.abs(this.nudge.v) > 0.05 ? `translateX(${(this.nudge.v * this.s).toFixed(2)}px)` : "";
    const ring = this.part("ring");
    const far = Math.max(this.origin, this.w - this.origin) + 30;
    // It opens as a circle from the finger. It leaves as a whole.
    ring.style.clipPath = this.focused && this.ring.v < 0.99 ? `circle(${(Math.max(0.12, this.ring.v) * far * this.s).toFixed(1)}px at ${(this.origin * this.s).toFixed(1)}px 50%)` : "";
    ring.style.opacity = this.focused ? "1" : clamp(this.ring.v).toFixed(3);
    for (const name of ["valid", "error"] as const) {
      const sign = this.part(name);
      const on = this.status === name;
      sign.style.opacity = on ? "1" : "0";
      sign.style.transform = `scale(${(on ? 0.6 + 0.4 * this.mark.v : 0.6).toFixed(3)})`;
      (sign.lastElementChild as SVGElement).style.strokeDashoffset = (14 * (1 - clamp(on ? this.mark.v : 0))).toFixed(2);
    }
  }
}

export type TextFieldProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "size" | "ref"> & {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Help below the field. An error takes its place. */
  help?: ReactNode;
  /** What is wrong, and what to do. It also sets the status to "error". */
  error?: string;
  status?: FieldStatus;
  /** False keeps the field without Ink. */
  face?: boolean;
  size?: Size;
  /** Screen reader status words for the checking and valid states. */
  labels?: {
    checking?: string;
    valid?: string;
  };
};

export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, value, defaultValue, onValueChange, help, error, status: given = "idle", face = true, size = "default", labels, className = "", style, id, required, onFocus, onBlur, onPointerDown, onSelect, onChange, ...props },
  forwardedRef,
) {
  const auto = React.useId();
  const key = id ?? auto;
  const status = error ? "error" : given;
  const [current, setValue] = useControllableState<string>({ value, defaultValue: defaultValue ?? "", onChange: onValueChange });
  const [root, scene] = useScene<HTMLDivElement, TextScene>(() => new TextScene(status, face));
  const pressed = React.useRef<number | undefined>(undefined);
  const ref = React.useMemo(() => mergeRefs(forwardedRef), [forwardedRef]);
  React.useEffect(() => scene.set(status), [scene, status]);
  // The old words stay while the line closes.
  const last = React.useRef(error);
  useIsomorphicLayoutEffect(() => {
    if (error) last.current = error;
  }, [error]);
  const describedBy = [props["aria-describedby"], error ? `${key}-error` : help ? `${key}-help` : ""].filter(Boolean).join(" ") || undefined;
  const live = status === "checking" ? labels?.checking ?? "Checking" : status === "valid" ? labels?.valid ?? "Valid" : "";
  return (
    <div className={`tm tm-group tm-entry ${className}`} data-size={size} data-status={status} style={style}>
      <label className="tm-label" htmlFor={key}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      <div ref={root} className="tm-search">
        <svg className="tm-stage tm-behind" aria-hidden="true"><InkShape name="ink" /></svg>
        <div className="tm-field">
          <input
            {...props}
            ref={ref}
            id={key}
            required={required}
            value={current}
            aria-busy={status === "checking" || undefined}
            aria-invalid={status === "error" ? true : props["aria-invalid"]}
            aria-describedby={describedBy}
            onChange={composeHandlers(onChange, (event) => {
              setValue(event.target.value);
              scene.key(caretX(event.target), true);
            })}
            onSelect={composeHandlers(onSelect, (event) => {
              scene.key(caretX(event.currentTarget), false);
            })}
            onPointerDown={composeHandlers(onPointerDown, (event) => {
              pressed.current = event.clientX - event.currentTarget.getBoundingClientRect().left;
            })}
            onFocus={composeHandlers(onFocus, () => {
              scene.focus(true, pressed.current);
              pressed.current = undefined;
            })}
            onBlur={composeHandlers(onBlur, () => {
              scene.focus(false);
            })}
          />
          <span data-p="ring" className="tm-entry-ring" aria-hidden="true" />
          <span className="tm-entry-sign" aria-hidden="true">
            {status === "checking" && <svg viewBox="0 0 20 20" className="tm-spin"><path d="M10 3a7 7 0 0 1 7 7" /></svg>}
            <svg data-p="valid" viewBox="0 0 20 20" className="tm-sign-valid"><circle cx="10" cy="10" r="8.5" /><path d="M6.4 10.3l2.5 2.5l4.8 -5.4" /></svg>
            <svg data-p="error" viewBox="0 0 20 20" className="tm-sign-error"><circle cx="10" cy="10" r="8.5" /><path d="M10 5.8v4.9M10 13.9v.1" /></svg>
          </span>
        </div>
      </div>
      {/* The help closes while the error opens, so the page below does not jump. */}
      {help && <div className="tm-entry-fold" data-open={!error} aria-hidden={Boolean(error) || undefined}><p id={`${key}-help`}>{help}</p></div>}
      <div className="tm-entry-fold tm-entry-error" data-open={Boolean(error)}>{error ? <p key={error} id={`${key}-error`} role="alert">{error}</p> : <p aria-hidden="true">{last.current}</p>}</div>
      <span className="tm-sr" role="status" aria-live="polite">{live}</span>
    </div>
  );
});
