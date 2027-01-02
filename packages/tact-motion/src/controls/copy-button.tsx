"use client";
import { forwardRef, useEffect, useMemo, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { Ink, InkShape, neckPath } from "./ink.tsx";
import { Scene, clamp, smoothstep, snapSpring, tune, useScene, type Size } from "./scene.ts";
import { composeHandlers, mergeRefs } from "./utils.ts";

const HOME = 26;

/** Ink copies himself. The harder the copy, the longer he has to pull. */
class CopyScene extends Scene {
  ink = new Ink(this, "ink", HOME, 26, 21);
  twin = new Ink(this, "twin", HOME, 26, 21);
  phase: "home" | "pull" | "apart" | "back" = "home";
  private joined = true;
  private pullStart = 0;
  private result: "ok" | "failed" | null = null;
  private burst = -9;
  private burstX = 0;
  onHome = () => {};

  private get end() {
    return this.w - HOME;
  }
  protected override layout() {
    this.ink.walls = this.twin.walls = [3, this.w - 3];
    if (this.phase === "apart") this.twin.x.t = this.end;
  }

  begin() {
    const { ink, twin } = this;
    this.drop();
    this.result = null;
    if (this.phase === "apart" || (this.phase === "back" && !this.joined)) {
      // The twin exists already. Both hop, or the twin turns round with the speed he has.
      this.phase = "apart";
      tune(twin.x, this.end, 240, 20);
      for (const one of [ink, twin]) {
        one.feel("alert");
        one.y.d = -330;
        one.kick(-3);
      }
      return this.meet();
    }
    this.phase = "pull";
    this.pullStart = this.time;
    ink.feel("strain");
    ink.look(-0.5);
    ink.kick(5);
    ink.tilt.t = -14;
    tune(ink.x, HOME - 1, 260, 22);
    twin.feel("strain");
    twin.look(0.6);
    twin.tilt.t = 12;
    tune(twin.x, HOME + 47, 210, 24);
    this.wake();
  }
  finish(ok: boolean) {
    this.result = ok ? "ok" : "failed";
    this.wake();
  }

  private split() {
    const { ink, twin } = this;
    this.phase = "apart";
    this.joined = false;
    this.burst = this.time;
    this.burstX = (ink.x.v + twin.x.v) / 2;
    tune(twin.x, this.end, 190, 17);
    twin.x.d += 560;
    ink.x.d -= 520;
    ink.shake = twin.shake = 0;
    ink.tilt.t = twin.tilt.t = 0;
    ink.feel("shock");
    twin.feel("shock");
    this.meet();
  }
  /** They notice each other, then enjoy it, then one goes home. */
  private meet() {
    const { ink, twin } = this;
    this.cue("notice", 0.42, () => {
      ink.look(1);
      twin.look(-1);
      ink.feel("normal");
      twin.feel("normal");
    });
    this.cue("joy", 0.78, () => {
      ink.feel("joy");
      ink.y.d = -230;
    });
    this.cue("joy2", 0.92, () => {
      twin.feel("joy");
      twin.y.d = -230;
    });
    this.cue("home", 2.3, () => this.goHome());
  }
  private goHome(failed = false) {
    const { ink, twin } = this;
    this.phase = "back";
    ink.shake = twin.shake = 0;
    twin.feel(failed ? "dazed" : "determined");
    twin.look(-1);
    ink.feel(failed ? "dazed" : "alert");
    ink.look(failed ? 0 : 1);
    ink.tilt.t = twin.tilt.t = 0;
    twin.squash.t = failed ? 0 : 0.18;
    const run = () => {
      twin.squash.t = 0;
      tune(twin.x, HOME, failed ? 300 : 120, failed ? 15 : 15);
    };
    if (failed || this.quiet) run();
    else this.cue("run", 0.13, run);
  }

  /** A slow copy keeps him pulling until the result arrives. */
  protected override busy() {
    return this.phase === "pull";
  }
  protected override step() {
    const { ink, twin } = this;
    const gap = twin.x.v - ink.x.v;
    if (this.phase === "pull") {
      const pulled = this.time - this.pullStart;
      ink.shake = twin.shake = 0.9 * smoothstep(0.12, 0.3, pulled);
      if (this.result && pulled > 0.4) {
        if (this.result === "ok") this.split();
        else {
          this.goHome(true);
          this.cue("calm", 1.5, () => ink.feel("normal"));
        }
      }
    } else if (this.phase === "back") {
      if (gap < 34) this.joined = true;
      if (gap < 3) {
        const speed = Math.abs(twin.x.d);
        this.phase = "home";
        ink.x.d -= speed * 0.6;
        ink.kick(-speed * 0.006);
        snapSpring(twin.x, HOME);
        this.onHome();
        if (ink.mood !== "dazed") {
          ink.feel("joy");
          ink.look(0);
          this.cue("calm", 0.6, () => ink.feel("normal"));
        }
      }
    } else if (this.phase === "home" && ink.mood === "normal") ink.lookAt(this.pointer);
  }
  protected override collide() {
    this.ink.wall(HOME - 2, -1);
    if (this.phase === "apart" && this.twin.wall(this.end + 1, 1) > 160) this.twin.feel("strain");
  }
  protected draw() {
    const { ink, twin, w, s } = this;
    const p = clamp((twin.x.v - HOME) / Math.max(1, this.end - HOME));
    const edge = p > 0.985 ? w : twin.x.v + 26;
    this.part("fill").style.clipPath = `inset(0 ${((w - edge) * s).toFixed(1)}px 0 0 round ${26 * s}px)`;
    this.part("fill").style.opacity = smoothstep(0.01, 0.14, p).toFixed(3);
    const done = this.part("done");
    const label = this.part("label");
    const pad = this.part("labels").offsetLeft;
    const from = pad + done.offsetLeft;
    done.style.clipPath = `inset(-4px ${(from + done.offsetWidth - edge * s).toFixed(1)}px -4px 0)`;
    label.style.clipPath = `inset(-4px 0 -4px ${((p < 0.02 ? 0 : edge * s) - pad - label.offsetLeft).toFixed(1)}px)`;
    twin.alpha = this.phase === "home" ? 0 : 1;
    const neck = this.part("neck");
    const connected = this.joined && this.phase !== "home";
    neck.style.display = connected ? "" : "none";
    if (connected) neck.setAttribute("d", neckPath(ink, twin, 2.4 / s));
    const t = clamp((this.time - this.burst) / 0.32);
    [...this.part("burst").children].forEach((node, i) => {
      const angle = [-1.9, -1.2, 1.2, 1.9][i]!;
      const reach = 4 + 19 * Math.sqrt(t);
      node.setAttribute("cx", (this.burstX + Math.cos(angle) * reach).toFixed(2));
      node.setAttribute("cy", (26 + Math.sin(angle) * reach).toFixed(2));
      node.setAttribute("r", (this.quiet ? 0 : 2.6 * (1 - t)).toFixed(2));
    });
    ink.draw();
    twin.draw();
  }
}

async function defaultCopy(text: string): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    throw new Error("Clipboard is not available.");
  }
  await navigator.clipboard.writeText(text);
}

