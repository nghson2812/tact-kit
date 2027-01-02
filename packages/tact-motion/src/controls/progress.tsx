"use client";
import { forwardRef, useEffect, useId, useMemo, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Ink, InkShape, Sweat, drawSweat } from "./ink.tsx";
import { Scene, clamp, tune, useScene, type Size } from "./scene.ts";
import { mergeRefs } from "./utils.ts";

const LINE = 45;
const EDGE = 9;
const R = 18;
const GRAVITY = 1500;

/** The bar is a slack line. Ink's weight bends it, and the finish throws him in the air. */
class ProgressScene extends Scene {
  protected override readonly high = 68;
  ink = new Ink(this, "ink", EDGE + 12, LINE - R, R);
  private share = 0;
  private active = false;
  private movedAt = 0;
  private stalled = false;
  /** How far the line hangs below its ends. */
  private sag = this.spring(6, 430, 13);
  /** Height above the line, with real gravity. */
  private air = 0;
  private rise = 0;
  private stride = 0;
  private jumps = 0;

  private get from() {
    return EDGE + 12;
  }
  private place(share: number) {
    return this.from + (this.w - 2 * this.from) * share;
  }
  protected override layout() {
    this.ink.x.t = this.place(this.share);
  }

  set(share: number, active: boolean) {
    const { ink } = this;
    const before = this.share;
    const wasActive = this.active;
    this.active = active;
    this.share = share;
    if (share === before && active === wasActive) return;
    this.movedAt = this.time;
    this.stalled = false;
    this.wake();
    if (share === before) {
      if (!active && share < 1) this.relax();
      return;
    }
    tune(ink.x, this.place(share), 95, 17);
    if (share >= 1) return this.finish();
    this.drop();
    this.jumps = 0;
    if (share < before) {
      ink.feel("shock");
      ink.look(-1);
      ink.tilt.t = -14;
      this.cue("relax", 0.7, () => this.relax());
      return;
    }
    ink.feel("determined");
    ink.look(1);
    ink.tilt.t = 11;
    if (share - before > 0.14) this.hop(170);
    this.cue("relax", 0.8, () => (this.active ? this.stall() : this.relax()));
  }
  private relax() {
    this.stalled = false;
    this.ink.tilt.t = 0;
    this.ink.look(0);
    this.ink.feel("normal");
  }
  /** No new value: he has to balance on the spot. */
  private stall() {
    if (!this.active || this.share <= 0 || this.share >= 1) return this.relax();
    this.stalled = true;
    this.movedAt = this.time;
    this.ink.feel("alert");
  }
  private finish() {
    this.drop();
    this.stalled = false;
    this.ink.look(1);
    this.ink.feel("determined");
    this.jumps = 3;
    this.cue("crouch", 0.42, () => {
      // Load the line, then let it throw him.
      this.sag.d += 420;
      this.ink.kick(6);
      this.ink.tilt.t = 0;
      this.ink.feel("strain");
      this.cue("throw", 0.13, () => {
        this.hop(290);
        this.ink.feel("shock");
        this.cue("joy", 0.2, () => {
          this.ink.look(0);
          this.ink.feel("joy");
        });
        this.cue("calm", 2.4, () => this.ink.feel("normal"));
      });
    });
  }
  private hop(speed: number) {
    if (this.quiet || this.air > 0) return;
    this.rise = speed;
    this.air = 0.01;
    this.ink.kick(-4);
    this.sag.d -= speed * 0.5;
  }

