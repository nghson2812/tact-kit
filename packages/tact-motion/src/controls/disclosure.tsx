import { useEffect, useId, useState, type ReactNode } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, snapSpring, tune, useScene, type Size } from "./scene.ts";

const X = 26;
const R = 19;
/** The floor below him when the content is closed. */
const FLOOR = 46;
const GRAVITY = 2700;

/**
 * Ink stands on the lower edge of the content. He never expects it to move.
 * It drops away when the content opens, and it throws him up when the content closes.
 */
class FloorScene extends Scene {
  ink = new Ink(this, "ink", X, FLOOR - R, R);
  /** The visible part of the content in screen pixels. */
  private down = this.spring(0, 170, 20);
  private bump = this.spring(0, 620, 17);
  private full = 0;
  private below = 0;
  private settled = true;
  private standing = true;
  /** He hangs in the air until he sees that the floor is gone. */
  private hangs = false;
  private pull = GRAVITY;
  private blind!: HTMLElement;
  private content!: HTMLElement;

  constructor(private open: boolean) {
    super();
    tune(this.ink.y, FLOOR - R, 0, 0);
  }
  override mount(root: HTMLElement) {
    this.blind = root.closest(".tm-fold")!.querySelector(".tm-fold-blind")!;
    this.content = this.blind.firstElementChild as HTMLElement;
    const stop = super.mount(root);
    const watch = new ResizeObserver(() => {
      this.layout();
      this.wake();
    });
    watch.observe(this.content);
    return () => {
      watch.disconnect();
      stop();
    };
  }
  protected override layout() {
    if (!this.blind) return;
    this.full = this.content.offsetHeight;
    this.below = (this.blind.getBoundingClientRect().top - this.root.getBoundingClientRect().top) / this.s;
    if (!this.open) return;
    if (this.settled) snapSpring(this.down, this.full);
    else this.down.t = this.full;
    if (this.settled && this.standing) this.stand();
  }
  private get floor() {
    const down = Math.max(0, this.down.v);
    return FLOOR + (this.below - 3 - FLOOR) * clamp(down / 40) + down / this.s;
  }
  private stand() {
    this.ink.y.v = this.ink.y.t = this.floor - R;
    this.ink.y.d = 0;
  }

  set(open: boolean) {
    if (open === this.open) return;
    this.open = open;
    this.settled = false;
    this.layout();
    this.drop();
    const { ink } = this;
    ink.tilt.t = 0;
    if (this.quiet) {
      snapSpring(this.down, open ? this.full : 0);
      return this.wake();
    }
    if (open) {
      tune(this.down, this.full, 170, 20);
      this.down.d = Math.max(this.down.d, 0) + 120;
      // A long way down takes no longer than a short one.
      this.pull = Math.max(GRAVITY, (2 * this.full) / this.s / 0.36 ** 2);
      if (this.standing) {
        this.hangs = true;
        this.standing = false;
        ink.y.d = 0;
        ink.feel("normal");
        ink.look(-0.9, -0.2);
        this.cue("notice", 0.2, () => {
          ink.feel("alert");
          ink.look(0, 1);
        });
        this.cue("oh no", 0.36, () => {
          ink.feel("shock");
          ink.look(0, 0);
          ink.kick(-5);
        });
        this.cue("fall", 0.47, () => (this.hangs = false));
      }
    } else {
      this.hangs = false;
      this.pull = GRAVITY;
      tune(this.down, -14, 300, 24);
      if (this.standing) {
        // The floor comes up so fast that it presses him flat.
        ink.look(0.9, -0.2);
        ink.feel("normal");
        this.cue("whoa", 0.07, () => {
          ink.feel("strain");
          ink.kick(9);
        });
      }
    }
    this.wake();
  }

