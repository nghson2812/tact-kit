"use client";
import * as React from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, smoothstep, tune, type Size } from "./scene.ts";
import { SwitchButton, type SwitchButtonProps } from "./switch-button.tsx";

const R = 14.5;
const UP = 23.5;
/** Here the hill hides him and his rays. */
const DOWN = 70;
const STARS = [[16, 13, 1.7], [33, 24, 1.2], [47, 10, 1.9], [60, 21, 1.1], [8, 29, 1.1]] as const;
const STARS_ROUND = [[9, 21, 1.4], [14, 9, 1.1], [43, 12, 1.6], [45, 27, 1.1], [30, 4.5, 1]] as const;
const f = (value: number) => value.toFixed(2);

/** By day Ink is the sun. He sets behind the hill, and he rises as the moon. */
class SkyScene extends Scene {
  ink: Ink;
  /** What he is now. It changes behind the hill. */
  private moon: boolean;
  private night;
  private rays;
  private turn;
  private cloud;
  private stars;
  private hover = false;
  private dragging = false;

  constructor(private dark: boolean, private readonly round: boolean) {
    super();
    this.moon = dark;
    this.ink = new Ink(this, "ink", this.side(), UP, R);
    this.ink.grounded = false;
    this.ink.shadow = false;
    this.night = this.spring(dark ? 1 : 0, 46, 13);
    this.rays = this.spring(dark ? 0 : 1, 260, 15);
    this.turn = this.spring(0, 60, 12);
    this.cloud = this.spring(dark ? 0 : 1, 70, 15);
    this.stars = STARS.map(() => this.spring(dark ? 1 : 0, 300, 13));
    this.ink.feel(dark ? "sleep" : "normal");
  }
  get slides() {
    return !this.round;
  }
  private side() {
    return this.round ? 26 : this.moon ? 78 : 26;
  }
  get thumb() {
    return this.round ? 26 : this.night.v * 52 + 26;
  }

  flip(dark: boolean) {
    if (dark === this.dark) return;
    this.dark = dark;
    this.go();
  }
  private go() {
    const { ink, dark } = this;
    this.drop();
    this.night.t = dark ? 1 : 0;
    this.cloud.t = dark ? 0 : 1;
    if (dark) this.stars.forEach((star, i) => this.cue(`star ${i}`, 0.34 + i * 0.09, () => (star.t = 1)));
    else this.stars.forEach((star) => (star.t = 0));
    if (this.quiet) this.swap();
    // He changed his mind before he was behind the hill.
    else if (this.moon === dark) this.rise();
    else {
      ink.feel(this.moon ? "shock" : "drowsy");
      ink.look(this.moon ? -0.6 : 0.6, 0.8);
      this.rays.t = 0.35;
      // A small jump, and then he goes down.
      ink.y.d = -95;
      tune(ink.y, DOWN, 150, 17);
      if (!this.round) ink.x.t = this.side() + (this.moon ? -7 : 7);
    }
    this.wake();
  }
  private swap() {
    this.moon = this.dark;
    this.ink.x.v = this.ink.x.t = this.side();
    this.ink.x.d = 0;
    this.rays.v = this.rays.d = 0;
    this.rise();
  }
  private rise() {
    const { ink, moon } = this;
    ink.x.t = this.side();
    tune(ink.y, UP, 190, 15);
    ink.feel(moon ? "alert" : "joy");
    ink.look(0, moon ? -0.5 : 0);
    this.rays.t = moon ? 0 : 1;
    if (!moon) this.turn.t += 45;
    if (moon) {
      this.cue("yawn", 0.85, () => {
        ink.look(0, 0.3);
        ink.feel("drowsy");
      });
      this.cue("calm", 1.35, () => this.rest());
    } else this.cue("calm", 1, () => this.rest());
  }
  private rest() {
    this.ink.look(0, 0);
    this.ink.feel(this.moon ? (this.hover ? "wink" : "sleep") : "normal");
  }
  drag(x: number) {
    this.dragging = true;
    this.flip(clamp(x, 26, 78) > 52);
  }
  release() {
    this.dragging = false;
    return this.dark;
  }
  point(hover: boolean) {
    this.hover = hover;
    const { ink } = this;
    if (this.moon && (ink.mood === "sleep" || ink.mood === "wink")) this.rest();
    if (!this.moon && hover) this.turn.t += 22.5;
    this.wake();
  }