  protected override busy() {
    return this.air > 0 || (this.stalled && !this.quiet);
  }
  protected override step(dt: number) {
    const { ink, sag } = this;
    if (this.quiet) this.air = 0;
    if (this.air > 0) {
      this.rise -= GRAVITY * dt;
      this.air += this.rise * dt;
      if (this.air <= 0) {
        const speed = -this.rise;
        this.air = 0;
        this.rise = 0;
        sag.d += speed * 0.95;
        ink.kick(speed * 0.021);
        if (this.jumps > 1) {
          this.jumps--;
          this.cue("again", 0.1, () => this.hop(speed * 0.62));
        }
      }
    }
    const u = clamp((ink.x.v - EDGE) / Math.max(1, this.w - 2 * EDGE));
    sag.t = this.air > 0 ? 0 : 1 + 15 * 4 * u * (1 - u);
    if (this.stalled) {
      const t = this.time - this.movedAt;
      const swing = Math.min(1, t / 2.4);
      ink.tilt.t = Math.sin(t * 4.6) * (7 + 13 * swing);
      ink.look(Math.sin(t * 4.6) * 0.7, 0.75);
      if (swing > 0.75 && ink.mood === "alert") ink.feel("shock");
    }
    // A short stride while he runs, tied to distance and not to time.
    this.stride = Math.abs(Math.sin(ink.x.v * 0.085)) * clamp(Math.abs(ink.x.d) / 90);
    if (ink.mood === "normal") ink.lookAt(this.pointer);
    ink.grounded = this.air === 0;
  }
  protected draw() {
    const { ink, w } = this;
    const x = ink.x.v;
    const dip = this.sag.v;
    const low = LINE + dip;
    // The height is a drawing result, so the eyes do not read it as speed.
    ink.y.v = ink.y.t = low - 4 - R - this.air - this.stride * 4;
    ink.shadowY = low - 4;
    const bend = Math.min(16, Math.max(2, (x - EDGE) * 0.6), Math.max(2, (w - EDGE - x) * 0.6));
    const slopeL = dip / Math.max(1, x - EDGE);
    const slopeR = dip / Math.max(1, w - EDGE - x);
    const left = `M${EDGE} ${LINE}L${(x - bend).toFixed(2)} ${(low - slopeL * bend).toFixed(2)}Q${x.toFixed(2)} ${low.toFixed(2)} `;
    const mid = `${x.toFixed(2)} ${(low - (slopeL + slopeR) * bend * 0.25).toFixed(2)}`;
    this.part("track").setAttribute(
      "d",
      `${left}${(x + bend).toFixed(2)} ${(low - slopeR * bend).toFixed(2)}L${w - EDGE} ${LINE}`,
    );
    this.part("fill").setAttribute("d", `M${EDGE} ${LINE}L${(x - bend).toFixed(2)} ${(low - slopeL * bend).toFixed(2)}Q${(x - bend / 2).toFixed(2)} ${(low - slopeL * bend * 0.5).toFixed(2)} ${mid}${this.share >= 1 ? `L${w - EDGE} ${LINE}` : ""}`);
    this.part("fill").style.opacity = String(clamp((x - this.from) / 10));
    const worry = this.stalled && !this.quiet ? clamp((this.time - this.movedAt) / 2 - 0.4) : 0;
    drawSweat(this.part("sweat"), x, ink.y.v, worry, this.time, 1, this.s);
    ink.draw();
  }
}

export type ProgressProps = Omit<ComponentPropsWithoutRef<"div">, "children"> & {
  value: number;
  max?: number;
  label: ReactNode;
  /** The value in words, on the right. */
  text?: ReactNode;
  /** The value in words for screen readers. Defaults to a rounded percentage. */
  valueText?: string;
  /** True while work continues. Without a new value, Ink then has to balance. */
  active?: boolean;
  size?: Size;
};

export const Progress = forwardRef<HTMLDivElement, ProgressProps>(function Progress(
  { value, max = 100, label, text, valueText, active = false, size = "default", className = "", style, ...props },
  ref,
) {
  const id = useId();
  const share = max > 0 ? clamp(value / max) : 0;
  const pct = share * 100;
  const [root, scene] = useScene<HTMLDivElement, ProgressScene>(() => new ProgressScene());
  const mergedRef = useMemo(() => mergeRefs<HTMLDivElement>(ref), [ref]);
  useEffect(() => scene.set(share, active), [scene, share, active]);
  return (
    <div {...props} ref={mergedRef} className={`tm tm-group ${className}`} style={style} data-size={size}>
      <div
        ref={root}
        className="tm-progress"
        role="progressbar"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(share * max)}
        aria-valuetext={valueText ?? `${Math.round(pct)}%`}
        data-complete={share >= 1 || undefined}
      >
        <svg className="tm-stage" aria-hidden="true">
          <path data-p="track" className="tm-line" />
          <path data-p="fill" className="tm-line tm-line-fill" />
          <Sweat />
          <InkShape name="ink" />
        </svg>
      </div>
      <div className="tm-row"><span id={id} className="tm-label">{label}</span><span className="tm-value">{text}</span></div>
    </div>
  );
});
