"use client";
import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { Ink, InkShape, Sweat, drawSweat } from "./ink.tsx";
import { Scene, clamp, mix, smoothstep, tune, useScene, type Size, type Spring } from "./scene.ts";
import { composeHandlers, mergeRefs, segmentGraphemes, useIsomorphicLayoutEffect } from "./utils.ts";

const HOME = 26;
const REACH = 22;

/** Hold: Ink shoves the words out of the button. Let go: they shove him back. */
class DeleteScene extends Scene {
  ink = new Ink(this, "ink", HOME, 26, 21);
  phase: "ready" | "push" | "gone" = "ready";
  holdFor = 1.35;
  onGone = () => {};
  private held = 0;
  private flung = false;
  /** Zero: the words jam against the far wall. One: the wall gives way. */
  private gate = this.spring(0, 170, 24);
  private red = this.spring(0, 120, 22);
  private undo = this.spring(0, 170, 21);
  private letters: { node: HTMLElement; rest: number; x: Spring }[] = [];
  private start = 0;
  private length = 1;

  private get end() {
    return this.w - HOME;
  }
  protected override layout() {
    this.ink.walls = [3, this.w - 3];
    const nodes = [...this.part("word").children] as HTMLElement[];
    const from = this.part("word").offsetLeft / this.s;
    nodes.forEach((node, i) => {
      const rest = from + node.offsetLeft / this.s;
      const known = this.letters[i];
      if (known?.node === node) {
        if (this.phase !== "gone") known.x.t = rest;
        known.rest = rest;
      } else this.letters[i] = { node, rest, x: this.spring(rest, 300, 20) };
    });
    this.start = this.letters[0]?.rest ?? 60;
    this.length = this.part("word").offsetWidth / this.s;
    if (this.phase === "gone") this.ink.x.t = this.end;
  }

  press() {
    if (this.phase !== "ready") return;
    this.phase = "push";
    this.drop();
    // A new press resumes from the place Ink has reached.
    this.held = 0;
    this.flung = false;
    this.ink.look(1);
    this.ink.feel("determined");
    this.ink.kick(3.4);
    this.ink.tilt.t = 13;
    this.ink.leanX = 0;
    tune(this.red, 1, 260, 30);
    this.wake();
  }
  letGo() {
    if (this.phase !== "push") return;
    this.phase = "ready";
    const effort = clamp(this.held / this.holdFor);
    const { ink } = this;
    this.gate.t = 0;
    this.red.t = 0;
    ink.shake = 0;
    ink.tilt.t = -18 * effort;
    ink.squash.t = 0;
    tune(ink.x, HOME, 130, 13);
    // The jammed words store the effort and give it back.
    ink.x.d -= 620 * effort;
    ink.feel(effort > 0.15 ? "shock" : "normal");
    this.flung = effort > 0.2;
    this.letters.forEach((letter, i) => tune(letter.x, letter.rest, 210 - i * 4, 13));
    this.cue("calm", this.flung ? 1.5 : 0.4, () => {
      ink.tilt.t = 0;
      ink.look(0);
      ink.feel("normal");
    });
  }
  private gone() {
    const { ink } = this;
    this.phase = "gone";
    ink.shake = 0;
    ink.tilt.t = 0;
    ink.x.t = this.end;
    this.undo.t = 1;
    for (const letter of this.letters) letter.x.t = this.w + 30 + (letter.rest - this.start);
    this.cue("proud", 0.3, () => {
      ink.look(-0.4);
      ink.feel("joy");
      ink.y.d = -260;
    });
    this.cue("fade", 0.45, () => tune(this.red, 0, 60, 16));
    this.cue("calm", 1.6, () => ink.feel("normal"));
    this.onGone();
  }
  bringBack() {
    if (this.phase !== "gone") return;
    const { ink } = this;
    this.phase = "ready";
    this.drop();
    this.undo.t = 0;
    this.red.t = 0;
    this.gate.t = 0;
    ink.feel("determined");
    ink.look(-1);
    ink.kick(4);
    tune(ink.x, HOME, 120, 16);
    // The words follow him home one letter at a time.
    this.letters.forEach((letter, i) =>
      this.cue(`letter${i}`, 0.13 + i * 0.022, () => tune(letter.x, letter.rest, 170, 17)),
    );
    this.cue("proud", 0.62, () => {
      ink.feel("joy");
      ink.look(0.5);
    });
    this.cue("calm", 1.5, () => {
      ink.feel("normal");
      ink.look(0);
    });
  }

