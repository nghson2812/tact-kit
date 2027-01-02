"use client";
/** Scene: one control's private stage. It owns springs, cues and the drawing loop. */
import { useEffect, useRef, useState } from "react";
import { FIXED_DT, clamp, createSpring, isSpringSettled, mix, smoothstep, snapSpring, stepSpring, type Spring } from "../springs.ts";
import { wakeScheduler } from "../scheduler.ts";
import type { Ink } from "./ink.tsx";
import { useIsomorphicLayoutEffect } from "./utils.ts";

export { clamp, mix, smoothstep, snapSpring };
export type { Spring };

/** "default" has the height of a Tact UI control. "large" is for a key moment on a page. */
export type Size = "default" | "large";

export function prefersReduced() {
  if (typeof document !== "undefined" && document.documentElement?.dataset?.["motion"] === "reduced") {
    return true;
  }
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Give a spring a new feel without losing its position or speed. */
export function tune(spring: Spring, target: number, stiffness: number, damping: number) {
  spring.t = target;
  spring.k = stiffness;
  spring.c = damping;
}

type PointerTracker = (clientX: number, clientY: number) => void;

const pointerTrackers = new Set<PointerTracker>();
let pointerFrame = 0;
let pointerX = 0;
let pointerY = 0;

function flushPointerTrackers() {
  pointerFrame = 0;
  if (pointerTrackers.size === 0) return;
  const x = pointerX;
  const y = pointerY;
  for (const track of [...pointerTrackers]) track(x, y);
}

function onSharedPointerMove(event: PointerEvent) {
  if (event.pointerType !== "mouse") return;
  pointerX = event.clientX;
  pointerY = event.clientY;
  if (typeof requestAnimationFrame !== "function") {
    flushPointerTrackers();
    return;
  }
  if (pointerFrame) return;
  pointerFrame = requestAnimationFrame(flushPointerTrackers);
}

function addPointerTracker(track: PointerTracker) {
  if (typeof window === "undefined") return () => {};
  pointerTrackers.add(track);
  if (pointerTrackers.size === 1) {
    window.addEventListener("pointermove", onSharedPointerMove, { passive: true });
  }
  return () => {
    if (!pointerTrackers.delete(track)) return;
    if (pointerTrackers.size === 0) {
      window.removeEventListener("pointermove", onSharedPointerMove);
      if (pointerFrame && typeof cancelAnimationFrame === "function") cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
    }
  };
}

export abstract class Scene {
  root!: HTMLElement;
  /** The width in stage units. A stage is always `high` units tall, whatever its size on screen. */
  w = 0;
  /** Screen pixels in one stage unit. */
  s = 1;
  /** Zero means that one stage unit is one CSS pixel, for a control whose height can change. */
  protected readonly high: number = 52;
  time = 0;
  quiet = false;
  /** The pointer in root coordinates, or null when it is far away or is a finger. */
  pointer: { x: number; y: number } | null = null;
  readonly inks: Ink[] = [];
  private readonly springs: Spring[] = [];
  private readonly cues = new Map<string, { at: number; run: () => void }>();
  private parts = new Map<string, HTMLElement & SVGElement>();
  private live = false;
  /** Extra frames after the last movement, so a rule in `step` still sees the final position. */
  private linger = 0;
  private stopTick: (() => void) | null = null;
  private wakeRequested = false;

  spring(value: number, stiffness: number, damping: number) {
    const spring = createSpring(value, stiffness, damping);
    this.springs.push(spring);
    return spring;
  }

  part(name: string) {
    const node = this.parts.get(name);
    if (!node) throw new Error(`Missing part: ${name}`);
    return node;
  }

  /** Run once after a delay in scene time. The same key replaces an earlier cue. */
  cue(key: string, delay: number, run: () => void) {
    this.cues.set(key, { at: this.time + delay, run });
    this.wake();
  }
  drop(...keys: string[]) {
    if (keys.length === 0) this.cues.clear();
    for (const key of keys) this.cues.delete(key);
  }

  wake() {
    if (!this.live) return;
    this.wakeRequested = true;
    if (this.stopTick) return;
    this.stopTick = wakeScheduler(this.tick);
  }

  private readonly tick = (steps: number) => {
    if (!this.live) {
      this.stopTick = null;
      return false;
    }
    this.wakeRequested = false;
    this.quiet = prefersReduced();
    for (let i = 0; i < steps; i++) {
      this.time += FIXED_DT;
      for (const [key, cue] of [...this.cues]) {
        if (cue.at > this.time || this.cues.get(key) !== cue) continue;
        this.cues.delete(key);
        cue.run();
      }
      this.step(FIXED_DT);
      if (this.quiet) for (const spring of this.springs) snapSpring(spring);
      else {
        for (const spring of this.springs) stepSpring(spring);
        this.collide();
      }
    }
    for (const ink of this.inks) ink.follow(this.quiet, this.time);
    this.draw();
    const moving =
      this.cues.size > 0 ||
      this.busy() ||
      this.inks.some((ink) => ink.blinking(this.time)) ||
      this.springs.some((spring) => !isSpringSettled(spring, 0.01));
    this.linger = moving ? 3 : this.linger - 1;
    if (this.linger > 0 || this.wakeRequested) return true;
    this.stopTick = null;
    return false;
  };

  /** Set targets. It runs 240 times each second while the scene is awake. */
  protected step(_dt: number) {}
  /** Resolve walls and floors after the springs move. */
  protected collide() {}
  protected busy() {
    return false;
  }
  protected layout() {}
  protected abstract draw(): void;

  mount(root: HTMLElement) {
    this.root = root;
    this.live = true;
    this.pointer = null;
    this.wakeRequested = false;
    this.linger = 0;
    let mounted = true;
    // The first node wins, so a control inside the content of another control keeps its own parts.
    this.parts = new Map(
      [...root.querySelectorAll<HTMLElement & SVGElement>("[data-p]")].reverse().map((node) => [node.dataset["p"]!, node]),
    );
    for (const ink of this.inks) ink.attach(this.part(ink.name));
    const measure = () => {
      if (!mounted || !this.live) return;
      this.s = this.high ? root.offsetHeight / this.high || 1 : 1;
      this.w = root.offsetWidth / this.s;
      for (const stage of root.querySelectorAll(".tm-stage")) stage.setAttribute("viewBox", `0 0 ${this.w} ${this.high || root.offsetHeight}`);
      this.layout();
      this.wake();
    };
    measure();
    for (const spring of this.springs) snapSpring(spring);
    this.draw();

    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    resize?.observe(root);
    if (typeof document !== "undefined" && document.fonts) {
      void document.fonts.ready.then(() => {
        if (mounted && this.live) measure();
      });
    }

    let stopPointer: (() => void) | null = null;
    let blink = 0;

    // Without a face there is nothing that looks at the pointer or blinks.
    if (this.inks.length > 0 && typeof window !== "undefined") {
      stopPointer = addPointerTracker((clientX, clientY) => {
        if (!mounted || !this.live) return;
        const box = root.getBoundingClientRect();
        const x = (clientX - box.left) / this.s;
        const y = (clientY - box.top) / this.s;
        const near = x > -160 && x < this.w + 160 && y > -110 && y < (this.high || root.offsetHeight) + 110;
        if (!near && !this.pointer) return;
        this.pointer = near ? { x, y } : null;
        this.wake();
      });

      // Blinks use a timer, so a resting control uses no animation frames between them.
      const plan = () => {
        if (!mounted || !this.live) return;
        blink = window.setTimeout(() => {
          if (!mounted || !this.live) return;
          if (!document.hidden && !prefersReduced()) {
            for (const ink of this.inks) ink.blink(this.time);
            this.wake();
          }
          plan();
        }, 2200 + Math.random() * 3600);
      };
      plan();
    }

    return () => {
      mounted = false;
      this.live = false;
      this.pointer = null;
      this.wakeRequested = false;
      this.linger = 0;
      this.cues.clear();
      clearTimeout(blink);
      resize?.disconnect();
      stopPointer?.();
      this.stopTick?.();
      this.stopTick = null;
    };
  }
}

export function useScene<E extends HTMLElement, S extends Scene>(make: () => S) {
  const root = useRef<E>(null);
  const [scene] = useState(make);
  useIsomorphicLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    return scene.mount(node);
  }, [scene]);
  return [root, scene] as const;
}

/** A finish that is never drawn, for example in a hidden tab, ends after this time. */
const UNSEEN_MS = 4000;

/**
 * The end of a result that the owner must see. `wait` gives a promise and `end` keeps it.
 * A hidden tab or a control that leaves the page never blocks the caller.
 */
export function useFinish() {
  const [finish] = useState(() => {
    let timer = 0;
    let resolve = () => {};
    const end = () => {
      clearTimeout(timer);
      timer = 0;
      resolve();
      resolve = () => {};
    };
    const wait = () => {
      clearTimeout(timer);
      return new Promise<void>((done) => {
        resolve = done;
        if (typeof window === "undefined") done();
        else timer = window.setTimeout(end, UNSEEN_MS);
      });
    };
    return { wait, end };
  });
  useEffect(() => finish.end, [finish]);
  return finish;
}
