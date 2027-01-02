"use client";
/** Ink: a smooth ball with two eyes. Every pose is a spring target, so any mood can melt into any other. */
import type { ReactNode } from "react";
import { clamp, type Scene, type Spring } from "./scene.ts";

/** One eye on a 46-unit ball: half width, half height, bend, pinch, stroke weight, inward lean, spread. */
type Eye = readonly [number, number, number, number, number, number, number];
const both = (eye: Eye) => [eye, eye] as const;

const moods = {
  normal: both([0, 6.5, 0, 0, 10, 0, 0]),
  alert: both([0, 8.5, 0, 0, 11, 0, 0]),
  shock: both([0, 10, 0, 0, 14.5, 0, 1.5]),
  joy: both([8, 0, -10.5, 0, 6.2, 0, 1]),
  sleep: both([7.5, 0, 6, 0, 5, 0, 0]),
  drowsy: both([5.5, 0, 0, 0, 7, -6, 0]),
  strain: both([0, 7.5, 0, 10.5, 5.6, 0, 1]),
  determined: both([5.5, 0, 0, 0, 9.5, 24, 0]),
  sad: both([5.5, 0, -2, 0, 8, -30, 0]),
  /** One eye stays shut and the other checks on you. */
  wink: [[7.5, 0, 6, 0, 5, 0, 0], [0, 5.5, 0, 0, 10, 0, 0]],
  skeptic: [[6.5, 0, 0, 0, 6.5, 8, 0], [0, 6, 0, 0, 10.5, 0, 0]],
  /** One eye behind a magnifying glass. */
  inspect: [[0, 4.5, 0, 0, 9, 0, 0], [0, 7.5, 0, 0, 15, 0, 1]],
  dazed: [[0, 8.5, 0, 0, 13, 0, 0], [0, 2.2, 0, 0, 9, 0, 0]],
  /** Cheeks full of ink: wide eyes pressed apart. */
  full: both([0, 1.6, 0, 0, 13.5, 0, 6]),
} satisfies Record<string, readonly [Eye, Eye]>;
export type Mood = keyof typeof moods;
const SHUT = new Set<Mood>(["joy", "sleep", "strain", "drowsy"]);

/** `body` replaces the ball with another shape of the same size, for example a star. */
export function InkShape({ name, body }: { name: string; body?: ReactNode }) {
  return (
    <g data-p={name}>
      <ellipse className="tm-shadow" />
      <g>
        {body ?? <circle className="tm-ink" r="46" />}
        <g>
          <path className="tm-eye" />
          <path className="tm-eye" />
        </g>
      </g>
    </g>
  );
}

const n = (value: number) => value.toFixed(2);
/** Slow down near a limit, so the eyes never slide off the ball. */
const soft = (value: number, limit: number) => limit * Math.tanh(value / limit);

export class Ink {
  readonly x: Spring;
  readonly y: Spring;
  readonly r: Spring;
  /** Above zero is flat and wide. Below zero is tall and thin. Volume stays constant. */
  readonly squash: Spring;
  readonly tilt: Spring;
  readonly lookX: Spring;
  readonly lookY: Spring;
  mood: Mood = "normal";
  alpha = 1;
  /** How much of the face shows. Zero is a plain body without eyes. */
  awake = 1;
  /** Which side the body presses on while it squashes. */
  leanX = 0;
  /** The walls of the control. A squashed body stays between them. */
  walls: readonly [number, number] = [-Infinity, Infinity];
  grounded = true;
  shadowY = 0;
  /** False for a body that is part of its control, or that hangs over an edge. */
  shadow = true;
  shake = 0;
  /** Where the body was drawn last. Things that Ink holds follow it. */
  readonly at = { x: 0, y: 0, eyeX: 0, eyeY: 0 };
  private readonly lagX: Spring;
  private readonly lagY: Spring;
  private readonly eyes: Spring[][];
  private blinkAt = -9;
  private lid = 1;
  private stretch = 0;
  private heading = 0;
  private jitter = 0;
  private nodes!: { group: SVGElement; shadow: SVGElement; body: SVGElement; face: SVGElement; eyes: SVGElement[] };

