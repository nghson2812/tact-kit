"use client";
import { forwardRef, useEffect, useId, useMemo, useRef, type ComponentProps, type MouseEvent } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, snapSpring, tune, useFinish, useScene, type Size } from "./scene.ts";
import { Boot, place } from "./things.tsx";
import { composeHandlers, mergeRefs, useIsomorphicLayoutEffect } from "./utils.ts";

const HOME = 22;
const HOLE = { x: 63, y: 42, rx: 14, ry: 4.6 };
const DEEP = 74;
/** Space before the words: closed, and open for the hole. */
const CLOSED = 46;
const OPEN = 86;
const AFTER = 20;
const DROPS = 16;
const NOTES = 6;
type Haul = "more" | "end" | "failed";
const n = (value: number) => value.toFixed(2);

/** The older items are under the floor. The button opens a hole only while Ink fishes for them. */
class LoadMoreScene extends Scene {
  ink = new Ink(this, "ink", HOME, 29, 18);
  private rod = this.spring(0, 380, 25);
  /** The direction of the rod in degrees. */
  private swing = this.spring(-48, 210, 15);
  private bend = this.spring(0, 420, 13);
  private dip = this.spring(0, 240, 11);
  private boot = this.spring(DEEP, 190, 17);
  private sway = this.spring(0, 70, 3.5);
  private open = this.spring(0, 330, 27);
  private words = this.spring(0, 330, 30);
  private hat = this.spring(0, 420, 20);
  /** The way of the boot from the hook to his head. */
  private toss: { t: number; x: number; y: number } | null = null;
  private word = "more";
  private asleep = false;
  private phase: "rest" | "cast" | "wait" | "pull" | "after" = "rest";
  private line = false;
  private bootOnLine = false;
  private haul: Haul | null = null;
  private castAt = -9;
  private rippleAt = -9;
  private notesAt = -9;
  private splashAt = -9;
  private partyAt = -9;
  /** The catch was on screen. */
  onSeen = () => {};

  constructor(end: boolean, online: boolean) {
    super();
    if (end) snapSpring(this.hat, 1);
    if (!online) this.sleep(true);
  }
  /** The button is as wide as the words that it shows now. */
  say(word: string) {
    this.word = word;
    this.layout();
    this.wake();
  }
  protected override layout() {
    const wide = this.part(this.word).offsetWidth / this.s;
    if (this.words.t === 0) snapSpring(this.words, wide);
    this.words.t = wide;
  }
  sleep(on: boolean) {
    this.asleep = on;
    if (this.phase === "rest") this.ink.feel(on ? "sleep" : "normal");
    this.wake();
  }
  /** The state changed without a load, for example after a new filter. */
  reset(end: boolean) {
    if (this.phase !== "rest" && this.phase !== "after") return;
    this.hat.t = end ? 1 : 0;
    this.wake();
  }

  begin() {
    const { ink } = this;
    this.drop();
    this.phase = "cast";
    this.haul = null;
    this.line = this.bootOnLine = false;
    this.toss = null;
    this.hat.t = 0;
    this.open.t = 1;
    this.boot.t = DEEP;
    this.rod.t = 1;
    this.bend.t = this.dip.t = 0;
    ink.shake = 0;
    ink.x.t = HOME - 1;
    if (this.quiet) return void (this.phase = "wait");
    this.swing.t = -128;
    ink.feel("determined");
    ink.look(0.8, -0.2);
    ink.tilt.t = -14;
    ink.kick(5);
    this.cue("throw", 0.24, () => {
      this.line = true;
      this.castAt = this.time;
      this.swing.t = -44;
      this.swing.d = 900;
      ink.tilt.t = 6;
      ink.kick(-4);
    });
    this.cue("plop", 0.6, () => {
      this.phase = "wait";
      this.rippleAt = this.time;
      this.dip.d = 90;
      ink.tilt.t = 0;
      ink.feel("alert");
      ink.look(0.9, 0.5);
      this.cue("nibble", 0.75, () => this.nibble(0));
    });
  }
  /** A small bite, but nothing is on the hook. After a while he almost falls asleep. */
  private nibble(count: number) {
    const { ink } = this;
    this.dip.d = 120;
    this.bend.d = 6;
    this.rippleAt = this.time;
    ink.feel(count === 0 ? "alert" : "shock");
    ink.y.d = count === 0 ? -60 : -190;
    this.cue("miss", 0.6, () => ink.feel("skeptic"));
    this.cue("bored", 1.5, () => ink.feel("drowsy"));
    this.cue("nibble", 3.2, () => this.nibble(count + 1));
  }
  finish(haul: Haul) {
    this.haul = haul;
    this.wake();
  }

