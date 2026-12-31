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
    rafId = requestAnimationFrame(loop);
  } else {
    rafId = 0;
    accumulator = 0;
  }
}

export function wakeScheduler(handler: TickHandler): () => void {
  subscribers.add(handler);
  if (!rafId && typeof requestAnimationFrame === "function") {
    lastMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    rafId = requestAnimationFrame(loop);
  }
  return () => {
    subscribers.delete(handler);
    if (subscribers.size === 0 && rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafId);
      rafId = 0;
      accumulator = 0;
    }
  };
}

export function isSchedulerRunning(): boolean {
  return rafId !== 0;
}
