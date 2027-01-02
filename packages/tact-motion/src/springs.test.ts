import assert from "node:assert/strict";
import test from "node:test";
import {
  FIXED_DT,
  clamp,
  createSpring,
  isSpringSettled,
  mix,
  seededNoise,
  smoothstep,
  snapSpring,
  stepSpring,
} from "./springs.ts";
import { tune } from "./controls/scene.ts";

test("spring converges and settles at target", () => {
  const s = createSpring(0, 320, 26);
  s.t = 1;
  for (let i = 0; i < 480; i++) stepSpring(s);
  assert.equal(isSpringSettled(s, 0.01), true);
  assert.ok(Math.abs(s.v - 1) < 0.01);
});

test("snapSpring immediately reaches target with zero velocity", () => {
  const s = createSpring(0);
  s.t = 0.75;
  s.d = 12;
  snapSpring(s);
  assert.equal(s.v, 0.75);
  assert.equal(s.d, 0);
  assert.equal(isSpringSettled(s), true);
});

test("tune changes motion feel without losing position or speed", () => {
  const s = createSpring(0.25, 100, 10);
  s.d = 1.5;
  tune(s, 0.8, 420, 30);
  assert.equal(s.t, 0.8);
  assert.equal(s.k, 420);
  assert.equal(s.c, 30);
  assert.equal(s.v, 0.25);
  assert.equal(s.d, 1.5);
});

test("clamp, mix, and smoothstep stay inside their ranges", () => {
  assert.equal(FIXED_DT, 1 / 240);
  assert.equal(clamp(-1), 0);
  assert.equal(clamp(2), 1);
  assert.equal(clamp(5, 2, 4), 4);
  assert.equal(mix(10, 20, 0.25), 12.5);
  assert.equal(smoothstep(0, 1, 0), 0);
  assert.equal(smoothstep(0, 1, 0.5), 0.5);
  assert.equal(smoothstep(0, 1, 1), 1);
});

test("seededNoise is deterministic and in range", () => {
  const a = seededNoise(42);
  const b = seededNoise(42);
  assert.equal(a, b);
  assert.ok(a >= 0 && a < 1);
});
