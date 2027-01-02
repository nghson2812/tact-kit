"use client";
import { forwardRef, useMemo, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, tune, useScene, type Size } from "./scene.ts";
import { place } from "./things.tsx";
import { mergeRefs } from "./utils.ts";

const X = 60;
const RIM = 58;
const FLOOR = 94;
const PEEK = 45;
const FLIGHT = 3.4;

/** Ink looks for something in an empty box. The only thing in it is a moth. */
class EmptyScene extends Scene {
  protected override readonly high = 100;
  ink = new Ink(this, "ink", X, 76, 14);
  private box = this.spring(-46, 260, 17);
  private squash = this.spring(0, 420, 15);
  private flap = this.spring(0, 170, 11);
  private wings = this.spring(0, 160, 16);
  private flight = -1;
  private landed = false;
  private started = false;
  private rest = PEEK;

  override mount(root: HTMLElement) {
    const stop = super.mount(root);
    let seen: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === "undefined") {
      this.open();
    } else {
      seen = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen?.disconnect();
        this.open();
      }, { threshold: 0.4 });
      seen.observe(root);
    }
    // The action below the words wakes his interest.
    const frame = root.parentElement!;
    const action = frame.querySelector(".tm-vacant-action");
    const hope = () => this.hope(true);
    const calm = () => this.hope(false);
    const poke = () => this.poke();
    action?.addEventListener("pointerenter", hope);
    action?.addEventListener("focusin", hope);
    action?.addEventListener("pointerleave", calm);
    action?.addEventListener("focusout", calm);
    root.addEventListener("pointerdown", poke);
    return () => {
      seen?.disconnect();
      action?.removeEventListener("pointerenter", hope);
      action?.removeEventListener("focusin", hope);
      action?.removeEventListener("pointerleave", calm);
      action?.removeEventListener("focusout", calm);
      root.removeEventListener("pointerdown", poke);
      stop();
    };
  }

  private open() {
    const { ink } = this;
    this.started = true;
    this.box.t = 0;
    this.wake();
    this.cue("land", 0.2, () => (this.squash.d = 5));
    this.cue("rattle", 0.55, () => (this.squash.d = -3));
    this.cue("flaps", 0.8, () => {
      this.flap.t = 1;
      this.squash.d = 4;
      ink.r.t = 20;
      tune(ink.y, PEEK, 210, 14);
      ink.feel("alert");
      this.takeOff();
    });
  }
  private takeOff() {
    this.landed = false;
    this.flight = 0;
    this.wake();
  }
  private poke() {
    if (!this.started || !this.landed || this.quiet) return;
    this.ink.kick(9);
    this.ink.feel("shock");
    this.cue("follow", 0.5, () => this.ink.feel("alert"));
    this.takeOff();
  }
  private hope(on: boolean) {
    const { ink } = this;
    if (!this.started || ink.r.t < 20) return;
    if (this.landed || this.quiet) ink.feel(on ? "joy" : "normal");
    this.rest = on ? PEEK - 4 : PEEK;
    tune(ink.y, this.rest, 300, 15);
    if (on && !this.quiet) {
      ink.y.d = -190;
      this.squash.d = 2;
    }
    this.wake();
  }

  /** The moth climbs out, wanders round his head, and sits down on it. */
  private moth() {
    const u = clamp(this.flight / FLIGHT);
    const seat = { x: this.ink.at.x + 1, y: this.ink.at.y - this.ink.r.v * 0.98 };
    if (this.landed) return seat;
    const wander = Math.sin(Math.PI * u) ** 0.8;
    const ease = u * u * (3 - 2 * u);
    return {
      x: mix(X + 8, seat.x, ease) + wander * (43 * Math.sin(u * 11) + 5 * Math.sin(this.time * 17)),
      y: mix(RIM + 8, seat.y, ease) - wander * (17 + 11 * Math.sin(u * 17 + 1)) + wander * 3 * Math.sin(this.time * 23),
    };
  }
  protected override busy() {
    return this.flight >= 0 && !this.landed && !this.quiet;
  }
  protected override step(dt: number) {
    const { ink } = this;
    if (this.quiet && this.started) {
      this.flap.t = 1;
      ink.r.t = 20;
      ink.y.t = this.rest;
      this.flight = FLIGHT;
      this.landed = true;
      return;
    }
    if (this.flight >= 0 && !this.landed) {
      this.flight += dt;
      const at = this.moth();
      ink.look((at.x - ink.x.v) / 34, (at.y - ink.y.v) / 34);
      if (this.flight >= FLIGHT) {
        this.landed = true;
        ink.kick(3);
        // He looks up at his guest. Then he accepts the situation.
        ink.look(0, -1);
        ink.feel("skeptic");
        this.wings.d = 24;
        this.cue("twitch", 0.7, () => (this.wings.d = 26));
        this.cue("accept", 1.5, () => {
          ink.feel("normal");
          ink.look(0, 0);
          this.wings.d = 18;
        });
      }
    } else if (this.landed && ink.mood !== "skeptic" && ink.mood !== "shock") ink.lookAt(this.pointer);
  }
  protected draw() {
    const { ink } = this;
    const wide = 1 + clamp(this.squash.v, -0.2, 0.25);
    const y = this.quiet ? 0 : this.box.v;
    const put = `translate(${X} ${(FLOOR + y).toFixed(2)}) scale(${wide.toFixed(3)} ${(1 / wide).toFixed(3)}) translate(${-X} ${-FLOOR})`;
    this.part("back").setAttribute("transform", put);
    this.part("front").setAttribute("transform", put);
    const opacity = this.quiet ? 1 : clamp(1 + this.box.v / 30);
    for (const name of ["back", "front"]) this.part(name).style.opacity = opacity.toFixed(2);
    // Each flap turns round its corner of the box: from flat on top to hanging outward.
    for (const [name, side] of [["flapL", -1], ["flapR", 1]] as const) {
      const angle = mix(0, 215, this.flap.v) * (Math.PI / 180);
      const [cx, cy] = [X + side * 30, RIM];
      const [dx, dy] = [-side * 28 * Math.cos(angle), -28 * Math.sin(angle) * 0.62];
      this.part(name).setAttribute("d", `M${cx} ${cy}L${(cx + dx).toFixed(2)} ${(cy + dy).toFixed(2)}`);
    }
    ink.alpha = this.flap.v > 0.05 || this.quiet ? 1 : 0;
    ink.draw();
    const at = this.moth();
    const flying = this.flight >= 0 && !this.landed;
    const on = this.flight >= 0;
    place(this.part("moth"), at.x, at.y, on ? 1 : 0, flying ? 14 * Math.sin(this.time * 9) : 0);
    const beat = flying ? 0.35 + 0.65 * Math.abs(Math.sin(this.time * 34)) : clamp(0.62 + this.wings.v * 0.3, 0.2, 1.1);
    this.part("wingL").setAttribute("transform", `scale(${beat.toFixed(3)} 1)`);
    this.part("wingR").setAttribute("transform", `scale(${(-beat).toFixed(3)} 1)`);
  }
}

