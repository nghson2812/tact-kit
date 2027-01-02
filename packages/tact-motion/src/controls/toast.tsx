"use client";
import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ComponentPropsWithoutRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, tune, useScene } from "./scene.ts";
import { place } from "./things.tsx";
import { mergeRefs } from "./utils.ts";

export type ToastTone = "success" | "info" | "error";
export type ToastLeave = "time" | "close" | "action";

export type ToastOptions = {
  /** Milliseconds. An error stays until someone closes it. */
  duration?: number;
  action?: { label: string; onClick: () => void };
};

export type ToastItem = ToastOptions & {
  id: number;
  tone: ToastTone;
  message: ReactNode;
  leave: ToastLeave | null;
};

export type ToastLabels = {
  /** Accessible name for the message region. */
  region?: string;
  /** Accessible name for each close button. */
  close?: string;
};

export type ToasterProps = Omit<ComponentPropsWithoutRef<"section">, "children"> & {
  labels?: ToastLabels;
};

const EMPTY_TOASTS: readonly ToastItem[] = Object.freeze([]);
let items: readonly ToastItem[] = EMPTY_TOASTS;
let next = 0;
/** The control that had the focus before it went to a message. */
let cameFrom: HTMLElement | null = null;
const listeners = new Set<() => void>();

const getCameFrom = (): HTMLElement | null => {
  if (cameFrom && !cameFrom.isConnected) cameFrom = null;
  return cameFrom;
};
const takeCameFrom = (): HTMLElement | null => {
  const element = getCameFrom();
  cameFrom = null;
  return element;
};
const rememberCameFrom = (element: HTMLElement | null) => {
  cameFrom = element && element.isConnected ? element : null;
};
const forgetCameFrom = () => {
  cameFrom = null;
};

const publish = (now: readonly ToastItem[]) => {
  items = now;
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  if (typeof window === "undefined") return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => items;
const getServerSnapshot = () => EMPTY_TOASTS;

const lastActiveToast = () => {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item && !item.leave) return item;
  }
  return undefined;
};

const add = (tone: ToastTone, normal: number) => (message: ReactNode, options: ToastOptions = {}) => {
  // A toast started during server rendering must never enter a shared server store.
  if (typeof window === "undefined") return 0;
  const id = ++next;
  publish([...items, { ...options, duration: options.duration ?? (options.action && tone !== "error" ? 10000 : normal), id, tone, message, leave: null }]);
  return id;
};
const leave = (id: number, why: ToastLeave) => {
  if (typeof window === "undefined") return;
  if (!items.some((item) => item.id === id && !item.leave)) return;
  forgetCameFrom();
  publish(items.map((item) => (item.id === id && !item.leave ? { ...item, leave: why } : item)));
};
const remove = (id: number) => {
  if (typeof window === "undefined") return;
  if (!items.some((item) => item.id === id)) return;
  forgetCameFrom();
  publish(items.filter((item) => item.id !== id));
};

export const toast = {
  success: add("success", 5000),
  info: add("info", 5000),
  error: add("error", Infinity),
  dismiss: (id: number) => leave(id, "close"),
};

const MID = 26;
const GAP = 20;

/** A balloon carries Ink and his message. The air in the balloon is the time that is left. */
class ToastScene extends Scene {
  ink = new Ink(this, "ink", MID, 29, 20);
  /** Screen pixels below the resting place. */
  private fall = this.spring(96, 62, 10.5);
  private roll = this.spring(-5, 70, 8);
  /** The space in the list: 0 is none and 1 is the full height. */
  private room = this.spring(0, 210, 28);
  private show = this.spring(0, 260, 32);
  private leanX = this.spring(0, 70, 7);
  private size = this.spring(1, 300, 14);
  private left: number;
  private popAt = -9;
  private flyAt = -9;
  private state: "in" | "stay" | "out" = "in";
  private balloon: "held" | "popped" | "free" = "held";
  paused = false;
  onTime = () => {};
  onGone = () => {};