  protected override busy() {
    return this.phase === "push";
  }
  protected override step(dt: number) {
    const { ink } = this;
    if (this.phase === "push") {
      this.held += dt;
      const p = this.held / this.holdFor;
      const touch = this.start - REACH;
      const jam = Math.max(touch, this.w - 14 - this.length * 0.44 - REACH);
      const grind = clamp((p - 0.1) / 0.62);
      const x =
        p < 0.1
          ? mix(HOME, touch, smoothstep(0, 0.1, p))
          : p < 0.72
            ? mix(touch, jam, 1 - (1 - grind) ** 1.7)
            : mix(jam, this.end, smoothstep(0.72, 0.97, p));
      tune(ink.x, x, 560, 38);
      const effort = smoothstep(0.3, 0.6, p) * (1 - smoothstep(0.74, 0.82, p));
      ink.shake = 1.1 * effort;
      ink.squash.t = -0.13 * effort;
      ink.leanX = 1;
      if (p > 0.34 && ink.mood === "determined") ink.feel("strain");
      if (p > 0.72 && this.gate.t === 0) {
        this.gate.t = 1;
        ink.feel("shock");
      }
      if (p >= 1) this.gone();
    } else if (this.phase === "ready" && ink.mood === "normal") ink.lookAt(this.pointer);

    if (this.phase === "push") {
      const front = ink.x.v + REACH;
      const wall = this.w - 14 + this.gate.v * (this.length + 60);
      const fit = clamp((wall - Math.max(front, this.start)) / this.length, 0.2, 1);
      for (const letter of this.letters)
        tune(letter.x, Math.max(front, this.start) + (letter.rest - this.start) * fit, 1500, 52);
    }
  }
  protected override collide() {
    if (this.phase !== "ready") {
      this.ink.wall(this.end + 1, 1);
      return;
    }
    const hit = this.ink.wall(HOME - 1, -1, 0.36);
    if (hit > 150 && this.flung) {
      this.flung = false;
      this.ink.feel("dazed");
    }
  }
  protected draw() {
    const { ink, s } = this;
    const fill = this.part("fill");
    fill.style.clipPath = `inset(0 ${(Math.max(0, this.w - ink.x.v - 26) * s).toFixed(1)}px 0 0 round ${26 * s}px)`;
    fill.style.opacity = clamp(this.red.v).toFixed(3);
    this.letters.forEach((letter, i) => {
      const next = this.letters[i + 1];
      const natural = next ? next.rest - letter.rest : 1;
      const wide = next ? clamp((next.x.v - letter.x.v) / natural, 0.25, 1.25) : clamp(this.squeeze(), 0.25, 1.25);
      const turn = this.quiet ? 0 : clamp(letter.x.d * 0.012, -16, 16);
      const lift = this.quiet ? 0 : -(1 - wide) * 5 * Math.sin(i * 2.4);
      letter.node.style.transform = `translate(${((letter.x.v - letter.rest) * s).toFixed(2)}px,${(lift * s).toFixed(2)}px) rotate(${turn.toFixed(1)}deg) scale(${wide.toFixed(3)},${(1 + (1 - wide) * 0.35).toFixed(3)})`;
    });
    const undo = this.part("undo");
    const shown = clamp(this.undo.v);
    undo.style.opacity = shown.toFixed(3);
    undo.style.color = `color-mix(in srgb, var(--tm-on-danger) ${Math.round(clamp(this.red.v * 1.4) * 100)}%, var(--tm-on-track))`;
    undo.style.transform = `translateX(${((shown - 1) * 26 * s).toFixed(1)}px)`;
    drawSweat(this.part("sweat"), ink.x.v, 26, this.quiet ? 0 : clamp(ink.shake), this.time, -1, s);
    ink.draw();
  }
  private squeeze() {
    const [last, previous] = [this.letters.at(-1), this.letters.at(-2)];
    return last && previous ? (last.x.v - previous.x.v) / Math.max(1, last.rest - previous.rest) : 1;
  }
}

export type DeleteButtonProps = Omit<ComponentProps<"button">, "children"> & {
  /** Plain words, because Ink moves each letter. */
  children: string;
  undoLabel?: string;
  deletedMessage?: string;
  holdMs?: number;
  size?: Size;
  onDelete?: () => void;
  onUndo?: () => void;
};