  private pull() {
    const { ink } = this;
    const haul = this.haul!;
    this.drop();
    this.phase = "pull";
    this.rippleAt = this.time;
    this.dip.t = 9;
    this.bend.t = 1;
    ink.feel("strain");
    ink.look(0.7, 0.4);
    ink.x.t = HOME + 5;
    ink.tilt.t = -12;
    ink.shake = 1;
    this.cue("out", haul === "end" ? 0.5 : 0.34, () => {
      this.phase = "after";
      this.rippleAt = this.time;
      this.bend.t = this.dip.t = 0;
      ink.shake = 0;
      ink.tilt.t = 0;
      ink.x.t = HOME;
      if (haul === "more") this.catchNotes();
      else if (haul === "end") this.catchBoot();
      else this.snap();
    });
  }
  private catchNotes() {
    const { ink } = this;
    this.notesAt = this.time;
    this.line = false;
    this.swing.t = -100;
    this.rod.t = 0;
    this.splashAt = this.time;
    // A full backflip.
    ink.x.d = -420;
    ink.y.d = -560;
    ink.tilt.v = 360;
    ink.tilt.d = -300;
    ink.feel("joy");
    ink.look(0, 0);
    this.cue("again", 0.62, () => {
      ink.y.d = -260;
      ink.look(0.4, -0.8);
    });
    this.cue("close", 0.95, () => (this.open.t = 0));
    // The notes are gone, the hole is closed, and he stands still again.
    this.cue("seen", 1.45, () => this.onSeen());
    this.calm(1.5);
  }
  private catchBoot() {
    const { ink } = this;
    this.bootOnLine = true;
    this.swing.t = -66;
    this.sway.d = 150;
    tune(this.boot, 37, 150, 12);
    ink.feel("shock");
    ink.look(0.9, 0);
    this.cue("what", 0.45, () => ink.feel("skeptic"));
    this.cue("toss", 1.05, () => {
      // Nothing more comes out of the hole, so he keeps the boot as a hat.
      this.toss = { t: 0, x: HOLE.x + this.sway.v * 0.3, y: this.boot.v };
      this.line = this.bootOnLine = false;
      this.boot.t = DEEP;
      this.rod.t = 0;
      this.open.t = 0;
      ink.feel("alert");
      ink.look(0.3, -1);
      ink.kick(6);
    });
  }
  private crown() {
    const { ink } = this;
    this.toss = null;
    snapSpring(this.boot, DEEP);
    snapSpring(this.hat, 1);
    this.partyAt = this.time;
    ink.kick(11);
    ink.look(0, 0);
    ink.feel("strain");
    this.cue("seen", 0.75, () => this.onSeen());
    this.cue("proud", 0.2, () => {
      ink.feel("joy");
      ink.y.d = -300;
    });
    this.calm(1.8);
  }
  private snap() {
    const { ink } = this;
    this.line = false;
    this.swing.t = -85;
    this.swing.d = -1300;
    this.bend.d = -14;
    ink.x.d = -900;
    ink.feel("dazed");
    ink.look(0, 0);
    ink.tilt.d = -420;
    this.cue("letgo", 0.6, () => {
      this.onSeen();
      this.rod.t = 0;
      this.open.t = 0;
    });
    this.calm(1.7, "sad");
  }
  private calm(delay: number, mood: "normal" | "sad" = "normal") {
    this.cue("calm", delay, () => {
      this.phase = "rest";
      this.ink.feel(this.asleep ? "sleep" : mood);
    });
  }