  constructor(private readonly scene: Scene, readonly name: string, x: number, y: number, r: number) {
    this.x = scene.spring(x, 260, 22);
    this.y = scene.spring(y, 260, 22);
    this.r = scene.spring(r, 300, 20);
    this.squash = scene.spring(0, 520, 17);
    this.tilt = scene.spring(0, 240, 17);
    this.lookX = scene.spring(0, 300, 26);
    this.lookY = scene.spring(0, 300, 26);
    this.lagX = scene.spring(0, 380, 18);
    this.lagY = scene.spring(0, 380, 18);
    this.eyes = moods.normal.map((eye) => eye.map((value) => scene.spring(value, 760, 46)));
    scene.inks.push(this);
  }

  attach(group: SVGElement) {
    const [shadow, body] = [...group.children] as [SVGElement, SVGElement];
    const face = body.lastElementChild as SVGElement;
    this.nodes = { group, shadow, body, face, eyes: [...face.children] as SVGElement[] };
  }

  feel(mood: Mood) {
    this.mood = mood;
    moods[mood].forEach((eye, side) => eye.forEach((value, i) => (this.eyes[side]![i]!.t = value)));
  }
  look(x: number, y = 0) {
    this.lookX.t = clamp(x, -1, 1);
    this.lookY.t = clamp(y, -1, 1);
  }
  lookAt(point: { x: number; y: number } | null) {
    if (!point) return this.look(0, 0);
    const dx = point.x - this.x.v;
    const dy = point.y - this.y.v;
    const reach = Math.hypot(dx, dy) + 40;
    this.look((dx / reach) * 1.1, (dy / reach) * 1.1);
  }
  /** Push the body. Above zero flattens it. */
  kick(force: number) {
    this.squash.d += force;
  }
  /** Bounce off a vertical wall and turn the lost speed into a squash. */
  wall(at: number, side: 1 | -1, bounce = 0.28) {
    if ((this.x.v - at) * side <= 0) return 0;
    this.x.v = at;
    const speed = this.x.d * side;
    if (speed <= 0) return 0;
    this.x.d = -speed * bounce * side;
    this.leanX = side;
    this.squash.d -= Math.min(speed, 1100) * 0.0115;
    return speed;
  }
  blink(time: number) {
    if (!SHUT.has(this.mood) && this.awake > 0.1) this.blinkAt = time;
  }
  blinking(time: number) {
    return time - this.blinkAt < 0.2;
  }

  /** Secondary motion: the eyes trail the body and the body stretches along its path. */
  follow(quiet: boolean, time: number) {
    const vx = this.x.d;
    const vy = this.y.d;
    const speed = Math.hypot(vx, vy);
    this.lagX.t = quiet ? 0 : clamp(-vx * 0.012, -8, 8);
    this.lagY.t = quiet ? 0 : clamp(-vy * 0.012, -8, 8);
    this.stretch = quiet ? 0 : clamp((speed - 60) / 3200, 0, 0.24);
    if (speed > 30) this.heading = (Math.atan2(vy, vx) * 180) / Math.PI;
    this.lid = quiet ? 1 : 1 - 0.92 * Math.exp(-(((time - this.blinkAt - 0.08) / 0.042) ** 2));
    this.jitter = quiet ? 0 : this.shake * Math.sin(time * 74);
  }