export const DeleteButton = forwardRef<HTMLButtonElement, DeleteButtonProps>(function DeleteButton(
  {
    children,
    undoLabel = "Undo",
    deletedMessage = "Deleted. Undo is available.",
    holdMs = 1350,
    size = "default",
    onDelete,
    onUndo,
    className = "",
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onBlur,
    onContextMenu,
    onKeyDown,
    onKeyUp,
    onClick,
    ...props
  },
  forwardedRef,
) {
  const [gone, setGone] = useState(false);
  const [root, scene] = useScene<HTMLButtonElement, DeleteScene>(() => new DeleteScene());
  /** The hold that deleted the item must not also press Undo when it ends. */
  const spent = useRef(false);
  const resetTimer = useRef<number | null>(null);
  const touchHold = useRef(false);
  const setRef = useMemo(() => mergeRefs<HTMLButtonElement>(root, forwardedRef), [root, forwardedRef]);

  useIsomorphicLayoutEffect(() => {
    scene.holdFor = holdMs / 1000;
  }, [scene, holdMs]);
  useIsomorphicLayoutEffect(() => {
    scene.onGone = () => {
      setGone(true);
      onDelete?.();
    };
  }, [scene, onDelete]);
  useEffect(
    () => () => {
      if (resetTimer.current !== null) {
        clearTimeout(resetTimer.current);
        resetTimer.current = null;
      }
    },
    [],
  );

  const clearResetTimer = () => {
    if (resetTimer.current !== null) {
      clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }
  };
  const undo = () => {
    scene.bringBack();
    setGone(false);
    onUndo?.();
  };
  const down = () => {
    if (scene.phase !== "ready") return;
    spent.current = true;
    scene.press();
  };
  const up = () => {
    scene.letGo();
    clearResetTimer();
    if (typeof window === "undefined") {
      spent.current = false;
      return;
    }
    resetTimer.current = window.setTimeout(() => {
      spent.current = false;
      resetTimer.current = null;
    }, 0);
  };
  const isPress = (event: KeyboardEvent<HTMLButtonElement>) => event.key === " " || event.key === "Enter";

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    touchHold.current =
      (event.pointerType === "touch" || event.pointerType === "pen") && event.button === 0 && event.isPrimary;
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    down();
  };
  const handlePointerEnd = () => {
    touchHold.current = false;
    up();
  };
  const handleBlur = () => {
    touchHold.current = false;
    up();
  };
  const handleContextMenu = (event: MouseEvent<HTMLButtonElement>) => {
    if (touchHold.current) event.preventDefault();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isPress(event)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (gone) {
      spent.current = true;
      undo();
    } else down();
  };
  const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isPress(event)) return;
    event.preventDefault();
    up();
  };
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (spent.current) return;
    if (gone) undo();
    // Assistive technology cannot hold. Its click runs the whole push, and Undo stays available.
    else if (event.detail === 0) scene.press();
  };

  const handlePointerDownEvent = composeHandlers<PointerEvent<HTMLButtonElement>>(onPointerDown, handlePointerDown);
  const handlePointerUpEvent = composeHandlers<PointerEvent<HTMLButtonElement>>(onPointerUp, handlePointerEnd);
  const handlePointerCancelEvent = composeHandlers<PointerEvent<HTMLButtonElement>>(onPointerCancel, handlePointerEnd);
  const handleBlurEvent = composeHandlers<FocusEvent<HTMLButtonElement>>(onBlur, handleBlur);
  const handleContextMenuEvent = composeHandlers<MouseEvent<HTMLButtonElement>>(onContextMenu, handleContextMenu);
  const handleKeyDownEvent = composeHandlers<KeyboardEvent<HTMLButtonElement>>(onKeyDown, handleKeyDown);
  const handleKeyUpEvent = composeHandlers<KeyboardEvent<HTMLButtonElement>>(onKeyUp, handleKeyUp);
  const handleClickEvent = composeHandlers<MouseEvent<HTMLButtonElement>>(onClick, handleClick);

  return (
    <>
      <button
        {...props}
        ref={setRef}
        type="button"
        className={`tm tm-button tm-delete ${className}`}
        aria-label={gone ? undoLabel : children}
        data-size={size}
        data-state={gone ? "deleted" : "ready"}
        onPointerDown={handlePointerDownEvent}
        onPointerUp={handlePointerUpEvent}
        onPointerCancel={handlePointerCancelEvent}
        onBlur={handleBlurEvent}
        onContextMenu={handleContextMenuEvent}
        onKeyDown={handleKeyDownEvent}
        onKeyUp={handleKeyUpEvent}
        onClick={handleClickEvent}
      >
        <span className="tm-clip" aria-hidden="true">
          <span data-p="fill" className="tm-fill tm-fill-danger" />
          <span data-p="word" className="tm-word">
            {segmentGraphemes(children).map((letter, i) => <span key={i}>{letter}</span>)}
          </span>
          <span data-p="undo" className="tm-undo">{undoLabel}</span>
        </span>
        <svg className="tm-stage" aria-hidden="true"><Sweat /><InkShape name="ink" /></svg>
      </button>
      <span className="tm-sr" role="status">{gone ? deletedMessage : ""}</span>
    </>
  );
});
