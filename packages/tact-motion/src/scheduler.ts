"use client";
/**
 * Shared lazy requestAnimationFrame scheduler.
 * Runs only while at least one subscriber reports active motion, then stops
 * completely so idle controls consume zero CPU.
 */
import { FIXED_DT } from "./springs.ts";

export type TickHandler = (substeps: number, elapsedSec: number) => boolean;

const subscribers = new Set<TickHandler>();
let rafId = 0;
let lastMs = 0;
let accumulator = 0;
let elapsed = 0;

function currentMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") return performance.now();
  return Date.now();
}

function requestFrame(callback: (time: number) => void): number {
  if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
    return window.requestAnimationFrame(callback);
  }
  if (typeof requestAnimationFrame === "function") return requestAnimationFrame(callback);
  return 0;
}

function cancelFrame(id: number): void {
  if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
    window.cancelAnimationFrame(id);
    return;
  }
  if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
}

function canAnimate(): boolean {
  return (
    (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") ||
    typeof requestAnimationFrame === "function"
  );
}

function loop(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  accumulator += dt;
  const substeps = Math.min(12, Math.floor(accumulator / FIXED_DT));
  accumulator -= substeps * FIXED_DT;
  elapsed += substeps * FIXED_DT;

  if (substeps > 0) {
    for (const handler of [...subscribers]) {
      const keepAlive = handler(substeps, elapsed);
      if (!keepAlive) subscribers.delete(handler);
    }
  }

  if (subscribers.size > 0) {
    rafId = requestFrame(loop);
  } else {
    rafId = 0;
    accumulator = 0;
  }
}

export function wakeScheduler(handler: TickHandler): () => void {
  subscribers.add(handler);
  if (!rafId && canAnimate()) {
    lastMs = currentMs();
    rafId = requestFrame(loop);
  }
  let subscribed = true;
  return () => {
    if (!subscribed) return;
    subscribed = false;
    subscribers.delete(handler);
    if (subscribers.size === 0 && rafId) {
      cancelFrame(rafId);
      rafId = 0;
      accumulator = 0;
    }
  };
}

export function isSchedulerRunning(): boolean {
  return rafId !== 0;
}
