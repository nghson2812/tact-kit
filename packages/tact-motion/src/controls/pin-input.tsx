"use client";
import { forwardRef, useId, useMemo, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, useScene, type Size, type Spring } from "./scene.ts";
import { mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

export type PinStatus = "idle" | "valid" | "error";
export type PinInputProps = Omit<ComponentPropsWithoutRef<"div">, "children" | "defaultValue" | "onChange"> & {
  label?: string;
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  status?: PinStatus;
  error?: string;
  help?: ReactNode;
  /** True by default: an Ink covers each digit. False keeps the digits readable. */
  mask?: boolean;
  disabled?: boolean;
  size?: Size;
  labels?: { digit?: (index: number, length: number) => string };
};

/** How long a typed digit stays readable before its Ink covers it. */
const READ = 0.32;

/**
 * Every hidden digit is a little Ink who keeps his eyes shut, so he cannot tell.
 * A right code makes the row nod. A wrong code makes it shake its heads.
 */
class CrewScene extends Scene {
  protected override readonly high = 0;
  private readonly crew: { ink: Ink; digit: Spring; cover: Spring; x: number; y: number; filled: boolean; text: string; masked: boolean }[];
  private status: PinStatus = "idle";
  private since = 9;
  private mask = true;

  constructor(count: number) {
    super();
    this.crew = Array.from({ length: count }, (_, i) => {
      const ink = new Ink(this, `crew-${i}`, 0, 0, 12.5);
      ink.shadow = ink.grounded = false;
      ink.y.k = 420;
      ink.y.c = 14;
      ink.feel("sleep");
      return { ink, digit: this.spring(0, 380, 20), cover: this.spring(0, 320, 17), x: 0, y: 0, filled: false, text: "", masked: true };
    });
  }

  protected override layout() {
    const row = this.root.getBoundingClientRect();
    const zoom = row.width / (this.root.offsetWidth || 1) || 1;
    const boxes = this.root.querySelectorAll<HTMLElement>(".tm-pin-box");
    this.crew.forEach((one, i) => {
      const box = boxes[i]?.getBoundingClientRect();
      if (!box) return;
      one.x = (box.left - row.left + box.width / 2) / zoom;
      one.y = (box.top - row.top + box.height / 2) / zoom;
      one.ink.x.v = one.ink.x.t = one.x;
      one.ink.y.v = one.ink.y.t = one.y;
      this.part(`digit-${i}`).style.left = `${one.x.toFixed(2)}px`;
    });
  }

  /** Show each new digit for a moment, then cover it. */
  fill(digits: readonly string[], mask: boolean, first = false) {
    this.mask = mask;
    const before = this.crew.every((one) => one.filled);
    let gone = 0;
    this.crew.forEach((one, i) => {
      const text = digits[i] ?? "";
      const node = this.part(`digit-${i}`);
      if (!text) {
        this.drop(`cover-${i}`, `wait-${i}`);
        if (one.filled) this.cue(`leave-${i}`, gone++ * 0.05, () => (one.cover.t = one.digit.t = 0));
        one.filled = false;
        return;
      }
      if (one.filled && one.text === text && one.masked === mask) return;
      this.drop(`leave-${i}`);
      one.filled = true;
      node.textContent = text;
      one.text = text;
      one.masked = mask;
      if (first || !mask) {
        one.digit.t = mask ? 0 : 1;
        one.cover.t = mask ? 1 : 0;
        return;
      }
      one.cover.t = 0;
      one.digit.t = 1;
      this.cue(`cover-${i}`, READ, () => {
        one.digit.t = 0;
        one.cover.t = 1;
      });
    });
    // The last digit is in. They hop once while they wait for your answer.
    if (mask && !before && !first && this.crew.every((one) => one.filled)) {
      this.crew.forEach(({ ink }, i) => this.cue(`wait-${i}`, READ + 0.35 + i * 0.08, () => {
        if (!this.quiet && this.status === "idle") ink.y.d = -105;
      }));
    }
    this.wake();
  }

  set(status: PinStatus) {
    if (status === this.status) return;
    this.status = status;
    this.drop("answer", "end");
    // The answer waits until the last digit is covered.
    const late = this.crew.some((one) => one.digit.t > 0) && this.mask && status !== "idle" ? READ + 0.3 : 0;
    this.since = 9;
    this.cue("answer", late, () => {
      if (status !== "idle") this.since = 0;
      for (const { ink } of this.crew) ink.feel(status === "idle" ? "sleep" : "normal");
      if (status === "valid") this.cue("end", 0.95, () => this.crew.forEach(({ ink }) => ink.feel("joy")));
      if (status === "error") this.cue("end", 1.25, () => this.crew.forEach(({ ink }) => ink.feel("sleep")));
    });
    this.wake();
  }

  protected override busy() {
    return this.since < 1.5;
  }
  protected override step(dt: number) {
    this.since += dt;
    const u = this.since;
    const no = this.status === "error" && !this.quiet ? Math.sin(u * 17) * clamp(1 - u / 1.05) : 0;
    const yes = this.status === "valid" && !this.quiet ? Math.sin(clamp(u / 0.95) * Math.PI * 4 - 0.3) * clamp(1.4 - u) : 0;
    for (const { ink, x, y, cover } of this.crew) {
      ink.x.v = ink.x.t = x + no * 3;
      ink.x.d = 0;
      ink.y.t = y + Math.max(0, yes) * 2;
      // The eyes move with the head at once.
      ink.lookX.v = ink.lookX.t = no * 1.1;
      ink.lookY.v = ink.lookY.t = yes * 1.1;
      ink.r.v = ink.r.t = Math.max(0, 12.5 * cover.v);
    }
  }
  protected draw() {
    this.crew.forEach(({ ink, digit, y }, i) => {
      ink.draw();
      const node = this.part(`digit-${i}`);
      const size = Math.max(0, digit.v);
      node.style.visibility = size > 0.03 ? "" : "hidden";
      node.style.transform = `translate(-50%, -50%) translateY(${y.toFixed(2)}px) scale(${size.toFixed(3)})`;
    });
  }
}

// Spaces preserve empty positions when a middle digit is deleted. Trailing blanks are omitted.
const pinValue = (value: string, length: number) => value.replace(/[^0-9 ]/g, "").slice(0, length).trimEnd();

/** One scene has a fixed number of digits, so another `length` starts a new row. */
function Row({ count, digits, mask, status, children }: { count: number; digits: string[]; mask: boolean; status: PinStatus; children: ReactNode }) {
  const [row, scene] = useScene<HTMLDivElement, CrewScene>(() => new CrewScene(count));
  const first = useRef(true);
  const text = digits.map((digit) => digit || " ").join("");
  useIsomorphicLayoutEffect(() => {
    scene.fill([...text].map((digit) => digit.trim()), mask, first.current);
    first.current = false;
  }, [scene, text, mask]);
  useIsomorphicLayoutEffect(() => scene.set(status), [scene, status]);
  return (
    <div ref={row} className="tm-pin-row">
      {children}
      {digits.map((_, index) => <span key={index} data-p={`digit-${index}`} className="tm-pin-digit" aria-hidden="true" />)}
      <svg className="tm-stage" aria-hidden="true">
        {digits.map((_, index) => <InkShape key={index} name={`crew-${index}`} />)}
      </svg>
    </div>
  );
}

export const PinInput = forwardRef<HTMLDivElement, PinInputProps>(function PinInput(
  { label, length = 4, value, defaultValue = "", onValueChange, onComplete, status = "idle", error, help, mask = true, disabled = false, size = "default", labels, className = "", style, id, ...props },
  forwardedRef,
) {
  const auto = useId();
  const key = id ?? auto;
  const count = Number.isFinite(length) ? Math.max(1, Math.floor(length)) : 4;
  const effectiveStatus = error ? "error" : status;
  const [raw, setValue] = useControllableState<string>({ value, defaultValue, onChange: onValueChange });
  const current = pinValue(raw, count);
  const [active, setActive] = useState(-1);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: count }, (_, index) => current[index]?.trim() ?? "");
  const ref = useMemo(() => mergeRefs(forwardedRef), [forwardedRef]);
  const lastError = useRef(error);
  useIsomorphicLayoutEffect(() => { if (error) lastError.current = error; }, [error]);
  const describedBy = [props["aria-describedby"], error ? `${key}-error` : help ? `${key}-help` : undefined].filter(Boolean).join(" ") || undefined;
  const focus = (index: number) => {
    if (disabled || typeof document === "undefined") return;
    const input = inputs.current[clamp(index, 0, count - 1)];
    input?.focus();
    input?.select();
  };
  const commit = (next: string) => {
    if (disabled) return;
    const clean = pinValue(next, count);
    if (clean === current) return;
    setValue(clean);
    if (clean.length === count && /^\d+$/.test(clean)) onComplete?.(clean);
  };
  const fill = (index: number, text: string) => {
    if (disabled) return;
    const digits = text.replace(/\D/g, "");
    if (!digits) return;
    const start = digits.length >= count ? 0 : index;
    const slots = current.padEnd(count, " ").split("");
    const chunk = digits.slice(0, count - start);
    for (let i = 0; i < chunk.length; i++) slots[start + i] = chunk[i]!;
    commit(slots.join(""));
    const next = Math.min(start + chunk.length, count - 1);
    focus(next);
  };
  return (
    <div
      {...props}
      ref={ref}
      id={key}
      className={`tm tm-group tm-pin ${className}`}
      data-size={size}
      data-status={effectiveStatus}
      data-disabled={disabled || undefined}
      style={style}
      role={props.role ?? "group"}
      aria-labelledby={props["aria-labelledby"] ?? (label ? `${key}-label` : undefined)}
      aria-describedby={describedBy}
      aria-disabled={disabled || undefined}
    >
      {label && <label id={`${key}-label`} className="tm-label" htmlFor={`${key}-digit-0`}>{label}</label>}
      <Row key={count} count={count} digits={digits} mask={mask} status={effectiveStatus}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => { inputs.current[index] = node; }}
            id={`${key}-digit-${index}`}
            className="tm-pin-box"
            data-filled={Boolean(digit)}
            data-active={active === index}
            type={mask ? "password" : "text"}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            disabled={disabled}
            value={digit}
            aria-label={labels?.digit?.(index + 1, count) ?? `Digit ${index + 1} of ${count}`}
            aria-invalid={effectiveStatus === "error" || props["aria-invalid"] || undefined}
            aria-describedby={describedBy}
            onFocus={(event) => {
              setActive(index);
              event.currentTarget.select();
            }}
            onBlur={() => setActive((was) => was === index ? -1 : was)}
            onChange={(event) => {
              if (!event.currentTarget.value) {
                const slots = current.padEnd(count, " ").split("");
                slots[index] = " ";
                commit(slots.join(""));
              } else fill(index, event.currentTarget.value);
            }}
            onPaste={(event) => {
              event.preventDefault();
              fill(index, event.clipboardData.getData("text"));
            }}
            onKeyDown={(event) => {
              if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
              if (/^\d$/.test(event.key)) {
                event.preventDefault();
                fill(index, event.key);
              } else if (event.key === "Backspace" || event.key === "Delete") {
                event.preventDefault();
                const at = event.key === "Backspace" && !digit ? Math.max(0, index - 1) : index;
                const slots = current.padEnd(count, " ").split("");
                slots[at] = " ";
                commit(slots.join(""));
                focus(at);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "Home" || event.key === "End") {
                event.preventDefault();
                focus(event.key === "Home" ? 0 : event.key === "End" ? count - 1 : index + (event.key === "ArrowLeft" ? -1 : 1));
              }
            }}
          />
        ))}
      </Row>
      {help && <div className="tm-entry-fold tm-help" data-open={!error} aria-hidden={Boolean(error) || undefined}><p id={`${key}-help`}>{help}</p></div>}
      <div className="tm-entry-fold tm-entry-error tm-error" data-open={Boolean(error)}>{error ? <p id={`${key}-error`} role="alert">{error}</p> : <p aria-hidden="true">{lastError.current}</p>}</div>
    </div>
  );
});