  protected override busy() {
    return (this.phase === "wait" || this.phase === "cast" || this.toss !== null) && !this.quiet;
  }
  protected override step(dt: number) {
    const { ink } = this;
    if (this.toss) {
      this.toss.t += dt / 0.62;
      if (this.toss.t >= 1 || this.quiet) this.crown();
    }
    if (this.phase === "wait" && this.haul) {
      if (this.quiet) {
        this.rod.t = 0;
        this.open.t = 0;
        this.hat.t = this.haul === "end" ? 1 : 0;
        this.phase = "rest";
        ink.feel(this.haul === "failed" ? "sad" : "normal");
        this.onSeen();
      } else this.pull();
    }
    if (this.phase === "rest") {
      ink.lookAt(this.asleep ? null : this.pointer);
    }
  }
  protected override collide() {
    this.ink.wall(HOME - 1, -1, 0.35);
  }
  protected draw() {
    const { ink, s } = this;
    const open = clamp(this.open.v, 0, 1.15);
    const pad = mix(CLOSED, OPEN, open);
    this.root.style.width = `${((pad + this.words.v + AFTER) * s).toFixed(2)}px`;
    this.part("words").style.transform = `translateX(${(pad * s).toFixed(2)}px)`;
    this.part("hole").setAttribute("rx", n(HOLE.rx * open));
    this.part("hole").setAttribute("ry", n(HOLE.ry * open));
    ink.draw();
    const [hx, hy] = [ink.at.x + ink.r.v * 0.7, ink.at.y + 9];
    const angle = (this.swing.v * Math.PI) / 180;
    const long = 34 * clamp(this.rod.v, 0, 1.1);
    const straight = { x: hx + Math.cos(angle) * long, y: hy + Math.sin(angle) * long };
    const tip = { x: mix(straight.x, HOLE.x, this.bend.v * 0.16), y: mix(straight.y, HOLE.y, this.bend.v * 0.42) };
    const rod = this.part("rod");
    rod.style.display = this.rod.v > 0.03 ? "" : "none";
    rod.setAttribute("d", `M${n(hx - Math.cos(angle) * 6)} ${n(hy - Math.sin(angle) * 6)}Q${n(mix(hx, straight.x, 0.65))} ${n(mix(hy, straight.y, 0.65))} ${n(tip.x)} ${n(tip.y)}`);

    // The float flies in an arc and then rides on the water.
    const fly = clamp((this.time - this.castAt) / 0.36);
    const wave = this.phase === "wait" ? Math.sin(this.time * 3.6) * 1.9 : 0;
    const float = this.bootOnLine
      ? { x: HOLE.x + this.sway.v * 0.3, y: this.boot.v - 23 }
      : { x: mix(tip.x, HOLE.x, fly), y: mix(tip.y, HOLE.y - 2 + wave + this.dip.v, fly) - 4 * 16 * fly * (1 - fly) };
    const line = this.part("line");
    line.style.display = this.line ? "" : "none";
    const sag = this.phase === "pull" || this.bootOnLine ? 0 : 7;
    line.setAttribute("d", `M${n(tip.x)} ${n(tip.y)}Q${n((tip.x + float.x) / 2 + sag * 0.4)} ${n((tip.y + float.y) / 2 + sag)} ${n(float.x)} ${n(float.y)}`);
    line.style.strokeWidth = n(1.1 / s);
    place(this.part("float"), float.x, float.y, this.line && !this.bootOnLine ? 1 : 0, 0);
    const head = { x: ink.at.x - 3, y: ink.at.y - ink.r.v * 0.8 };
    if (this.toss) {
      const u = clamp(this.toss.t);
      place(this.part("boot"), mix(this.toss.x, head.x, u), mix(this.toss.y, head.y, u) - 4 * 34 * u * (1 - u), 1 - 0.16 * u, -372 * u);
    } else if (this.hat.v > 0.02) place(this.part("boot"), head.x, head.y, 0.84 * this.hat.v, -12 + ink.tilt.v);
    else place(this.part("boot"), HOLE.x + this.sway.v * 0.3, this.boot.v, this.boot.v > DEEP - 6 ? 0 : 1, -this.sway.v);

    const t = clamp((this.time - this.rippleAt) / 0.55);
    const ripple = this.part("ripple");
    ripple.style.opacity = this.quiet ? "0" : n(0.8 * (1 - t));
    ripple.setAttribute("rx", n(HOLE.rx * (0.35 + 1.05 * t)));
    ripple.setAttribute("ry", n(HOLE.ry * (0.35 + 1.05 * t)));

    [...this.part("notes").children].forEach((node, i) => {
      const u = (this.time - this.notesAt - i * 0.045) / 0.95;
      const on = u > 0 && u < 1 && !this.quiet;
      const up = 1 - (1 - clamp(u)) ** 2.2;
      const side = ((i * 2) % 5) - 2;
      const high = 84 + ((i * 7) % 4) * 11;
      place(node as SVGElement, HOLE.x + side * 21 * up, HOLE.y + 8 - high * up, on ? 0.62 + 0.38 * up : 0, side * 200 * up + 8 * Math.sin(u * 9 + i));
      (node as SVGElement).style.opacity = n(clamp((1 - u) * 3.4));
    });
    // Drops shoot out of the hole and fall back. Confetti does the same from the boot on his head.
    const burst = (name: string, from: { x: number; y: number }, start: number, push: number) => {
      [...this.part(name).children].forEach((node, i) => {
        const u = (this.time - start) / (0.62 + 0.05 * (i % 5));
        const on = u > 0 && u < 1 && !this.quiet;
        const spread = ((i + 0.5) / DROPS) * 2 - 1;
        const lift = push * (0.65 + 0.35 * ((i * 5) % 7) / 6) * (1 - 0.35 * Math.abs(spread));
        place(node as SVGElement, from.x + spread * (name === "confetti" ? 88 * Math.sqrt(u) : 62 * u), from.y - lift * 4 * u * (1 - u) + 14 * u * u, on ? 1 - 0.55 * u : 0, name === "confetti" ? i * 47 + 560 * u * Math.sign(spread) : 0);
        (node as SVGElement).style.opacity = n(clamp((1 - u) * 3));
      });
    };
    burst("splash", { x: HOLE.x, y: HOLE.y - 2 }, this.splashAt, 50);
    burst("confetti", { x: head.x, y: head.y - 14 }, this.partyAt, 42);
  }
}