  constructor(private readonly tone: ToastTone, private readonly life: number) {
    super();
    this.left = life;
    this.ink.feel(tone === "success" ? "joy" : "alert");
  }
  override mount(root: HTMLElement) {
    const stop = super.mount(root);
    this.fall.t = this.roll.t = 0;
    this.room.t = this.show.t = 1;
    this.leanX.d = -120;
    this.ink.look(0, -0.7);
    this.cue("arrive", 0.75, () => {
      this.state = "stay";
      this.ink.look(0, 0);
      if (this.tone === "error") this.pop();
    });
    this.wake();
    return stop;
  }

  private pop() {
    const { ink } = this;
    this.balloon = "popped";
    this.popAt = this.time;
    if (this.quiet) return ink.feel("sad");
    // The card loses its lift, falls a little, and stops.
    tune(this.fall, 0, 260, 13);
    this.fall.d = 330;
    this.roll.d = 46;
    ink.feel("shock");
    ink.y.d = 120;
    ink.kick(-5);
    this.cue("dazed", 0.45, () => {
      ink.feel("dazed");
      ink.kick(7);
    });
    this.cue("sad", 1.5, () => ink.feel("sad"));
  }
  leave(why: ToastLeave) {
    if (this.state === "out") return;
    const { ink } = this;
    this.drop();
    this.state = "out";
    if (this.quiet) {
      this.show.t = 0;
      this.cue("gone", 0.15, () => this.onGone());
      return this.wake();
    }
    if (why === "time") {
      // Out of air: a soft landing below the edge.
      ink.feel("sleep");
      tune(this.fall, 70, 46, 12);
      this.roll.t = 3;
      this.cue("fold", 0.24, () => (this.room.t = this.show.t = 0));
      this.cue("gone", 0.75, () => this.onGone());
    } else {
      // He lets go of the balloon. It races away and the card falls.
      if (this.balloon === "held") {
        this.balloon = "free";
        this.flyAt = this.time;
      }
      ink.feel(why === "action" ? "joy" : "shock");
      ink.look(0, -0.9);
      ink.y.d = -260;
      this.fall.d = -170;
      this.cue("fall", 0.13, () => {
        tune(this.fall, 150, 90, 9);
        this.roll.t = why === "action" ? -9 : 9;
        this.room.t = 0;
      });
      this.cue("fade", 0.45, () => (this.show.t = 0));
      this.cue("gone", 0.85, () => this.onGone());
    }
    this.wake();
  }

