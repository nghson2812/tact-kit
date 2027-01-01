import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, tune } from "./scene.ts";
import { SwitchButton, type SwitchProps } from "./switch-button.tsx";

const R = 14;
/** Where he stands by day, and where he lies at night. */
const WIDE = { day: [24, 31], night: [79, 25] } as const;
const ROUND = { day: [26, 22], night: [26, 27] } as const;
const STARS = [[40, 11, 1.6], [12, 27, 1.1], [52, 23, 1.2]] as const;
const STARS_ROUND = [[23, 6, 1.1], [7.5, 26, 1.1], [46, 23, 1]] as const;
const f = (value: number) => value.toFixed(2);

/** At night Ink hops into bed, pulls up the blanket and falls asleep. In the morning he throws it off. */
class BedScene extends Scene {
  ink: Ink;
  private readonly spots: typeof WIDE | typeof ROUND;
  private night;
  private cover;
  private bed;
  private stars;
  private zs;
  private hover = false;
  private asleepAt = 0;

  constructor(private dark: boolean, private readonly round: boolean) {
    super();
    this.spots = round ? ROUND : WIDE;
    const [x, y] = this.spots[dark ? "night" : "day"];
    this.ink = new Ink(this, "ink", x, y, R);
    this.ink.grounded = true;
    this.ink.shadowY = round ? -200 : 46;
    this.night = this.spring(dark ? 1 : 0, 50, 14);
    this.cover = this.spring(dark ? 1 : 0, 120, 15);
    this.bed = this.spring(0, 420, 13);
    this.stars = STARS.map(() => this.spring(dark ? 1 : 0, 300, 13));
    this.zs = [0, 1].map(() => this.spring(dark ? 1 : 0, 200, 14));
    this.ink.feel(dark ? "sleep" : "normal");
    if (dark) this.ink.tilt.t = this.tilt;
  }
  private get tilt() {
    return this.round ? 0 : 5;
  }
  get thumb() {
    return this.round ? 26 : this.ink.x.v;
  }

  flip(dark: boolean) {
    if (dark === this.dark) return;
    this.dark = dark;
    const { ink } = this;
    this.drop();
    this.night.t = dark ? 1 : 0;
    ink.tilt.t = 0;
    for (const z of this.zs) z.t = 0;
    if (dark) this.stars.forEach((star, i) => this.cue(`star ${i}`, 0.3 + i * 0.11, () => (star.t = 1)));
    else for (const star of this.stars) star.t = 0;
    if (dark) {
      // One small crouch, and then he jumps.
      ink.feel("drowsy");
      ink.look(0.8, -0.2);
      ink.squash.t = 0.2;
      this.cue("jump", 0.13, () => this.jump(-215));
      this.cue("land", 0.46, () => this.land());
      this.cue("pull", 0.56, () => {
        ink.feel("joy");
        ink.look(-0.4, 0.5);
        tune(this.cover, 1, 120, 13);
      });
      this.cue("yawn", 1.15, () => {
        ink.feel("drowsy");
        ink.look(0, 0.2);
        ink.tilt.t = this.tilt;
      });
      this.cue("sleep", 1.7, () => this.sleep());
    } else {
      ink.feel("shock");
      ink.look(-0.8, -0.2);
      tune(this.cover, 0, 210, 17);
      this.cue("jump", 0.16, () => this.jump(-235));
      this.cue("land", 0.5, () => this.land());
      this.cue("stretch", 0.62, () => {
        ink.feel("joy");
        ink.squash.t = -0.13;
      });
      this.cue("calm", 1.15, () => {
        ink.squash.t = 0;
        ink.look(0, 0);
        ink.feel("normal");
      });
    }
    if (this.quiet) this.pose();
    this.wake();
  }
  private jump(force: number) {
    const { ink } = this;
    const [x, y] = this.spots[this.dark ? "night" : "day"];
    ink.squash.t = 0;
    tune(ink.x, x, 120, 20);
    tune(ink.y, y, 170, 19);
    if (!this.round) ink.y.d = force;
    else ink.y.d = this.dark ? -70 : -60;
  }
  private land() {
    this.ink.kick(5);
    this.bed.d = this.dark ? 60 : -30;
  }
  private sleep() {
    this.asleepAt = this.time;
    this.ink.look(0, 0);
    this.ink.feel(this.hover ? "wink" : "sleep");
    this.zs.forEach((z, i) => this.cue(`z ${i}`, 0.15 + i * 0.28, () => (z.t = 1)));
  }
  /** Reduced motion: the last picture at once. */
  private pose() {
    const { ink, dark } = this;
    this.drop();
    [ink.x.t, ink.y.t] = this.spots[dark ? "night" : "day"];
    ink.squash.t = 0;
    ink.tilt.t = dark ? this.tilt : 0;
    ink.look(0, 0);
    ink.feel(dark ? "sleep" : "normal");
    this.cover.t = dark ? 1 : 0;
    for (const spring of [...this.stars, ...this.zs]) spring.t = dark ? 1 : 0;
  }
  drag(x: number) {
    if (!this.round) this.flip(x > 52);
  }
  release() {
    return this.dark;
  }
  point(hover: boolean) {
    this.hover = hover;
    const { ink } = this;
    if (ink.mood === "sleep" || ink.mood === "wink") ink.feel(hover ? "wink" : "sleep");
    this.wake();
  }