export type LoadMoreButtonProps = Omit<ComponentProps<"button">, "children" | "disabled"> & {
  loading: boolean;
  onLoad: () => void;
  /**
   * The catch is over after a load. Add the new rows here, not before. New rows push the
   * button down, so earlier rows hide the catch.
   */
  onFinished?: () => void;
  online?: boolean;
  /** The last load failed. The next press tries again. */
  failed?: boolean;
  /** There is nothing more to load. */
  end?: boolean;
  labels?: { loadMore?: string; loadingMore?: string; offline?: string; failed?: string; end?: string };
  size?: Size;
  /** Disable the button in addition to the offline state. */
  disabled?: boolean;
};

export const LoadMoreButton = forwardRef<HTMLButtonElement, LoadMoreButtonProps>(function LoadMoreButton(
  {
    loading,
    onLoad,
    onFinished,
    online = true,
    failed = false,
    end = false,
    labels,
    size = "default",
    className = "",
    disabled = false,
    onClick,
    ...props
  },
  forwardedRef,
) {
  const [root, scene] = useScene<HTMLButtonElement, LoadMoreScene>(() => new LoadMoreScene(end, online));
  const clip = useId();
  const was = useRef(false);
  const seen = useFinish();
  const finished = useRef(onFinished);
  const setRef = useMemo(() => mergeRefs<HTMLButtonElement>(root, forwardedRef), [root, forwardedRef]);
  useEffect(() => {
    finished.current = onFinished;
  });
  useEffect(() => {
    scene.onSeen = seen.end;
  }, [scene, seen]);
  useEffect(() => {
    if (loading && !was.current) scene.begin();
    else if (!loading && was.current) {
      void seen.wait().then(() => finished.current?.());
      scene.finish(failed ? "failed" : end ? "end" : "more");
    }
    else if (!loading) scene.reset(end);
    was.current = loading;
  }, [scene, loading, failed, end]);
  useEffect(() => scene.sleep(!online), [scene, online]);
  const words = {
    more: labels?.loadMore ?? "Load more",
    loading: labels?.loadingMore ?? "Loading more…",
    offline: labels?.offline ?? "Offline",
    failed: labels?.failed ?? "Try again",
    end: labels?.end ?? "That’s everything",
  };
  const state = !online ? "offline" : loading ? "loading" : failed ? "failed" : end ? "end" : "more";
  const still = loading || end;
  const isDisabled = disabled || !online;
  useIsomorphicLayoutEffect(() => scene.say(state), [scene, state, words[state]]);
  const handleClick = () => {
    if (isDisabled || still) return;
    onLoad();
  };
  const handleClickEvent = composeHandlers<MouseEvent<HTMLButtonElement>>(onClick, handleClick);
  return (
    <>
      <button
        {...props}
        ref={setRef}
        type="button"
        className={`tm tm-button tm-more ${className}`}
        data-size={size}
        data-state={state}
        disabled={isDisabled}
        aria-busy={loading}
        aria-disabled={isDisabled || still || undefined}
        onClick={handleClickEvent}
      >
        <span className="tm-more-window"><span data-p="words" className="tm-more-words">
          {(Object.keys(words) as (keyof typeof words)[]).map((key) => (
            <span key={key} data-p={key} className={key === state ? "" : "tm-hidden"} aria-hidden={key !== state || undefined}>{words[key]}</span>
          ))}
        </span></span>
        <svg className="tm-stage" aria-hidden="true">
          <defs>
            {/* A thing in the hole is visible only above the front edge of the hole. */}
            <clipPath id={clip}><path d={`M-200 -200H400V${HOLE.y}H${HOLE.x + HOLE.rx}A${HOLE.rx} ${HOLE.ry} 0 0 1 ${HOLE.x - HOLE.rx} ${HOLE.y}H-200Z`} /></clipPath>
          </defs>
          <ellipse data-p="hole" className="tm-hole" cx={HOLE.x} cy={HOLE.y} />
          <ellipse data-p="ripple" className="tm-ripple" cx={HOLE.x} cy={HOLE.y} />
          <path data-p="rod" className="tm-rod" />
          <InkShape name="ink" />
          <g clipPath={`url(#${clip})`}>
            <g data-p="notes">{Array.from({ length: NOTES }, (_, i) => <g key={i}><rect className="tm-paper" x="-7.5" y="-9.5" width="15" height="19" rx="3" /><path className="tm-paper-line" d="M-3.6 -4H3.6M-3.6 0H3.6M-3.6 4H1" /></g>)}</g>
            <Boot />
            <path data-p="line" className="tm-thread" />
            <g data-p="splash">{Array.from({ length: DROPS }, (_, i) => <circle key={i} className="tm-drop" r={2.2 + (i % 3) * 0.7} />)}</g>
            <g data-p="float"><circle className="tm-float" r="4.6" /><path className="tm-float-top" d="M-4.6 0A4.6 4.6 0 0 1 4.6 0Z" /></g>
          </g>
          <g data-p="confetti">{Array.from({ length: DROPS }, (_, i) => <rect key={i} className="tm-confetti" data-tone={i % 4} x="-2.6" y="-1.6" width="5.2" height="3.2" rx="0.8" />)}</g>
        </svg>
      </button>
      <span className="tm-sr" role="status">{state === "more" ? "" : words[state]}</span>
    </>
  );
});
