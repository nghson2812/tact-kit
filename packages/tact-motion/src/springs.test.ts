import assert from "node:assert/strict";
import test from "node:test";
import { buildEyePath } from "./eyes.ts";
import { resolveTactReaction } from "./contract.ts";
import { MOOD_TARGETS, resolveTier } from "./moods.ts";
import { createSpring, isSpringSettled, snapSpring, stepSpring } from "./springs.ts";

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

test("resolveTier separates micro, compact, and hero diameters", () => {
  assert.equal(resolveTier(18), "micro");
  assert.equal(resolveTier(28), "compact");
  assert.equal(resolveTier(56), "hero");
});

test("buildEyePath returns valid closed SVG paths for every mood", () => {
  for (const [name, target] of Object.entries(MOOD_TARGETS)) {
    const d = buildEyePath({
      cx: 0,
      cy: 0,
      open: target.open,
      widen: target.widen,
      squeeze: target.squeeze,
      side: 1,
      scale: 1,
      slant: target.slant,
      curve: target.curve,
      happy: target.happy,
    });
    assert.ok(d.startsWith("M") && d.endsWith("Z"), `invalid path for mood ${name}`);
    assert.ok(!d.includes("NaN"), `NaN coordinates for mood ${name}`);
  }
});

test("resolveTactReaction maps pure UI states into default reactions", () => {
  assert.equal(resolveTactReaction({ phase: "working" }).mood, "working");
  assert.equal(resolveTactReaction({ phase: "error" }).mood, "caution");
  assert.equal(resolveTactReaction({ phase: "done" }).mood, "done");
  assert.equal(resolveTactReaction({ phase: "empty" }).mood, "peek");
  assert.equal(resolveTactReaction({ phase: "empty" }, { emptyMood: "sleep" }).mood, "sleep");
  assert.equal(resolveTactReaction({ open: false }).mood, "sleep");
  assert.equal(resolveTactReaction({ open: true }).mood, "curious");
  assert.equal(resolveTactReaction({ checked: true }).mood, "happy");
  assert.equal(resolveTactReaction({ focused: true }).mood, "curious");
  assert.ok(resolveTactReaction({ pressed: true }).impulse < 0);
});