  protected override step() {
    const { ink } = this;
    if (this.moon !== this.dark && ink.y.v > DOWN - 8) this.swap();
    if (!this.dragging && (ink.mood === "normal" || ink.mood === "wink")) ink.lookAt(this.pointer);
  }
  protected draw() {
    const { ink } = this;
    const night = clamp(this.night.v);
    this.part("night").style.opacity = night.toFixed(3);
    // The red of the evening is strongest in the middle.
    this.part("dusk").style.opacity = (Math.sin(night * Math.PI) ** 1.3 * 0.9).toFixed(3);
    const bodies = this.part("ink");
    bodies.dataset["body"] = this.moon ? "moon" : "sun";
    ink.draw();
    const { x, y } = ink.at;
    const rays = this.part("rays");
    rays.setAttribute("transform", `translate(${f(x)} ${f(y)}) rotate(${f(this.turn.v)}) scale(${f(Math.max(0, 0.72 + 0.28 * this.rays.v))})`);
    rays.style.opacity = this.moon ? "0" : clamp(this.rays.v * 1.4).toFixed(3);
    const shade = this.part("shade");
    shade.style.opacity = this.moon ? "1" : "0";
    shade.setAttribute("transform", `translate(${f(x)} ${f(y)})`);
    this.part("cloud").setAttribute("transform", `translate(${f((1 - this.cloud.v) * 30)} ${f((1 - this.cloud.v) * 12)})`);
    this.part("cloud").style.opacity = smoothstep(0.1, 0.8, this.cloud.v).toFixed(3);
    [...this.part("stars").children].forEach((star, i) => {
      const [sx, sy] = (this.round ? STARS_ROUND : STARS)[i]!;
      star.setAttribute("transform", `translate(${sx} ${sy}) scale(${f(Math.max(0, this.stars[i]!.v))})`);
    });
  }
}

/** A star with four points. */
const star = (r: number) => `M0 ${-2 * r}Q${0.3 * r} ${-0.3 * r} ${2 * r} 0Q${0.3 * r} ${0.3 * r} 0 ${2 * r}Q${-0.3 * r} ${0.3 * r} ${-2 * r} 0Q${-0.3 * r} ${-0.3 * r} 0 ${-2 * r}Z`;

export type DayNightSwitchProps = Omit<SwitchButtonProps, "make"> & {
  size?: Size;
  /** "wide" is a track. "round" is a small window, for a toolbar. */
  shape?: "wide" | "round";
};

/** Day or night. It is on when the page is dark. */
export const DayNightSwitch = React.forwardRef<HTMLButtonElement, DayNightSwitchProps>(function DayNightSwitch(
  { size = "default", shape = "wide", className = "", ...props },
  ref,
) {
  const round = shape === "round";
  const w = round ? 52 : 104;
  return (
    <SwitchButton
      {...props}
      ref={ref}
      data-size={size}
      data-shape={shape}
      className={`tm-sky ${className}`}
      make={(dark) => new SkyScene(dark, round)}
    >
      <span className="tm-sky-window" aria-hidden="true">
        <svg className="tm-stage">
          <rect className="tm-sky-day" width={w} height="52" />
          <rect data-p="night" className="tm-sky-night" width={w} height="52" />
          <rect data-p="dusk" className="tm-sky-dusk" width={w} height="52" />
          <g data-p="stars" className="tm-star">{(round ? STARS_ROUND : STARS).map(([x, y, r]) => <path key={`${x} ${y}`} d={star(r)} />)}</g>
          <g data-p="rays" className="tm-ray">{Array.from({ length: 8 }, (_, i) => <path key={i} d="M0 -17.8V-20" transform={`rotate(${i * 45})`} />)}</g>
          <InkShape name="ink" />
          <path data-p="shade" className="tm-crescent" d="M6.3 -13.05A14.5 14.5 0 1 1 -13.05 6.3A15 15 0 0 0 6.3 -13.05Z" />
          <g data-p="cloud" className="tm-cloud">{round
            ? <path d="M33 43a5 5 0 0 1 1.4-9.8a6.6 6.6 0 0 1 12.4 1.6a4.2 4.2 0 0 1 0 8.2Z" />
            : <><path d="M64 29a5 5 0 0 1 .8-9.9a7.4 7.4 0 0 1 14-.2a5.1 5.1 0 0 1 1.2 10.1Z" /><path d="M85 19a3 3 0 0 1 .4-5.9a4.6 4.6 0 0 1 8.6 0a3 3 0 0 1 .4 5.9Z" /></>}</g>
          <path className="tm-hill-far" d={round ? "M0 43Q14 35 30 42T52 40V52H0Z" : "M0 43Q20 34 44 42T80 40T104 42V52H0Z"} />
          <path className="tm-hill" d={round ? "M0 47Q20 40 52 48V52H0Z" : "M0 48Q34 39 64 47T104 45V52H0Z"} />
        </svg>
      </span>
    </SwitchButton>
  );
});
