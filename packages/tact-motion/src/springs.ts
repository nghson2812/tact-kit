/** Pure damped-spring helpers. Zero React or DOM dependencies. */

export const FIXED_DT = 1 / 240;

export interface Spring {
  v: number;
  t: number;
  d: number;
  k: number;
  c: number;
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function createSpring(initial: number, stiffness = 320, damping = 26): Spring {
  return { v: initial, t: initial, d: 0, k: stiffness, c: damping };
}

export function stepSpring(spring: Spring, dt = FIXED_DT): void {
  const accel = (spring.t - spring.v) * spring.k - spring.d * spring.c;
  spring.d += accel * dt;
  spring.v += spring.d * dt;
}

export function snapSpring(spring: Spring, target = spring.t): void {
  spring.t = target;
  spring.v = target;
  spring.d = 0;
}

export function isSpringSettled(spring: Spring, eps = 0.002): boolean {
  return Math.abs(spring.t - spring.v) <= eps && Math.abs(spring.d) <= eps * 12;
}

export function seededNoise(seed: number): number {
  const x = Math.sin(seed * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
}