  protected override step() {
    const { ink } = this;
    if (ink.mood === "normal" || ink.mood === "wink") ink.lookAt(this.pointer);
    if (ink.mood === "sleep" && !this.quiet) {
      const age = this.time - this.asleepAt;
      ink.squash.t = 0.035 * clamp(9 - age) * Math.sin(age * 2.4);
    }
  }
  protected draw() {
    const { ink, round } = this;
    const night = clamp(this.night.v);
    const c = this.cover.v;
    const sag = this.bed.v;
    this.part("night").style.opacity = night.toFixed(3);
    ink.draw();
    this.part("bed").setAttribute("transform", `translate(0 ${f(sag)})`);
    // The blanket goes up and down with his breath.
    const breath = -ink.squash.v * 14 * clamp(c);
    const blanket = this.part("blanket");
    const cuff = this.part("cuff");
    if (round) {
      const y = mix(43, 32, c) + breath + sag;
      const top = `M-4 ${f(y + 3)}Q26 ${f(y - 4)} 56 ${f(y + 3)}`;
      blanket.setAttribute("d", `${top}V60H-4Z`);
      cuff.setAttribute("d", top);
    } else {
      const edge = mix(59, 93.5, c);
      const y = mix(34.5, 30.5, clamp(c, 0, 1.2)) + breath + sag;
      const foot = mix(35, 37, c) + sag;
      const up = mix(48, 60, c);
      blanket.setAttribute("d", `M44 47V${f(foot + 3)}Q44 ${f(foot)} 47 ${f(foot)}C${f(up)} ${f(foot)} ${f(up + 1)} ${f(y)} ${f(mix(54, 71, c))} ${f(y)}H${f(edge - 2)}Q${f(edge + 1)} ${f(y)} ${f(edge + 1)} ${f(y + 3)}V47Z`);
      cuff.setAttribute("d", `M${f(mix(50, 67, c))} ${f(y + 1.2)}H${f(edge - 1.2)}`);
    }
    this.part("sun").setAttribute("transform", `translate(${round ? 11 : 62} ${f(mix(round ? 13 : 13, -14, night))})`);
    this.part("moon").setAttribute("transform", `translate(${round ? 12.5 : 25} ${f(mix(66, round ? 13.5 : 15, this.night.v))})`);
    [...this.part("stars").children].forEach((star, i) => {
      const [x, y] = (round ? STARS_ROUND : STARS)[i]!;
      star.setAttribute("transform", `translate(${x} ${y}) scale(${f(Math.max(0, this.stars[i]!.v))})`);
    });
    [...this.part("zs").children].forEach((z, i) => {
      const v = this.zs[i]!.v;
      const [x, y] = round ? [[37, 14], [43, 7.5]][i]! : [[66, 15], [59, 8]][i]!;
      z.setAttribute("transform", `translate(${f(x! + (1 - v) * 5)} ${f(y! + (1 - v) * 7)}) scale(${f(Math.max(0, v) * (i ? 0.75 : 1))})`);
    });
  }
}

const star = (r: number) => `M0 ${-2 * r}Q${0.3 * r} ${-0.3 * r} ${2 * r} 0Q${0.3 * r} ${0.3 * r} 0 ${2 * r}Q${-0.3 * r} ${0.3 * r} ${-2 * r} 0Q${-0.3 * r} ${-0.3 * r} 0 ${-2 * r}Z`;

export type BedtimeSwitchProps = SwitchProps & {
  /** "wide" is a track. "round" is a small window, for a toolbar. */
  shape?: "wide" | "round";
};

/** Day or night, with a bed. It is on when the page is dark. */
export function BedtimeSwitch({ size = "default", shape = "wide", className = "", ...props }: BedtimeSwitchProps) {
  const round = shape === "round";
  const w = round ? 52 : 104;
  return (
    <SwitchButton {...props} data-size={size} data-shape={shape} className={`tm-sky tm-bedtime ${className}`} make={(dark) => new BedScene(dark, round)}>
      <span className="tm-sky-window" aria-hidden="true">
        <svg className="tm-stage">
          <rect className="tm-room-day" width={w} height="52" />
          <rect data-p="night" className="tm-sky-night" width={w} height="52" />
          <circle data-p="sun" className="tm-room-sun" r="6" />
          <path data-p="moon" className="tm-room-moon" d="M2.5 -6.5A7 7 0 1 0 6.5 2.5A5.6 5.6 0 0 1 2.5 -6.5Z" />
          <g data-p="stars" className="tm-star">{(round ? STARS_ROUND : STARS).map(([x, y, r]) => <path key={`${x} ${y}`} d={star(r)} />)}</g>
          {!round && <rect className="tm-floor" y="45" width={w} height="7" />}
          <g data-p="bed">{round
            ? <rect className="tm-pillow" x="5" y="19" width="42" height="26" rx="11" />
            : <><rect className="tm-wood-dark" x="96.5" y="17" width="5" height="32" rx="2.5" /><rect className="tm-wood-dark" x="41" y="33" width="4.5" height="16" rx="2.25" /><rect className="tm-pillow" x="82" y="21" width="14.5" height="21" rx="6.5" /><rect className="tm-mattress" x="43" y="39.5" width="55" height="7.5" rx="3" /></>}</g>
          <InkShape name="ink" />
          <path data-p="blanket" className="tm-blanket" />
          <path data-p="cuff" className="tm-cuff" />
          <g data-p="zs" className="tm-z"><path d="M-2.6 -2.6H2.6L-2.6 2.6H2.6" /><path d="M-2.6 -2.6H2.6L-2.6 2.6H2.6" /></g>
        </svg>
      </span>
    </SwitchButton>
  );
}
