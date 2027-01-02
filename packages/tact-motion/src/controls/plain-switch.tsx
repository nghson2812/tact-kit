"use client";
import * as React from "react";
import { Scene, clamp, smoothstep, tune, type Size } from "./scene.ts";
import { SwitchButton, type SwitchButtonProps } from "./switch-button.tsx";

const R = 20;
const OFF = 26;
const ON = 70;
const f = (value: number) => value.toFixed(2);

/** A drop of ink with no face. It stretches, hits the wall, and becomes round again. */
class PlainScene extends Scene {
  private on: boolean;
  private down = false;
  private dragging = false;
  private landed = true;
  private from;
  private to;
  private bulge = this.spring(0, 520, 17);
  private check;

  constructor(on: boolean) {
    super();
    this.on = on;
    const at = on ? ON : OFF;
    this.from = this.spring(at - R, 300, 26);
    this.to = this.spring(at + R, 300, 26);
    this.check = this.spring(on ? 1 : 0, 260, 24);
  }
  get thumb() {
    return (this.from.v + this.to.v) / 2;
  }
  flip(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    this.move();
  }
  private move() {
    const at = this.on ? ON : OFF;
    // The side that leads is quick, and the other side is pulled along.
    const [lead, pull] = this.on ? [this.to, this.from] : [this.from, this.to];
    tune(lead, this.on ? at + R : at - R, 460, 27);
    tune(pull, this.on ? at - R : at + R, 210, 23);
    this.landed = false;
    this.drop();
    this.check.t = 0;
    if (this.on) this.cue("tick", 0.16, () => (this.check.t = 1));
    this.wake();
  }
  /** Under a finger the drop gets wider towards the other side. */
  press(down: boolean) {
    this.down = down;
    if (!this.dragging) this.settle();
  }
  private settle() {
    const at = this.on ? ON : OFF;
    const wide = this.down ? 9 : 0;
    tune(this.from, at - R - (this.on ? wide : 0), 420, 30);
    tune(this.to, at + R + (this.on ? 0 : wide), 420, 30);
    this.wake();
  }
  drag(x: number) {
    this.dragging = true;
    const at = clamp(x, OFF, ON);
    tune(this.from, at - R - 2, 620, 36);
    tune(this.to, at + R + 2, 620, 36);
    this.check.t = at > (OFF + ON) / 2 ? 1 : 0;
    this.wake();
  }
  release() {
    this.on = this.thumb + ((this.from.d + this.to.d) / 2) * 0.09 > (OFF + ON) / 2;
    this.dragging = false;
    this.move();
    return this.on;
  }
  point() {}

  protected override collide() {
    // The walls of the track stop him, and the lost speed makes him tall.
    for (const [edge, wall, side] of [[this.from, OFF - R, -1], [this.to, ON + R, 1]] as const) {
      if ((edge.v - wall) * side <= 0) continue;
      edge.v = wall;
      if (edge.d * side > 0) edge.d *= -0.2;
    }
    if (this.landed || this.dragging) return;
    const wait = this.on ? this.from : this.to;
    if (Math.abs(wait.v - wait.t) < 3) {
      this.landed = true;
      this.bulge.d = clamp(Math.abs(wait.d) * 0.55, 20, 95);
    }
  }
  protected draw() {
    const [a, b] = [this.from.v, this.to.v];
    const pulled = clamp((b - a) / (2 * R) - 1);
    const tall = clamp(R * (1 - 0.3 * pulled) + this.bulge.v, 11, 23.5);
    const round = Math.min(tall, (b - a) / 2);
    const p = clamp((this.thumb - OFF) / (ON - OFF));
    const thumb = this.part("thumb");
    thumb.setAttribute("x", f(a));
    thumb.setAttribute("width", f(b - a));
    thumb.setAttribute("y", f(26 - tall));
    thumb.setAttribute("height", f(2 * tall));
    thumb.setAttribute("rx", f(round));
    thumb.setAttribute("ry", f(tall));
    const fill = this.part("fill");
    fill.setAttribute("width", f(clamp((b + 6) / 96) * this.w));
    fill.style.opacity = smoothstep(0.02, 0.35, p).toFixed(3);
    const tick = this.part("tick");
    tick.setAttribute("transform", `translate(${f(this.thumb)} 26)`);
    tick.style.strokeDashoffset = f(24 * (1 - clamp(this.check.v)));
    tick.style.opacity = this.check.v > 0.03 ? "1" : "0";
  }
}

export type PlainSwitchProps = Omit<SwitchButtonProps, "make"> & {
  size?: Size;
};

/** A small switch without Ink. Use it in settings and in lists, where a face in each row is too much. */
export const PlainSwitch = React.forwardRef<HTMLButtonElement, PlainSwitchProps>(function PlainSwitch(
  { size = "default", className = "", ...props },
  ref,
) {
  return (
    <SwitchButton
      {...props}
      ref={ref}
      data-size={size}
      className={`tm-plain-switch ${className}`}
      make={(on) => new PlainScene(on)}
    >
      <svg className="tm-stage" aria-hidden="true">
        <rect data-p="fill" className="tm-plain-fill" height="52" rx="26" />
        <rect data-p="thumb" className="tm-plain-thumb" />
        <path data-p="tick" className="tm-plain-tick" d="M-7.5 0.8L-2.2 6.2L7.8 -5.4" />
      </svg>
    </SwitchButton>
  );
});
