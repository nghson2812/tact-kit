"use client";
import * as React from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, smoothstep, tune, type Size } from "./scene.ts";
import { SwitchButton, type SwitchButtonProps } from "./switch-button.tsx";

const OFF = 26;
const ON = 78;

/** Off: Ink naps. On: he throws himself across, hits the wall and stays awake. */
class SwitchScene extends Scene {
  ink = new Ink(this, "ink", OFF, 26, 21);
  get thumb() {
    return this.ink.x.v;
  }
  on = false;
  hover = false;
  dragging = false;
  private asleepAt = 0;
  private flying = false;

  constructor() {
    super();
    this.ink.walls = [3, 101];
    // He fills the track. A shadow would make the space below him look smaller.
    this.ink.shadow = false;
  }
  init(on: boolean) {
    this.on = on;
    this.ink.x.t = on ? ON : OFF;
    this.ink.feel(on ? "normal" : "sleep");
  }

  flip(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    this.launch();
  }

  private launch() {
    const { ink, on } = this;
    const go = () => {
      this.flying = true;
      ink.squash.t = 0;
      ink.tilt.t = on ? 10 : -10;
      tune(ink.x, on ? ON : OFF, on ? 270 : 190, on ? 19 : 18);
      this.cue("rest", 0.62, () => this.rest());
    };
    this.drop();
    ink.look(on ? 1 : -1);
    ink.feel(on ? "determined" : "shock");
    // A body that already moves keeps its momentum. Only a still body has to crouch first.
    if (this.dragging || Math.abs(ink.x.d) > 90 || this.quiet) return go();
    ink.leanX = 0;
    ink.squash.t = 0.24;
    ink.tilt.t = on ? -16 : 16;
    ink.x.t += on ? -2 : 2;
    this.cue("go", 0.095, go);
  }

  private rest() {
    const { ink } = this;
    this.flying = false;
    ink.tilt.t = 0;
    if (this.on) {
      ink.feel("joy");
      this.cue("calm", 0.75, () => ink.feel(this.hover ? "alert" : "normal"));
    } else {
      ink.look(0, 0.5);
      ink.feel("drowsy");
      ink.squash.t = 0;
      this.cue("nod", 0.4, () => {
        ink.feel("sleep");
        ink.tilt.t = -7;
        this.asleepAt = this.time;
      });
    }
  }

  drag(x: number) {
    if (!this.dragging) {
      this.dragging = true;
      this.drop();
      this.ink.feel("shock");
      this.ink.squash.t = -0.07;
    }
    tune(this.ink.x, clamp(x, OFF, ON), 620, 32);
    this.ink.look((x - this.ink.x.v) / 18, -0.2);
    this.wake();
  }
  /** The side Ink would slide to with the speed he has now. */
  release() {
    const { ink } = this;
    const on = ink.x.v + ink.x.d * 0.09 > (OFF + ON) / 2;
    this.on = on;
    this.launch();
    this.dragging = false;
    return on;
  }
  point(hover: boolean) {
    this.hover = hover;
    if (this.ink.mood === "sleep" && hover) {
      this.ink.feel("wink");
      this.ink.tilt.t = 0;
    } else if (this.ink.mood === "wink" && !hover) {
      this.ink.feel("sleep");
      this.ink.tilt.t = -7;
    }
    this.wake();
  }

  protected override step() {
    const { ink } = this;
    if (!this.dragging && !this.flying && this.on && ink.mood !== "determined") ink.lookAt(this.pointer);
    if (ink.mood === "wink") ink.lookAt(this.pointer);
    if (ink.mood === "sleep" && !this.quiet) {
      const fade = clamp(9 - (this.time - this.asleepAt));
      // He breathes around his round shape, so the space to the border stays equal on all sides.
      ink.squash.t = 0.022 * fade * Math.sin((this.time - this.asleepAt) * 2.6);
    }
  }
  protected override collide() {
    if (this.dragging) return;
    const hit = this.ink.wall(ON + 1, 1) || this.ink.wall(OFF - 1, -1);
    if (hit > 140) {
      this.ink.feel(this.on ? "strain" : "shock");
      this.cue("rest", 0.24, () => this.rest());
    }
  }
  protected draw() {
    const p = clamp((this.ink.x.v - OFF) / (ON - OFF));
    const fill = this.part("fill");
    fill.setAttribute("width", String(Math.max(0, this.ink.x.v + 26)));
    fill.style.opacity = smoothstep(0.02, 0.3, p).toFixed(3);
    this.part("off").style.opacity = smoothstep(0.55, 0.15, p).toFixed(3);
    this.part("onmark").style.opacity = smoothstep(0.55, 0.95, p).toFixed(3);
    this.ink.draw();
  }
}

export type SwitchProps = Omit<SwitchButtonProps, "make"> & {
  size?: Size;
};

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { size = "default", className = "", ...props },
  ref,
) {
  return (
    <SwitchButton
      {...props}
      ref={ref}
      data-size={size}
      className={`tm-switch ${className}`}
      make={(on) => {
        const scene = new SwitchScene();
        scene.init(on);
        return scene;
      }}
    >
      <svg className="tm-stage" aria-hidden="true">
        <rect data-p="fill" className="tm-fill-primary" height="52" rx="26" />
        <path data-p="off" className="tm-mark" d="M70 26h14" />
        <circle data-p="onmark" className="tm-mark tm-mark-on" cx="27" cy="26" r="5.5" />
        <InkShape name="ink" />
      </svg>
    </SwitchButton>
  );
});