  protected override busy() {
    return !this.quiet && (!this.standing || !this.settled);
  }
  protected override step(dt: number) {
    const { ink } = this;
    if (this.quiet) {
      this.settled = this.standing = true;
      this.hangs = false;
      this.down.t = this.open ? this.full : 0;
      ink.feel("normal");
      return;
    }
    if (!this.standing && !this.hangs) ink.y.d += this.pull * dt;
    if (this.standing && this.settled && ink.mood === "normal") ink.lookAt(this.pointer);
  }
  protected override collide() {
    const { ink, down } = this;
    let lift = down.d / this.s;
    if (!this.open && down.v <= 0 && !this.settled) {
      // The floor stops at the top, but he does not.
      const speed = Math.min(1600, Math.abs(down.d));
      this.settled = true;
      snapSpring(down, 0);
      this.bump.d = -30 - speed * 0.05;
      if (this.standing || ink.y.d < 0) {
        this.standing = false;
        ink.y.d = -200 - speed * 0.28;
        ink.feel("shock");
        ink.look(0, 0.8);
        ink.tilt.d = 300;
      }
      lift = 0;
    } else if (this.open && !this.settled && Math.abs(down.v - this.full) < 0.4 && Math.abs(down.d) < 4) {
      this.settled = true;
      snapSpring(down, this.full);
      lift = 0;
    }
    const rest = this.floor - R;
    if (this.standing) {
      ink.y.v = rest;
      ink.y.d = lift;
    } else if (ink.y.v >= rest) {
      const hit = ink.y.d - lift;
      ink.y.v = rest;
      if (hit > 130) {
        ink.y.d = lift - hit * 0.24;
        ink.kick(Math.min(15, 4 + hit * 0.009));
        if (ink.mood !== "dazed") this.hurt();
      } else {
        this.standing = true;
        ink.y.d = lift;
      }
    }
    ink.y.t = ink.y.v;
  }
  private hurt() {
    const { ink } = this;
    ink.feel("dazed");
    ink.look(0, 0);
    ink.tilt.d = 240;
    this.cue("what", 0.75, () => {
      // What happened? He checks the place that he came from.
      ink.feel("skeptic");
      ink.look(0, this.open ? -1 : 1);
    });
    this.cue("calm", 1.5, () => {
      ink.feel("normal");
      ink.look(0, 0);
    });
  }
  protected draw() {
    const { ink } = this;
    if (this.quiet) {
      this.down.v = this.open ? this.full : 0;
      this.stand();
    }
    const flat = this.open && this.settled;
    const shown = Math.max(0, this.down.v);
    this.blind.style.height = flat ? "auto" : `${shown.toFixed(2)}px`;
    this.blind.style.visibility = shown < 0.5 && !this.open ? "hidden" : "";
    this.root.parentElement!.style.transform = Math.abs(this.bump.v) > 0.03 ? `translateY(${this.bump.v.toFixed(2)}px)` : "";
    // The shadow stays on the floor while he is in the air.
    ink.shadowY = this.floor;
    ink.draw();
  }
}

export type DisclosureProps = {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  headingLevel?: "h2" | "h3" | "h4";
  size?: Size;
  className?: string;
};

export function Disclosure({ summary, children, defaultOpen = false, open, onOpenChange, headingLevel: Heading, size = "default", className = "" }: DisclosureProps) {
  const [own, setOwn] = useState(defaultOpen);
  const shown = open ?? own;
  const id = useId();
  const [root, scene] = useScene<HTMLSpanElement, FloorScene>(() => new FloorScene(shown));
  useEffect(() => scene.set(shown), [scene, shown]);
  const row = (
    <button
      type="button" className="tm-fold-row" aria-expanded={shown} aria-controls={id}
      onClick={() => {
        if (open === undefined) setOwn(!shown);
        onOpenChange?.(!shown);
      }}
    >
      <svg className="tm-fold-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2L8 6L4 10" /></svg>
      <span className="tm-fold-summary">{summary}</span>
      <span ref={root} className="tm-slot" aria-hidden="true">
        <svg className="tm-stage"><InkShape name="ink" /></svg>
      </span>
    </button>
  );
  return (
    <div className={`tm tm-fold ${className}`} data-size={size} data-state={shown ? "open" : "closed"}>
      {Heading ? <Heading className="tm-fold-heading">{row}</Heading> : row}
      <div id={id} className="tm-fold-blind" inert={!shown}>
        <div className="tm-fold-content">{children}</div>
        <span className="tm-fold-hem" aria-hidden="true" />
      </div>
    </div>
  );
}