  draw() {
    const { group, shadow, body, face, eyes } = this.nodes;
    const visible = this.alpha > 0.01 && this.r.v > 0.5;
    group.style.display = visible ? "" : "none";
    if (!visible) return;
    group.style.opacity = n(this.alpha);
    const r = this.r.v;
    const scale = r / 46;
    const wide = clamp(1 + this.squash.v, 0.62, 1.6);
    const tall = 1 / wide;
    const free = this.x.v + this.jitter + this.leanX * r * Math.max(0, 1 - wide);
    const x = Math.max(this.walls[0] + r * wide, Math.min(this.walls[1] - r * wide, free));
    const y = this.y.v + (this.grounded ? r * (1 - tall) : 0);
    const [eyeX, eyeY] = [soft(this.lookX.v * 11 + this.lagX.v, 12), -3 + soft(this.lookY.v * 10 + this.lagY.v, 14)];
    Object.assign(this.at, { x, y, eyeX: x + (eyeX + 19) * scale, eyeY: y + eyeY * scale });
    const long = 1 + this.stretch;
    const h = n(this.heading);
    body.setAttribute(
      "transform",
      `translate(${n(x)} ${n(y)}) rotate(${h}) scale(${long.toFixed(3)} ${(1 / long).toFixed(3)}) rotate(${n(-this.heading)}) scale(${(wide * scale).toFixed(4)} ${(tall * scale).toFixed(4)})`,
    );
    shadow.style.display = this.shadow ? "" : "none";
    shadow.setAttribute("cx", n(x));
    shadow.setAttribute("cy", n(this.shadowY || this.y.v + r));
    shadow.setAttribute("rx", n(r * 0.72 * wide));
    shadow.setAttribute("ry", n(r * 0.13));
    face.setAttribute(
      "transform",
      `rotate(${n(this.tilt.v)}) translate(${n(eyeX)} ${n(eyeY)}) scale(${n(1.24 + 0.34 * clamp(1 - this.scene.s, 0, 0.4))})`,
    );
    face.style.opacity = this.awake >= 1 ? "" : n(clamp(this.awake));
    this.eyes.forEach((eye, i) => {
      const side = i === 0 ? -1 : 1;
      const [w, high, bend, pinch, weight, lean, spread] = eye.map((spring) => spring.v) as unknown as Eye;
      const tallEye = high * this.lid;
      const node = eyes[i]!;
      node.setAttribute("transform", `translate(${n(side * (14 + spread))} 0) rotate(${n(-side * lean)})`);
      node.setAttribute(
        "d",
        `M${n(-w + side * pinch * 0.45)} ${n(-tallEye)}Q${n(-side * pinch * 1.45)} ${n(bend * 1.9)} ${n(w + side * pinch * 0.45)} ${n(tallEye)}`,
      );
      node.style.strokeWidth = n(Math.max(3.4, weight * (0.35 + 0.65 * this.lid)));
    });
  }
}

/** One surface around two bodies that share the same ink. `thin` is the waist when they are far apart. */
export function neckPath(a: Ink, b: Ink, thin = 2.6) {
  const [ra, rb] = [a.r.v, b.r.v];
  const [ax, bx] = [a.x.v, b.x.v];
  const gap = clamp((bx - ax) / ((ra + rb) * 1.12));
  const waist = Math.min(ra, rb) * (1 - gap * gap) + thin * gap;
  const mid = (ax + bx) / 2;
  const y = (a.y.v + b.y.v) / 2;
  const [ha, hb] = [ra * 0.86, rb * 0.86];
  const curve = Math.min(12, (bx - ax) / 4);
  return `M${n(ax)} ${n(a.y.v - ha)}C${n(ax + ra * 0.7)} ${n(a.y.v - ha)} ${n(mid - curve)} ${n(y - waist)} ${n(mid)} ${n(y - waist)}S${n(bx - rb * 0.7)} ${n(b.y.v - hb)} ${n(bx)} ${n(b.y.v - hb)}V${n(b.y.v + hb)}C${n(bx - rb * 0.7)} ${n(b.y.v + hb)} ${n(mid + curve)} ${n(y + waist)} ${n(mid)} ${n(y + waist)}S${n(ax + ra * 0.7)} ${n(a.y.v + ha)} ${n(ax)} ${n(a.y.v + ha)}Z`;
}

/** Three small drops of effort. */
export function Sweat() {
  return (
    <g data-p="sweat">
      <circle className="tm-sweat" />
      <circle className="tm-sweat" />
      <circle className="tm-sweat" />
    </g>
  );
}
export function drawSweat(group: SVGElement, x: number, y: number, amount: number, time: number, side: 1 | -1, s = 1) {
  [...group.children].forEach((node, i) => {
    const u = (time * 1.7 + i / 3) % 1;
    node.setAttribute("cx", n(x + side * (14 + 15 * u)));
    node.setAttribute("cy", n(y - 15 - 16 * Math.sin(u * 2.4) + i * 3));
    node.setAttribute("r", n((3 / Math.sqrt(s)) * amount * Math.sin(u * Math.PI)));
  });
}