export interface CopyButtonLabels {
  copied?: string;
}

export type CopyButtonProps = Omit<ComponentProps<"button">, "onCopy" | "value"> & {
  value: string;
  children: ReactNode;
  copiedLabel?: string;
  failedLabel?: string;
  labels?: CopyButtonLabels;
  size?: Size;
  /** Replace the clipboard write, for example in a demo. A rejection shows the failure. */
  copy?: (value: string) => Promise<void>;
};

export const CopyButton = forwardRef<HTMLButtonElement, CopyButtonProps>(function CopyButton(
  {
    value,
    children,
    copiedLabel,
    failedLabel,
    labels,
    copy = defaultCopy,
    size = "default",
    className = "",
    onClick,
    ...props
  },
  forwardedRef,
) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [root, scene] = useScene<HTMLButtonElement, CopyScene>(() => new CopyScene());
  const run = useRef(0);
  const timer = useRef(0);
  const setRef = useMemo(() => mergeRefs<HTMLButtonElement>(root, forwardedRef), [root, forwardedRef]);
  const copied = copiedLabel ?? labels?.copied ?? "Copied";
  const failed = failedLabel ?? "Not copied";
  useEffect(() => {
    scene.onHome = () => setState((now) => (now === "copied" ? "idle" : now));
    return () => {
      clearTimeout(timer.current);
      timer.current = 0;
    };
  }, [scene]);
  const handleCopy = async () => {
    const id = ++run.current;
    clearTimeout(timer.current);
    scene.begin();
    let ok = true;
    try {
      await copy(value);
    } catch {
      ok = false;
    }
    if (id !== run.current) return;
    scene.finish(ok);
    setState(ok ? "copied" : "failed");
    if (!ok && typeof window !== "undefined") timer.current = window.setTimeout(() => setState("idle"), 2600);
  };
  const handleClick = composeHandlers<MouseEvent<HTMLButtonElement>>(onClick, handleCopy);
  return (
    <>
      <button {...props} ref={setRef} type="button" className={`tm tm-button tm-copy ${className}`} data-size={size} data-state={state} onClick={handleClick}>
        <span data-p="fill" className="tm-fill" aria-hidden="true" />
        <span data-p="labels" className="tm-labels">
          <span data-p="label" className={state === "failed" ? "tm-hidden" : ""} aria-hidden={state === "failed" || undefined}>{children}</span>
          <span data-p="done" className="tm-on-fill" aria-hidden="true">{copied}</span>
          <span className={state === "failed" ? "tm-failed" : "tm-hidden"} aria-hidden="true">{failed}</span>
        </span>
        <svg className="tm-stage" aria-hidden="true">
          <path data-p="neck" className="tm-ink" />
          <g data-p="burst"><circle className="tm-ink" /><circle className="tm-ink" /><circle className="tm-ink" /><circle className="tm-ink" /></g>
          <InkShape name="ink" />
          <InkShape name="twin" />
        </svg>
      </button>
      <span className="tm-sr" role="status">{state === "copied" ? copied : state === "failed" ? failed : ""}</span>
    </>
  );
});