  protected override busy() {
    return this.state === "stay" && this.left > 0 && this.left < Infinity && !this.paused;
  }
  protected override step(dt: number) {
    const { ink } = this;
    if (this.state === "stay" && !this.paused && this.left < Infinity) {
      this.left -= dt * 1000;
      if (this.left <= 0) {
        this.left = 0;
        this.state = "in";
        this.onTime();
      }
    }
    // While someone reads, he holds his breath and the balloon keeps its air.
    const air = this.life === Infinity ? 1 : clamp(this.left / this.life);
    this.size.t = mix(0.34, 1, air);
    this.leanX.t = this.quiet || this.state === "out" ? 0 : Math.sin(this.time * 1.7) * 3.4;
    if (this.state === "stay" && this.balloon === "held") {
      if (this.tone === "success" && this.left < this.life - 1100 && ink.mood === "joy") ink.feel("normal");
      if (this.tone === "info" && this.left < this.life - 900 && ink.mood === "alert") ink.feel("normal");
      if (air < 0.22 && !this.paused && ink.mood !== "shock") {
        ink.feel("shock");
        ink.look(0, -0.9);
      } else if (this.pointer && air >= 0.22) ink.lookAt(this.pointer);
    }
  }
  protected draw() {
    const { ink, s } = this;
    const card = this.root.parentElement!;
    const y = this.quiet ? 0 : this.fall.v;
    card.style.transform = `translateY(${y.toFixed(2)}px) rotate(${(this.quiet ? 0 : this.roll.v).toFixed(2)}deg)`;
    card.style.opacity = clamp(this.show.v * 1.3).toFixed(3);
    card.style.marginBottom = `${((card.offsetHeight + GAP) * (clamp(this.room.v) - 1)).toFixed(2)}px`;
    ink.draw();

    const free = clamp((this.time - this.flyAt) / 0.7);
    const held = this.balloon === "held";
    const size = this.size.v * (this.balloon === "free" ? 1 - 0.75 * free : 1);
    const knot = { x: MID + this.leanX.v * 0.8 - this.roll.v, y: -8 };
    let turn = this.leanX.v * 1.6;
    if (this.balloon === "free") {
      // The air rushes out and pushes it round in curls.
      knot.x += 46 * free * Math.sin(free * 13);
      // The card falls, but the balloon does not go with it.
      knot.y -= 150 * free + this.fall.v / s;
      turn = 330 * free * Math.sin(free * 8);
    }
    const node = this.part("balloon");
    place(node, knot.x, knot.y, this.balloon === "popped" || free >= 1 && !held ? 0 : size, turn);
    node.style.opacity = this.balloon === "free" ? clamp((1 - free) * 3).toFixed(2) : "1";
    const string = this.part("string");
    string.style.display = held ? "" : "none";
    const top = ink.at.y - ink.r.v * 0.86;
    string.setAttribute("d", `M${ink.at.x.toFixed(2)} ${top.toFixed(2)}Q${(ink.at.x - this.leanX.v).toFixed(2)} ${((top + knot.y) / 2).toFixed(2)} ${knot.x.toFixed(2)} ${knot.y.toFixed(2)}`);
    string.style.strokeWidth = (1.1 / s).toFixed(2);
    const t = clamp((this.time - this.popAt) / 0.42);
    [...this.part("shreds").children].forEach((shred, i) => {
      const angle = (i / 7) * Math.PI * 2 + 0.4;
      const reach = 14 + 34 * Math.sqrt(t);
      place(shred as SVGElement, MID + Math.cos(angle) * reach, -28 + Math.sin(angle) * reach + 26 * t * t, t > 0 && t < 1 && !this.quiet ? 1.9 - 1.2 * t : 0, i * 60 + 320 * t);
    });
  }
}

function Toast({ item, closeLabel }: { item: ToastItem; closeLabel: string }) {
  const [root, scene] = useScene<HTMLSpanElement, ToastScene>(() => new ToastScene(item.tone, item.duration ?? Infinity));
  useEffect(() => {
    scene.onTime = () => leave(item.id, "time");
    scene.onGone = () => remove(item.id);
    return () => {
      scene.onTime = () => {};
      scene.onGone = () => {};
    };
  }, [scene, item.id]);
  useEffect(() => {
    if (item.leave) scene.leave(item.leave);
  }, [scene, item.leave]);
  const hold = useRef({ mouse: false, focus: false });
  const reading = (by: "mouse" | "focus", on: boolean) => {
    hold.current[by] = on;
    scene.paused = hold.current.mouse || hold.current.focus;
    scene.wake();
  };
  /** The card goes away, so a keyboard focus moves to the next message or back to the page. */
  const dismiss = (event: MouseEvent, why: ToastLeave) => {
    // Release the origin reference before the store clears it, so focus can still return.
    const restore = takeCameFrom();
    leave(item.id, why);
    // A press with a pointer has a click count. It must not move the focus, because a focus holds the next message.
    if (event.detail > 0) return;
    const card = event.currentTarget.closest("li");
    if (!card) {
      if (restore && restore.isConnected) restore.focus({ preventScroll: true });
      return;
    }
    const others = [...(card.parentElement?.children ?? [])].filter((other) => other !== card && !other.hasAttribute("data-leaving"));
    const next = others.at(-1)?.querySelector<HTMLElement>(".tm-toast-close");
    const target = next ?? (restore && restore.isConnected ? restore : null);
    target?.focus({ preventScroll: true });
  };
  return (
    <li
      className="tm tm-toast" data-tone={item.tone} data-toast-id={item.id} data-leaving={item.leave ?? undefined}
      onPointerEnter={(event) => event.pointerType === "mouse" && reading("mouse", true)}
      onPointerLeave={() => reading("mouse", false)}
      onFocus={(event) => {
        const from = event.relatedTarget;
        if (from instanceof HTMLElement && !from.closest(".tm-toaster")) rememberCameFrom(from);
        reading("focus", event.target.matches(":focus-visible"));
      }}
      onBlur={() => reading("focus", false)}
    >
      <span ref={root} className="tm-slot" aria-hidden="true">
        <svg className="tm-stage">
          <path data-p="string" className="tm-string" />
          <g data-p="balloon">
            <path className="tm-balloon" d="M0 0L-3.4 3.6H3.4ZM0 0C-9 -7 -14 -14 -14 -22A14 15 0 0 1 14 -22C14 -14 9 -7 0 0Z" />
            <path className="tm-balloon-shine" d="M-8.4 -22A8.6 9.4 0 0 1 -3 -30.4" />
          </g>
          <g data-p="shreds">{Array.from({ length: 7 }, (_, i) => <path key={i} className="tm-balloon" d="M-4 -2Q0 -6 4 -2L1 3Z" />)}</g>
          <InkShape name="ink" />
        </svg>
      </span>
      <span className="tm-toast-words">{item.message}</span>
      {item.action && (
        <button type="button" className="tm-toast-action" onClick={(event) => {
          if (item.leave) return;
          item.action!.onClick();
          dismiss(event, "action");
        }}>{item.action.label}</button>
      )}
      <button type="button" className="tm-toast-close" aria-label={closeLabel} onClick={(event) => dismiss(event, "close")}><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2L12 12M12 2L2 12" /></svg></button>
    </li>
  );
}