export type EmptyStateProps = Omit<ComponentPropsWithoutRef<"div">, "children" | "title"> & {
  title: string;
  text?: ReactNode;
  action?: ReactNode;
  /** The heading level that fits the page. */
  level?: "h2" | "h3" | "p";
  size?: Size;
};

export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  { title, text, action, level: Title = "h2", size = "default", className = "", style, ...props },
  ref,
) {
  const [root] = useScene<HTMLSpanElement, EmptyScene>(() => new EmptyScene());
  const mergedRef = useMemo(() => mergeRefs<HTMLDivElement>(ref), [ref]);
  const wing = "M0 0C-3 -8 -11 -9 -12 -4C-12 0 -7 2 -4 1C-8 3 -8 7 -5 7C-2 7 0 3 0 0Z";
  return (
    <div {...props} ref={mergedRef} className={`tm tm-vacant ${className}`} style={style} data-size={size}>
      <span ref={root} className="tm-vacant-scene" aria-hidden="true">
        <svg className="tm-stage">
          <g data-p="back">
            <ellipse className="tm-shadow" cx={X} cy={FLOOR} rx="36" ry="4" />
            <path className="tm-box-inside" d={`M${X - 30} ${RIM}L${X - 24} ${RIM - 8}H${X + 24}L${X + 30} ${RIM}V${FLOOR - 4}H${X - 30}Z`} />
          </g>
          <InkShape name="ink" />
          <g data-p="front">
            <path className="tm-carton" d={`M${X - 30} ${RIM}H${X + 30}V${FLOOR - 3}Q${X + 30} ${FLOOR} ${X + 27} ${FLOOR}H${X - 27}Q${X - 30} ${FLOOR} ${X - 30} ${FLOOR - 3}Z`} />
            <path className="tm-carton-tape" d={`M${X} ${RIM}V${RIM + 13}`} />
            <path data-p="flapL" className="tm-carton-flap" />
            <path data-p="flapR" className="tm-carton-flap" />
          </g>
          <g data-p="moth">
            <g data-p="wingL"><path className="tm-moth" d={wing} /></g>
            <g data-p="wingR"><path className="tm-moth" d={wing} /></g>
            <path className="tm-moth-body" d="M0 -4V5" />
          </g>
        </svg>
      </span>
      <Title className="tm-vacant-title">{title}</Title>
      {text && <p className="tm-vacant-text">{text}</p>}
      {action && <div className="tm-vacant-action">{action}</div>}
    </div>
  );
});
