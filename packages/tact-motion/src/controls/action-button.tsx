"use client";
import { forwardRef, useEffect, useMemo, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { Ink, InkShape, Sweat, drawSweat } from "./ink.tsx";
import { Scene, clamp, mix, snapSpring, useFinish, useScene, type Size } from "./scene.ts";
import { Sparkles, Stamp, drawSparkles, drawStamp, place } from "./things.tsx";
import { composeHandlers, mergeRefs } from "./utils.ts";

const HOME = 26;
const FLOOR = 47;
const RISE = 15;
type Hop = { t: number; time: number; x: number; y: number; to: number; high: number; hang: number; land: () => void };
type Face = "idle" | "working" | "done" | "failed";

/** Ink rides a rubber stamp. He pounds it while the work runs and prints the result when it ends. */
class ActionScene extends Scene {
  ink = new Ink(this, "ink", HOME, 26, 21);
  /** 0 is no stamp. 1 is Ink on top of the stamp. */
  private ride = this.spring(0, 420, 25);
  /** 0 is the small plate. 1 is a plate as wide as the printed word. */
  private wide = this.spring(0, 300, 24);
  private flood = this.spring(0, 95, 19);
  private dip = this.spring(0, 700, 18);
  private rattle = this.spring(0, 900, 15);
  private print = this.spring(0, 420, 17);
  private foot = FLOOR;
  private hop: Hop | null = null;
  private phase: "home" | "work" | "end" = "home";
  private result: boolean | null = null;
  private face: Face = "idle";
  private from = HOME;
  private started = 0;
  private thudAt = -9;
  private sparkAt = -9;
  private breakAt = -9;
  private breakX = HOME;
  onHome = () => {};
  /** The printed word and the jump home were on screen. */
  onSeen = () => {};
  /** The work after the finish still runs, so the printed word stays. */
  held = false;

  private jump(to: number, high: number, time: number, land: () => void, hang = 1) {
    if (this.quiet) {
      this.hop = null;
      this.foot = FLOOR;
      snapSpring(this.ink.x, to);
      return land();
    }
    this.hop = { t: 0, time, x: this.ink.x.v, y: this.foot, to, high, hang, land };
    this.wake();
  }

  begin() {
    const { ink } = this;
    this.drop();
    this.phase = "work";
    this.result = null;
    this.face = "working";
    this.started = this.time;
    this.from = HOME;
    this.flood.t = 0;
    this.wide.t = 0;
    this.ride.t = 1;
    ink.r.t = 16;
    ink.shake = 0;
    ink.tilt.t = 0;
    ink.look(0.2, -0.4);
    ink.feel("alert");
    ink.kick(6);
    this.jump(HOME, 20, 0.44, () => {
      this.thud(1);
      ink.feel("determined");
      ink.look(0.5, 0.35);
      this.cue("pound", 0.07, () => this.pound());
    });
  }
  finish(ok: boolean) {
    this.result = ok;
    this.wake();
  }

  private thud(force: number) {
    this.thudAt = this.time;
    this.ink.kick(6.5 * force);
    this.rattle.d += 95 * force;
    this.dip.d += 26 * force;
  }
  /** One more stroke, or the last one when the result is in. */
  private pound() {
    if (this.quiet) return;
    if (this.result !== null) return this.result ? this.slam() : this.snap();
    const tired = this.time - this.started > 4;
    if (tired) this.ink.feel("strain");
    this.jump(HOME, tired ? 11 : 17, tired ? 0.52 : 0.42, () => {
      this.thud(tired ? 0.8 : 1);
      this.cue("pound", tired ? 0.16 : 0.06, () => this.pound());
    });
  }
  private slam() {
    const { ink } = this;
    this.phase = "end";
    this.wide.t = 1;
    ink.feel("determined");
    ink.look(0, 0.7);
    ink.kick(7);
    this.jump(this.w / 2, 40, 0.5, () => {
      this.thud(1.7);
      this.dip.d += 60;
      this.show("done");
      this.from = this.w / 2;
      ink.feel("strain");
      this.cue("lift", 0.2, () => {
        ink.feel("joy");
        ink.look(0, 0);
        ink.r.t = 21;
        this.ride.t = 0;
        this.wide.t = 0;
        this.jump(HOME, 24, 0.46, () => {
          ink.kick(7);
          this.sparkAt = this.time;
          this.cue("seen", 0.5, () => this.onSeen());
        });
        this.rest(2.5);
      });
    }, 1.45);
  }
  private snap() {
    const { ink } = this;
    this.phase = "end";
    this.breakAt = this.time;
    this.breakX = ink.x.v;
    // The stamp is gone, so he starts to fall from the height of his own feet.
    this.foot -= this.ride.v * RISE;
    snapSpring(this.ride, 0);
    this.show("failed");
    ink.r.t = 21;
    ink.feel("shock");
    ink.look(0, 0.6);
    this.rattle.d += 160;
    this.jump(HOME, 7, 0.34, () => {
      ink.kick(12);
      ink.tilt.d = 420;
      ink.feel("dazed");
      ink.look(0, 0);
      this.cue("sad", 1.3, () => {
        ink.feel("sad");
        ink.look(0.4, 0.4);
      });
    });
  }
  private show(face: Face) {
    this.face = face;
    this.from = HOME;
    this.root.dataset["face"] = face;
    this.flood.t = 1;
    this.print.v = 1;
    this.print.d = 0;
    this.print.t = 0;
  }
  private rest(delay: number) {
    this.cue("rest", delay, () => {
      if (this.held) return this.rest(0.3);
      this.phase = "home";
      this.face = "idle";
      this.from = HOME;
      this.flood.t = 0;
      this.ink.feel("normal");
      this.ink.kick(-4);
      this.onHome();
    });
  }

  protected override busy() {
    return this.hop !== null || (this.phase === "work" && !this.quiet);
  }
  protected override step(dt: number) {
    const { ink, hop } = this;
    if (this.quiet && this.phase === "work" && this.result !== null) {
      this.phase = "end";
      this.drop();
      this.ride.t = 0;
      ink.r.t = 21;
      this.show(this.result ? "done" : "failed");
      ink.feel(this.result ? "joy" : "sad");
      if (this.result) {
        this.cue("seen", 0.6, () => this.onSeen());
        this.rest(2.5);
      }
    }
    if (hop) {
      hop.t += dt;
      const u = clamp(hop.t / hop.time) ** hop.hang;
      const x = mix(hop.x, hop.to, u);
      const y = mix(hop.y, FLOOR, u) - 4 * hop.high * u * (1 - u);
      ink.x.d = (x - ink.x.v) / dt;
      ink.y.d = (y - this.foot) / dt;
      ink.x.v = ink.x.t = x;
      this.foot = y;
      if (hop.t >= hop.time) {
        this.hop = null;
        ink.x.d = ink.y.d = 0;
        hop.land();
      }
    }
    if (this.phase === "home") ink.lookAt(this.pointer);
  }
  protected override collide() {
    // His feet stand on the stamp, or on the floor.
    const { ink } = this;
    ink.y.v = ink.y.t = this.foot - this.ride.v * RISE - ink.r.v;
    if (!this.hop) ink.x.v = ink.x.t;
  }
  protected draw() {
    const { ink, s, w } = this;
    if (this.quiet) ink.y.v = this.foot - this.ride.v * RISE - ink.r.v;
    this.root.style.transform = Math.abs(this.dip.v) > 0.02 ? `translateY(${(this.dip.v * s).toFixed(2)}px)` : "";
    const fill = this.part("fill");
    fill.style.clipPath = `circle(${(Math.max(0, this.flood.v) * w * 1.08 * s).toFixed(1)}px at ${this.from * s}px ${40 * s}px)`;
    for (const face of ["idle", "working", "done", "failed"] as const) {
      const node = this.part(face);
      const on = face === this.face;
      node.style.opacity = on ? "1" : "0";
      const printed = on && (face === "done" || face === "failed");
      node.style.transform = printed
        ? `rotate(${(-7 * this.print.v).toFixed(2)}deg) scale(${(1 + 0.32 * this.print.v).toFixed(3)})`
        : `translateY(${(this.rattle.v * s).toFixed(2)}px) rotate(${(this.rattle.v * 0.35).toFixed(2)}deg)`;
    }
    const stamp = this.part("stamp");
    const base = this.foot;
    place(stamp, ink.x.v, base, clamp(this.ride.v, 0, 1.2), 0);
    drawStamp(stamp, mix(13, this.part("done").offsetWidth / s / 2 + 7, clamp(this.wide.v)));
    const cracked = (this.time - this.breakAt) / 0.6;
    (["left", "right"] as const).forEach((name, i) => {
      const side = i === 0 ? -1 : 1;
      const node = this.part(name);
      const on = cracked < 1 && !this.quiet;
      place(node, this.breakX + side * (7 + 26 * cracked), FLOOR - 4 - 74 * cracked * (0.75 - cracked), on ? 1 : 0, side * 210 * cracked);
      node.style.opacity = clamp(3 - 3 * cracked).toFixed(2);
    });
    const ring = this.part("ring");
    const t = clamp((this.time - this.thudAt) / 0.3);
    ring.style.opacity = this.quiet ? "0" : (0.75 * (1 - t)).toFixed(2);
    ring.setAttribute("cx", ink.x.v.toFixed(2));
    ring.setAttribute("rx", (13 + 17 * Math.sqrt(t)).toFixed(2));
    const effort = this.phase === "work" && !this.quiet ? clamp((this.time - this.started - 3) / 1.5) : 0;
    drawSweat(this.part("sweat"), ink.at.x, ink.at.y, effort, this.time, 1, s);
    drawSparkles(this.part("sparks"), HOME, 26, this.quiet ? 1 : clamp((this.time - this.sparkAt) / 0.5));
    ink.draw();
  }
}

export interface ActionButtonLabels {
  working?: string;
  done?: string;
  failedPrefix?: string;
}

export type ActionButtonProps = Omit<ComponentProps<"button">, "children"> & {
  children: ReactNode;
  /**
   * Return a promise. A rejection shows the failure.
   * When the action closes the view of the button, wait for `finish()` first. It shows the
   * success and resolves when the person has seen it.
   */
  onAction: (finish: () => Promise<void>) => void | Promise<void>;
  workingLabel?: string;
  doneLabel?: string;
  failedLabel?: string;
  labels?: ActionButtonLabels;
  size?: Size;
};

export const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(function ActionButton(
  {
    children,
    onAction,
    workingLabel,
    doneLabel,
    failedLabel,
    labels,
    size = "default",
    className = "",
    onClick,
    ...props
  },
  forwardedRef,
) {
  const [state, setState] = useState<Face>("idle");
  const [root, scene] = useScene<HTMLButtonElement, ActionScene>(() => new ActionScene());
  const seen = useFinish();
  const busy = useRef(false);
  const setRef = useMemo(() => mergeRefs<HTMLButtonElement>(root, forwardedRef), [root, forwardedRef]);
  const working = workingLabel ?? labels?.working ?? "Working…";
  const done = doneLabel ?? labels?.done ?? "Done";
  const failed = failedLabel ?? "Try again";
  const failedPrefix = labels?.failedPrefix ?? "Failed. ";
  useEffect(() => {
    scene.onHome = () => setState((now) => (now === "done" ? "idle" : now));
    scene.onSeen = seen.end;
  }, [scene, seen]);
  const handleAction = async () => {
    if (busy.current) return;
    busy.current = true;
    setState("working");
    scene.begin();
    let shown: Promise<void> | undefined;
    const finish = () => {
      if (!shown) {
        shown = seen.wait();
        scene.finish(true);
        setState("done");
      }
      return shown;
    };
    scene.held = true;
    try {
      await onAction(finish);
      await finish();
    } catch {
      // The success is already on the button, so a later error does not change it.
      if (!shown) {
        scene.finish(false);
        setState("failed");
      }
    }
    scene.held = false;
    busy.current = false;
  };
  const handleClick = composeHandlers<MouseEvent<HTMLButtonElement>>(onClick, handleAction);
  const words = { idle: children, working, done, failed };
  return (
    <>
      <button type="button" {...props} ref={setRef} className={`tm tm-button tm-action ${className}`} data-size={size} data-state={state} aria-busy={state === "working"} aria-disabled={state === "working" || undefined} onClick={handleClick}>
        <span className="tm-sr">{words[state]}</span>
        <span data-p="fill" className="tm-fill tm-action-fill" aria-hidden="true" />
        <span className="tm-labels" aria-hidden="true">
          <span data-p="idle">{children}</span>
          <span data-p="working">{working}</span>
          <span data-p="done" className="tm-on-success">{done}</span>
          <span data-p="failed" className="tm-on-danger">{failed}</span>
        </span>
        <svg className="tm-stage" aria-hidden="true">
          <ellipse data-p="ring" className="tm-ring" cy={FLOOR} ry="3" />
          <g data-p="left"><path className="tm-stamp" d="M-8 -3H4L1 0L5 3H-8Z" /></g>
          <g data-p="right"><path className="tm-stamp" d="M8 -3H-1L-4 0L0 3H8Z" /></g>
          <Sparkles />
          <Stamp />
          <InkShape name="ink" />
          <Sweat />
        </svg>
      </button>
      <span className="tm-sr" role="status">{state === "idle" ? "" : state === "failed" ? `${failedPrefix}${failed}` : words[state]}</span>
    </>
  );
});