type EscapeEvent = {
  key: string;
  defaultPrevented: boolean;
  isComposing?: boolean;
  preventDefault: () => void;
};

/** Mount one Toaster on a page. It keeps the messages in the lower corner. */
export const Toaster = forwardRef<HTMLElement, ToasterProps>(function Toaster(
  { className = "", style, labels, onKeyDown, "aria-label": ariaLabel, ...props },
  ref,
) {
  const list = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const sectionRef = useRef<HTMLElement | null>(null);
  const mergedRef = useMemo(() => mergeRefs(ref, sectionRef), [ref]);
  const regionLabel = ariaLabel ?? labels?.region ?? "Messages";
  const closeLabel = labels?.close ?? "Close";

  const escape = useCallback((event: EscapeEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
    const latest = lastActiveToast();
    if (!latest) return;
    const section = sectionRef.current;
    const active = typeof document !== "undefined" ? document.activeElement : null;
    const card = section?.querySelector<HTMLElement>(`[data-toast-id="${latest.id}"]`);
    const focusInToast = active instanceof HTMLElement && card?.contains(active) === true;
    const restore = takeCameFrom();
    event.preventDefault();
    leave(latest.id, "close");
    if (!focusInToast) return;
    const next = lastActiveToast();
    const nextClose = next && section
      ? section.querySelector<HTMLElement>(`[data-toast-id="${next.id}"] .tm-toast-close`)
      : null;
    const target = nextClose ?? (restore && restore.isConnected ? restore : null);
    target?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => escape(event);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      forgetCameFrom();
    };
  }, [escape]);

  return (
    <section
      {...props}
      ref={mergedRef}
      className={`tm-toaster ${className}`}
      style={style}
      aria-label={regionLabel}
      onKeyDown={(event: ReactKeyboardEvent<HTMLElement>) => {
        onKeyDown?.(event);
        if (!event.defaultPrevented) escape(event);
      }}
    >
      <div className="tm-sr" role="status">{list.filter((item) => item.tone !== "error" && !item.leave).map((item) => <p key={item.id}>{item.message}</p>)}</div>
      <div className="tm-sr" role="alert">{list.filter((item) => item.tone === "error" && !item.leave).map((item) => <p key={item.id}>{item.message}</p>)}</div>
      <ol>{list.map((item) => <Toast key={item.id} item={item} closeLabel={closeLabel} />)}</ol>
    </section>
  );
});
