"use client";
import { forwardRef, useEffect, useMemo, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Ink, InkShape, type Mood } from "./ink.tsx";
import { Scene, snapSpring, tune, useScene } from "./scene.ts";
import { Bandage, Cone, Crown, Glasses, HardHat, Nightcap, place } from "./things.tsx";
import { mergeRefs } from "./utils.ts";

export type NoticeTone = "info" | "success" | "warning" | "error" | "working" | "waiting";
const X = 26;
/** Where he stands, so that he and his clothes together are in the middle. A tall hat puts him lower. */
const UP: Record<NoticeTone, number> = { info: 26, success: 32, warning: 33, error: 28, working: 29, waiting: 32 };
const DOWN = 78;
const outfits = { info: "glasses", success: "crown", warning: "cone", error: "bandage", working: "helmet", waiting: "nightcap" } as const;
const faces: Record<NoticeTone, Mood> = { info: "normal", success: "joy", warning: "alert", error: "sad", working: "determined", waiting: "sleep" };

/** Ink dresses for the message. A new tone sends him down to change, and he comes back up in new clothes. */
class NoticeScene extends Scene {
  ink = new Ink(this, "ink", X, DOWN, 17);
  /** The hat arrives a moment after the head. */
  private hat = this.spring(-16, 330, 13);
  private worn: NoticeTone;
  private phase: "down" | "up" = "down";
  private upAt = 0;
  private beat = 0;

  constructor(private tone: NoticeTone) {
    super();
    this.worn = tone;
    this.ink.grounded = false;
  }
  override mount(root: HTMLElement) {
    const stop = super.mount(root);
    if (typeof IntersectionObserver === "undefined") {
      this.rise();
      return stop;
    }
    // The entrance waits until the notice is on the screen.
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      this.rise();
    });
    seen.observe(root);
    return () => {
      seen.disconnect();
      stop();
    };
  }

  wear(tone: NoticeTone) {
    if (tone === this.tone) return;
    this.tone = tone;
    if (this.phase === "down") return;
    const { ink } = this;
    this.drop();
    this.phase = "down";
    ink.shake = 0;
    ink.tilt.t = 0;
    ink.feel("alert");
    ink.look(0, 0.8);
    ink.kick(5);
    this.cue("duck", 0.06, () => tune(ink.y, DOWN, 620, 44));
    this.cue("dressed", 0.3, () => this.rise());
  }
  private rise() {
    const { ink } = this;
    this.phase = "up";
    this.worn = this.tone;
    this.upAt = this.time;
    this.beat = 0;
    snapSpring(this.hat, -20);
    this.hat.t = 0;
    tune(ink.y, UP[this.tone], 300, 15);
    ink.look(0, 0);
    ink.feel(this.tone === "waiting" ? "drowsy" : "alert");
    ink.kick(-3);
    this.cue("pose", 0.34, () => this.pose());
  }
  private pose() {
    const { ink } = this;
    ink.feel(faces[this.tone]);
    if (this.tone === "success") {
      ink.y.d = -210;
      this.hat.d = -190;
    } else if (this.tone === "warning") {
      // He checks both sides.
      ink.look(-0.9, 0);
      ink.tilt.t = -9;
      this.cue("other", 0.42, () => {
        ink.look(0.9, 0);
        ink.tilt.t = 9;
      });
      this.cue("front", 0.86, () => {
        ink.look(0, 0);
        ink.tilt.t = 0;
      });
    } else if (this.tone === "error") {
      ink.shake = 1.4;
      ink.tilt.t = -8;
      this.cue("still", 0.35, () => (ink.shake = 0));
    } else if (this.tone === "waiting") ink.tilt.t = 10;
    else if (this.tone === "info") {
      // He pushes his glasses up.
      this.hat.d = -120;
      ink.kick(2);
    }
  }

  protected override busy() {
    return this.phase === "up" && this.tone === "working" && !this.quiet;
  }
  protected override step(dt: number) {
    const { ink } = this;
    if (this.phase !== "up" || this.time - this.upAt < 0.4) return;
    if (this.tone === "working" && !this.quiet) {
      this.beat += dt;
      if (this.beat > 0.56) {
        this.beat = 0;
        ink.y.d = 170;
        ink.kick(4);
        this.hat.d = -150;
        ink.look(ink.lookX.t > 0 ? -0.5 : 0.5, 0.5);
      }
    }
    if (this.tone === "info" && this.pointer) ink.lookAt(this.pointer);
  }
  protected draw() {
    const { ink } = this;
    ink.draw();
    const r = ink.r.v;
    const turn = ink.tilt.v;
    const angle = ((turn - 90) * Math.PI) / 180;
    for (const [tone, name] of Object.entries(outfits)) {
      const node = this.part(name);
      if (tone !== this.worn) place(node, 0, 0, 0, 0);
      else if (tone === "info") place(node, ink.at.eyeX - (19 / 46) * r, ink.at.eyeY + this.hat.v * 0.4, 1, turn);
      else place(node, ink.at.x + Math.cos(angle) * (r - 2), ink.at.y + Math.sin(angle) * (r - 2) + this.hat.v, 1, turn);
    }
  }
}

export type NoticeProps = Omit<ComponentPropsWithoutRef<"div">, "title"> & {
  tone: NoticeTone;
  title?: ReactNode;
  action?: ReactNode;
};

/** Error and warning tones use role="alert"; other tones use role="status". Pass role to override. */
export const Notice = forwardRef<HTMLDivElement, NoticeProps>(function Notice(
  { tone, title, action, children, className = "", style, role, ...props },
  ref,
) {
  const [root, scene] = useScene<HTMLSpanElement, NoticeScene>(() => new NoticeScene(tone));
  const mergedRef = useMemo(() => mergeRefs<HTMLDivElement>(ref), [ref]);
  useEffect(() => scene.wear(tone), [scene, tone]);
  return (
    <div
      {...props}
      ref={mergedRef}
      className={`tm tm-notice ${className}`}
      style={style}
      role={role ?? (tone === "error" || tone === "warning" ? "alert" : "status")}
      data-tone={tone}
      data-titled={title ? "" : undefined}
    >
      <span ref={root} className="tm-slot tm-notice-slot" aria-hidden="true">
        <svg className="tm-stage">
          <InkShape name="ink" />
          <Glasses /><Crown /><Cone /><Bandage /><HardHat /><Nightcap />
        </svg>
      </span>
      <div className="tm-notice-words">{title && <p className="tm-notice-title">{title}</p>}{children}</div>
      {action && <div className="tm-notice-action">{action}</div>}
    </div>
  );
});
