import { useLayoutEffect } from "react";
import {
  Ink,
  InkShape,
  Scene,
  clamp,
  mix,
  prefersReduced,
  smoothstep,
  snapSpring,
  useScene,
} from "@tact-kit/motion/engine";
import { FlightGear, flights, sampleStunt, stuntFrame, stunts, transportFor, webSwing, type Stunt, type Transport } from "./flight";
import { arrivals, exchangeFor, moods, pickNextVariant, type Move } from "./reactions";
import { Bed } from "./scenery";

type Ledge = { el: HTMLElement; id: string; x: number; y: number; left: number; right: number };
type Trip = {
  x: number;
  y: number;
  mode: Transport;
  web?: ReturnType<typeof webSwing>;
  time: number;
  duration: number;
  lift: number;
  spin: number;
  roll: boolean;
  end: () => void;
};
const noAction = () => {};
const gravity = 2000;
const ease = (t: number) => smoothstep(0, 1, t);

// Feet and platforms share document coordinates. Only a change of layout
// invalidates the map. Scrolling changes the selection, never the floor.
class Traveler extends Scene {
  protected readonly high = 48;
  face = new Ink(this, "actor", 24, 24, 24);
  private stride = this.spring(0, 210, 24);
  private balance?: MutationObserver;
  private scale = this.spring(1, 190, 23);
  private dip = this.spring(0, 430, 23);
  private tilt = this.spring(0, 180, 20);
  private conceal = this.spring(0, 180, 21);
  private map: Ledge[] = [];
  private here!: Ledge;
  private trip?: Trip;
  private flung?: { time: number; resting: boolean; hits: number; spin: number; rebound: number; line: string };
  x = 0;
  y = 0;
  private vx = 0;
  private vy = 0;
  private twist = 0;
  private top = 0;
  private catchUp = 0;
  private origin = 0;
  private section = "";
  private recent: Transport[] = [];
  private frame = stuntFrame();
  private titleTop = 0;
  private speech!: HTMLElement;
  private line!: HTMLElement;
  private fade = 0;
  private siblingX?: number;
  private height = 800;
  private width = 1280;
  private idle = 0;
  private sleeping = false;
  private grabbed = false;
  private timer = 0;
  private previous?: HTMLElement;
  private grip?: { x: number; y: number; t: number; dx: number; dy: number };
  parked = false;
  free = noAction;
  panel!: HTMLDivElement;

  private visible = (p: Ledge, pad = 0) => p.y >= this.top + 61 + pad && p.y <= this.top + this.height - 36 - pad;
  private closest(x: number, y: number, except?: string) {
    const score = (p: Ledge) => Math.abs(p.y - y) + Math.abs(p.x - x) * 0.26;
    const available = this.map.filter((p) => p.id !== except && this.visible(p)).sort((a, b) => score(a) - score(b));
    return available.find((p) => !p.id.endsWith("-code")) ?? available[0];
  }
  private measure = () => {
    this.width = document.documentElement.clientWidth;
    this.height = window.visualViewport?.height ?? innerHeight;
    this.updateViewport();
    this.titleTop = document.querySelector("h1")!.getBoundingClientRect().top + scrollY;
    this.map = Array.from(document.querySelectorAll<HTMLElement>("[data-ledge]"), (el) => {
      const id = el.dataset.ledge!;
      const rect = el.getBoundingClientRect();
      const y = scrollY + (id === "period" ? rect.bottom : rect.top) - (el === this.previous ? this.dip.v : 0);
      const margin = Math.min(36, rect.width / 2);
      return { el, id, x: rect.left + rect.width / 2, y, left: rect.left + margin, right: rect.right - margin };
    });
    const current = this.map.find((p) => p.el === this.here?.el);
    if (current) {
      const offset = this.here.x - (this.here.left + this.here.right) / 2;
      current.x = clamp(current.x + offset, current.left, current.right);
      this.here = { ...current };
      this.scale.t = this.size(current);
      current.x = (current.left + current.right) / 2;
      if (!this.trip && !this.flung && !this.grabbed) {
        this.x = this.here.x;
        this.y = this.here.y;
      }
    } else {
      const to =
        (!this.here && this.visible(this.map[0])
          ? this.map[0]
          : this.closest(this.width / 2, this.top + this.height * 0.42)) ?? this.map[0];
      if (!this.here) {
        this.here = { ...to };
        this.x = to.x;
        this.y = to.y;
        snapSpring(this.scale, this.size(to));
      } else if (!this.flung && !this.grabbed) this.go(to);
    }
    if (!this.catchUp && !this.visible(this.here)) this.follow(0);
    this.wake();
  };
  private size(p: Ledge) {
    return p.id === "period" ? (this.width < 640 ? 0.66 : 1.06) : 0.77;
  }
  private updateViewport() {
    const last = this.top;
    this.top = window.visualViewport?.pageTop ?? scrollY;
    if (this.flung || this.grabbed) this.y += this.top - last;
  }
  private cancelCatchUp() {
    clearTimeout(this.catchUp);
    this.catchUp = 0;
  }
  private follow(dy: number) {
    if (this.grabbed || this.flung || this.parked || !this.here) return;
    const visible = this.visible(this.here, 50);
    if (visible && Math.abs(dy) < 100) return;
    const next = this.top < 8 && this.visible(this.map[0])
      ? this.map[0]
      : this.closest(this.x, this.top + this.height * (dy < 0 ? 0.4 : 0.52), this.here.id);
    if (!next || (next.id === this.here.id && visible)) return;
    this.siblingX = undefined;
    this.travel(next, transportFor(dy, this.recent));
  }

  private travel(next: Ledge, mode: Transport) {
    this.recent = [...this.recent.filter((m) => m !== mode), mode];
    this.go(next, {
      mode,
      end: () => {
        const section = this.here.el.closest("section")?.id || "hero";
        const lines = arrivals[section];
        if (lines && section !== this.section) this.say(pickNextVariant("arrival-" + section, lines));
        this.section = section;
        const pose = pickNextVariant("landing", ["flip", "peek", "double", "nod"] as const);
        this.pose(pose);
        this.cue("land", 0.65, () => this.calm());
      },
    });
  }

  private calm() {
    this.face.feel("normal");
    this.face.shake = this.face.tilt.t = this.conceal.t = 0;
    this.face.look(((this.siblingX ?? this.here.x) - this.x) / 100, 1);
  }

  private pose(move: Move) {
    this.face.feel(moods[move]);
    if (prefersReduced()) return;
    switch (move) {
      case "peek":
        this.face.tilt.t = 28;
        this.face.look(0.8, 1);
        this.face.kick(-4);
        break;
      case "nod":
        this.face.tilt.t = -18;
        this.face.kick(6);
        this.cue("nod", 0.22, () => (this.face.tilt.t = 12));
        break;
      case "double":
        this.face.kick(7);
        this.cue("again", 0.22, () => this.face.kick(5));
        break;
      case "flip":
        this.tilt.d = 32;
        break;
      case "spin":
        this.tilt.d = -43;
        this.face.shake = 1.4;
        break;
      case "duck":
        this.conceal.t = 0.65;
        this.face.tilt.t = -15;
        break;
      case "sigh":
        this.face.squash.t = 0.22;
        this.cue("exhale", 0.5, () => (this.face.squash.t = 0));
        break;
    }
  }

  private releaseFloor() {
    if (this.previous) this.previous.style.removeProperty("translate");
    this.previous = undefined;
    snapSpring(this.dip, 0);
  }
  private reset(keepSpeech = false) {
    this.drop();
    if (!keepSpeech) this.silence();
    this.flung = undefined;
    this.trip = undefined;
    this.vx = this.vy = 0;
    if (this.balance) {
      this.balance.disconnect();
      this.balance = undefined;
      this.tilt.v = Math.atan2(Math.sin(this.twist), Math.cos(this.twist));
      this.twist = 0;
    }
    snapSpring(this.stride, 0);
    this.sleeping = false;
    this.panel.hidden = true;
    this.face.shake = this.tilt.t = this.face.tilt.t = this.conceal.t = this.face.squash.t = 0;
    this.face.feel("normal");
    this.root.removeAttribute("data-asleep");
    this.root.setAttribute("aria-expanded", "false");
  }
  private go(
    p: Ledge,
    options: {
      keepSpeech?: boolean;
      flip?: boolean;
      roll?: boolean;
      mode?: Transport;
      lift?: number;
      end?: () => void;
      duration?: number;
    } = {},
  ) {
    if (!p || this.grabbed) return;
    if (!this.visible(p)) {
      const safe = this.closest(p.x, p.y);
      if (!safe) return;
      p = safe;
    }
    const air = !!this.trip || !!this.flung;
    this.reset(options.keepSpeech);
    this.releaseFloor();
    this.here = { ...p };
    this.scale.t = this.size(p);
    const mode = prefersReduced() ? "hop" : (options.mode ?? "hop");
    const offscreen = this.y < this.top + 42 || this.y > this.top + this.height;
    this.y = clamp(this.y, this.top + 52, this.top + this.height - 17);
    if (mode !== "hop") {
      const [, line, alternate] = flights[mode];
      if (!options.keepSpeech) this.say(pickNextVariant(mode, [line, alternate]));
      this.face.feel("determined");
      const left = p.x > this.width / 2;
      if (mode === "web" && offscreen) this.x = this.width * (left ? 0.16 : 0.84);
      if (mode === "parachute" || mode === "bungee" || mode === "rocket") {
        this.y = mode === "rocket" ? this.top + this.height + 46 : this.top - 6;
        this.x = p.x;
        this.face.feel(mode === "rocket" ? "strain" : mode === "bungee" ? "dazed" : "shock");
      } else if (mode === "paper-plane") {
        this.x = left ? -48 : this.width + 48;
        this.y = Math.max(this.top + 92, p.y - 115);
      } else if (mode === "skateboard") {
        if (offscreen || Math.abs(this.x - p.x) < 96) {
          this.x = left ? -42 : this.width + 42;
          this.y = Math.min(p.y + 38, this.top + this.height - 24);
        }
      } else if (mode === "portal") {
        if (offscreen) {
          this.x = this.width * (left ? 0.2 : 0.8);
          this.y = this.top + this.height * 0.32;
        } else if (Math.hypot(p.x - this.x, p.y - this.y) < 86) {
          this.here.x = Math.abs(this.x - p.left) > Math.abs(this.x - p.right) ? p.left : p.right;
        }
      }
    }
    this.tilt.v += this.twist % (Math.PI * 2);
    this.twist = 0;
    const distance = Math.hypot(p.x - this.x, p.y - this.y);
    const roll = !!options.roll && Math.abs(this.y - p.y) < 1;
    const duration = options.duration ?? (mode === "hop" ? clamp(0.29 + distance * 0.00044, 0.32, 0.69) : flights[mode][0]);
    const clearance = Math.max(0, Math.min(p.y, this.y) - this.top - 55);
    const lift = roll ? 0 : Math.min(clearance, options.lift ?? clamp(distance * 0.18, 26, 112));
    this.trip = {
      mode,
      web: mode === "web" ? webSwing({ x: this.x, y: this.y }, this.here, this.top, this.width, this.height) : undefined,
      x: this.x,
      y: this.y,
      time: air || roll || options.mode ? 0 : -0.104,
      lift,
      duration,
      spin: options.flip ? Math.PI * 2 * (p.x >= this.x ? 1 : -1) : 0,
      roll,
      end: options.end ?? noAction,
    };
    this.face.look((p.x - this.x) / 86, -0.5);
    if (mode === "hop") {
      this.face.squash.t = roll || air ? 0 : 0.25;
      this.face.feel(roll ? "determined" : "alert");
    }
    this.wake();
  }

  protected busy() {
    return !!this.trip || !!this.flung;
  }
  protected step(dt: number) {
    if (this.flung) return this.bounce(dt);
    const t = this.trip;
    if (this.balance) {
      const x = mix(this.here.left, this.here.right, clamp(this.stride.v));
      this.twist += (x - this.x) / 18.5;
      this.here.x = this.x = x;
      this.face.look(0, 1);
      if (this.stride.t === 1 && Math.abs(this.stride.v - 1) < 0.001) {
        this.balance.disconnect();
        this.balance = undefined;
        this.tilt.v = Math.atan2(Math.sin(this.twist), Math.cos(this.twist));
        this.twist = 0;
        this.face.feel("joy");
        this.cue("rest", 0.45, () => this.face.feel("normal"));
      }
      return;
    }
    if (!t || this.grabbed) {
      if (this.pointer && !this.sleeping && this.face.mood === "normal" && !this.grip && this.time > this.idle) {
        this.face.lookAt(this.pointer);
      }
      return;
    }
    t.time += dt;
    if (t.time < 0 && !this.quiet) return;
    const u = this.quiet ? 1 : clamp(t.time / t.duration);
    const v = ease(u);
    const fromX = this.x;
    if (t.web) {
      t.web.sample(this, u);
      this.twist = Math.atan2(t.web.anchor.x - this.x, this.y - t.web.anchor.y) * 0.6;
    } else if (t.mode === "parachute") {
      // Drop quickly until the canopy fills, then drift at terminal speed.
      const sway = Math.sin(u * 3 * Math.PI) * (1 - u);
      this.x = mix(t.x, this.here.x, v) + sway * Math.min(84, this.width * 0.16);
      this.y = mix(t.y, this.here.y, u + 0.18 * (1 - (1 - u) ** 6 - u));
      this.twist = sway * 0.38;
    } else if (t.mode === "rocket") {
      this.x = mix(t.x, this.here.x, v);
      this.y = mix(t.y, this.here.y, v) - Math.sin(Math.PI * u) * 65;
    } else if (t.mode !== "hop") {
      sampleStunt(this.frame, t.mode, t, this.here, this.top, u);
      this.x = this.frame.x;
      this.y = this.frame.y;
      this.twist = this.frame.twist;
    } else {
      const rise = Math.max(0, t.y - this.here.y);
      const fall = Math.max(0, this.here.y - t.y);
      const arc = (Math.sqrt(rise + t.lift) + Math.sqrt(fall + t.lift)) ** 2;
      this.x = mix(t.x, this.here.x, v);
      this.y = mix(t.y, this.here.y, u) - arc * u * (1 - u);
      this.twist = t.roll ? (this.x - t.x) / 18.5 : t.spin * v;
    }
    if (t.mode !== "hop" && u > (t.mode === "bungee" ? 0.57 : 0.35) && this.face.mood !== "joy") this.face.feel("joy");
    if (t.mode !== "paper-plane" && t.mode !== "skateboard") this.x = clamp(this.x, 22, this.width - 22);
    this.face.squash.t = t.roll ? 0.035 : -0.115 * Math.sin(u * Math.PI);
    this.face.look((this.x - fromX) / dt / 640, u * 1.6 - 0.6);
    if (u < 1) return;
    this.x = this.here.x;
    this.y = this.here.y;
    this.trip = undefined;
    this.tilt.v += this.twist % (Math.PI * 2);
    if (this.tilt.v > Math.PI) this.tilt.v -= Math.PI * 2;
    if (this.tilt.v < -Math.PI) this.tilt.v += Math.PI * 2;
    this.twist = 0;
    if (!this.quiet) {
      this.face.kick(t.roll ? 2 : 7);
      if (this.here.id !== "period") {
        this.previous = this.here.el;
        this.dip.d = 78;
      }
    }
    this.face.feel("normal");
    this.face.look(0, 0.8);
    this.idle = this.time + 0.55;
    t.end();
  }

  private recover = () => {
    const ledge = this.closest(this.x, this.y);
    if (ledge) this.go(ledge, { duration: 0.49, lift: 34 });
    else this.reset();
  };

  private bounce(dt: number) {
    const flight = this.flung!;
    const floor = this.top + this.height;
    const radius = this.scale.v * 24;
    const ceiling = this.top + 2 * radius + 8;
    if (this.quiet) return this.recover();
    if (flight.resting) {
      this.y = floor;
      return;
    }

    flight.time += dt;
    this.x += this.vx * dt;
    this.y += (this.vy + 0.5 * gravity * dt) * dt;
    this.vy += gravity * dt;
    this.twist += (this.vx / 82 + flight.spin) * dt;
    this.face.look(this.vx / 900, this.vy / 900);
    this.face.squash.t = clamp((Math.abs(this.vx) - Math.abs(this.vy)) / 11000, -0.12, 0.12);
    let impact = 0;
    if (this.x < radius || this.x > this.width - radius) {
      this.x = clamp(this.x, radius, this.width - radius);
      impact = Math.abs(this.vx);
      this.vx *= -0.72;
      this.face.kick(-Math.min(10, impact / 115));
    }
    if (this.y < ceiling || this.y >= floor) {
      const grounded = this.y >= floor;
      this.y = grounded ? floor : ceiling;
      impact = Math.abs(this.vy);
      this.vy *= -flight.rebound;
      this.face.kick(Math.min(10, impact / 135));
      if (grounded) {
        this.vx *= 0.7;
        if (Math.abs(this.vy) < 90) {
          this.vy = 0;
        }
        if (Math.hypot(this.vx, this.vy) < (flight.time > 1.6 ? 450 : 90)) {
          this.vx = this.vy = 0;
          flight.resting = true;
          this.tilt.v = Math.atan2(Math.sin(this.twist), Math.cos(this.twist));
          this.twist = this.face.squash.t = 0;
          this.face.feel("dazed");
          this.cue("breath", 0.27, () => this.face.feel("normal"));
          this.cue("recover", 0.44, this.recover);
          return;
        }
      }
    }
    if (impact > 220) {
      flight.hits++;
      this.face.feel(flight.hits % 2 ? "dazed" : "joy");
      if (flight.hits === 1) this.say(flight.line);
    }
  }

  private drawGear(t: Trip) {
    const u = clamp(t.time / t.duration);
    if (t.web) {
      const length = smoothstep(0, 0.12, u) * (1 - smoothstep(0.68, 0.75, u));
      const x = 24 + ((t.web.anchor.x - this.x) * length) / this.scale.v;
      const y = 24 + ((t.web.anchor.y - this.y + this.scale.v * 24) * length) / this.scale.v;
      const thread = this.part("thread");
      thread.setAttribute("x2", String(x));
      thread.setAttribute("y2", String(y));
      this.part("anchor").setAttribute("transform", `translate(${x} ${y})`);
    } else if (t.mode === "parachute") {
      const open = smoothstep(0.02, 0.21, u) * (1 - smoothstep(0.89, 1, u));
      this.part("parachute").setAttribute("transform",
        `translate(24 12) rotate(${-this.twist * 42}) scale(${open}) translate(-24 -12)`);
    } else if (t.mode === "portal") {
      const ring = (name: string, x: number, y: number, size: number) => {
        const dx = 24 + (x - this.x) / this.scale.v;
        const dy = 48 + (y - this.y) / this.scale.v;
        this.part(name).style.transform = `translate3d(${dx}px,${dy}px,0) scale(${size})`;
      };
      ring("entrance", t.x, t.y + 8, smoothstep(0, 0.17, u) * (1 - smoothstep(0.43, 0.65, u)));
      ring("exit", this.here.x, this.here.y - Math.min(Math.max(0, this.here.y - this.top - 54) * 0.45, 52),
        smoothstep(0.21, 0.44, u) * (1 - smoothstep(0.74, 0.97, u)));
      this.part("rider").style.transform = `scale(${this.frame.size})`;
    } else if (t.mode === "bungee") {
      this.part("bungee").style.opacity = String(this.frame.opacity);
      const length = Math.max(0, -this.frame.gearY / this.scale.v - 42) * this.frame.opacity;
      this.part("cord").style.transform = `translate3d(24px,3px,0) scaleY(${length})`;
    } else if (t.mode === "skateboard" || t.mode === "paper-plane") {
      const gear = this.part(t.mode);
      const { gearX, gearY, bank, opacity } = this.frame;
      const dir = this.here.x >= t.x ? 1 : -1;
      gear.style.transform = `translate3d(${24 + gearX / this.scale.v}px,${48 + gearY / this.scale.v}px,0) scaleX(${dir}) rotate(${bank}deg)`;
      gear.style.opacity = String(opacity);
    } else {
      const power = smoothstep(0, 0.08, u) * (1 - smoothstep(0.62, 0.84, u));
      const puff = (u * 6) % 1;
      this.part("rocket").style.opacity = String(power);
      this.part("flame").setAttribute("transform", `translate(0 44) scale(1 ${1 + Math.sin(u * 90) * 0.15}) translate(0 -44)`);
      this.part("puffs").setAttribute("transform", `translate(0 ${puff * 30})`);
      this.part("puffs").style.opacity = String((1 - puff) * 0.6);
    }
  }

  private silence() {
    clearTimeout(this.fade);
    delete this.speech.dataset.visible;
    this.speech.inert = true;
  }
  private say(text: string, intro = false) {
    clearTimeout(this.fade);
    this.line.textContent = text;
    this.speech.dataset.kind = intro ? "intro" : "line";
    this.speech.dataset.visible = "true";
    this.speech.inert = !intro;
    this.placeSpeech();
    this.fade = window.setTimeout(() => {
      if (!this.speech.matches(":focus-within")) this.silence();
    }, intro ? 3800 : 3300);
  }
  private placeSpeech() {
    // Use cached map geometry. No layout reads while the character moves.
    const hero = this.speech.dataset.kind === "intro" || (this.here.id === "period" && !this.trip && !this.flung);
    const room = Math.min(this.width * 0.4, 178) + 38;
    const left = this.x > this.width - room || (this.x >= room && this.here.x > this.width / 2);
    const side = hero ? "above" : left ? "left" : "right";
    if (this.speech.dataset.side !== side) this.speech.dataset.side = side;
    const x = hero ? Math.min(this.width - 16, this.x + 46) : this.x + (left ? -31 : 31);
    const y = hero ? this.titleTop - 10 : this.y - this.scale.v * 24;
    this.speech.style.transform = `translate3d(${x}px,${y}px,0) translate(${hero || left ? "-100%" : "0"},${hero ? "-100%" : "-50%"})`;
  }

  protected draw() {
    if (!this.here) return;
    const p = this.here;
    const moving = !!this.trip || this.grabbed || !!this.flung;
    const state = this.flung ? (this.flung.resting ? "dazed" : "flung") :
      this.grabbed ? "drag" : this.trip?.mode ?? "idle";
    if (this.root.dataset.state !== state) {
      if (this.root.dataset.state === "portal") this.part("rider").style.transform = "";
      this.root.dataset.state = state;
    }
    if (this.trip && this.trip.mode !== "hop") this.drawGear(this.trip);
    if (this.speech.dataset.visible) this.placeSpeech();
    const scale = this.scale.v;
    const bottom = this.y + this.dip.v;
    if (this.previous) {
      if (Math.abs(this.dip.v) < 0.001 && Math.abs(this.dip.d) < 0.02) this.releaseFloor();
      else this.previous.style.translate = "0 " + this.dip.v + "px";
    }
    this.root.style.transform = "translate3d(" + (this.x - 24) + "px," + (bottom - 48) + "px,0) scale(" + scale + ")";
    // Spin the face inside the compressed outline. Rotating the entire
    // ellipse would lift its feet on every quarter turn of a roll.
    const base = this.face.tilt.v;
    this.face.tilt.v += ((this.twist + this.tilt.v) * 180) / Math.PI;
    const hide = clamp(this.conceal.v);
    this.part("mask").style.clipPath = hide > 0.001 ? "inset(-30% -50% " + hide * 100 + "%)" : "";
    this.part("mask").style.transform = hide > 0.001 ? "translateY(" + hide * 100 + "%)" : "";
    const at = moving && !this.trip?.roll ? "moving" : p.id;
    if (this.root.dataset.at !== at) this.root.dataset.at = at;
    this.face.draw();
    this.face.tilt.v = base;
  }

  private react(action: string) {
    const p = this.here;
    const card = p.el.closest("article") ?? p.el;
    const state = card.querySelector<HTMLElement>(".tm-notice")?.dataset.tone ??
      card.querySelector<HTMLElement>(".tm-search .tm-field")?.dataset.status ?? "";
    const exchange = exchangeFor(action, state);
    const call = exchange?.[1] ?? card.dataset.call;
    const whisper = card.querySelector(".exchange");
    if (exchange && whisper) whisper.textContent = exchange[2];
    if (call) {
      this.say(call);
      clearTimeout(this.timer);
      if (card.classList.contains("talking")) {
        for (const animation of card.querySelector(".exchange")?.getAnimations() ?? []) animation.currentTime = 0;
      } else {
        document.querySelector(".talking")?.classList.remove("talking");
        card.classList.add("talking");
      }
      this.timer = window.setTimeout(() => card.classList.remove("talking"), 2350);
    }
    this.calm();
    if (prefersReduced()) return;
    const move = exchange?.[0];
    if (move) this.root.dataset.reaction = move;
    const end = () => this.calm();
    const hop = (lift: number, flip = false, done = end) => {
      this.go(p, { lift, flip, duration: flip ? 0.58 : 0.3, end: done, keepSpeech: true });
      if (move) this.face.feel(moods[move]);
    };
    this.cue("reply", 0.1, () => {
      const mid = (p.left + p.right) / 2;
      const edge = this.x >= mid ? p.left : p.right;
      switch (move) {
        case "roll":
        case "dodge": {
          let x = edge;
          if (action === "switch") {
            const on = card.querySelector('[role="switch"]')?.getAttribute("aria-checked") === "true";
            x = clamp(mid + (on ? 54 : -54), p.left, p.right);
          } else if (action === "tabs") {
            const tabs = [...card.querySelectorAll('[role="tab"]')];
            const index = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
            if (index >= 0) x = mix(p.left, p.right, (index + 0.5) / tabs.length);
          }
          if (Math.abs(x - this.x) < 12) x = mid;
          this.go({ ...p, x }, { roll: move === "roll", lift: 23, duration: 0.44, end, keepSpeech: true });
          this.face.feel(moods[move]);
          if (move === "dodge") this.face.shake = 2;
          return;
        }
        case "flip": return hop(66, true);
        case "double": return hop(32, false, () => hop(17));
        case "portal":
          this.go({ ...p, x: edge }, { mode: "portal", duration: 0.84, keepSpeech: true, end });
          this.face.feel(moods.portal);
          return;
        case "peek":
          this.go({ ...p, x: edge }, { roll: true, duration: 0.32, keepSpeech: true, end: () => {
            this.pose("peek");
            this.cue("rest", 0.82, end);
          } });
          this.face.feel(moods.peek);
          return;
        case "balance": {
          this.face.feel(moods.balance);
          const meter = card.querySelector('[role="progressbar"]');
          if (meter && card.querySelector(".repeat:disabled")) {
            // Follow the control's actual progress, even when browser timers slow down.
            snapSpring(this.stride, (this.x - p.left) / (p.right - p.left));
            const track = () => {
              this.stride.t = Number(meter.getAttribute("aria-valuenow")) / 100;
              this.wake();
            };
            this.balance = new MutationObserver(track);
            this.balance.observe(meter, { attributeFilter: ["aria-valuenow"] });
            track();
          } else this.face.tilt.t = 19;
          break;
        }
        case undefined:
          if (action === "rising-text") hop(75);
          else if (action === "status-badge") {
            this.face.feel(card.textContent?.includes("Offline") ? "sleep" : "joy");
            this.face.kick(5);
          } else if (action === "password-field") {
            this.face.feel("sleep");
            this.face.tilt.t = -18;
            this.cue("peek", 0.66, () => this.face.feel("wink"));
          } else if (action === "empty-state") {
            this.face.feel("sad");
            this.cue("hug", 0.5, () => hop(18));
          } else if (action === "text-field") this.pose("peek");
          else {
            this.face.feel(call ? "joy" : "normal");
            this.face.tilt.t = 11;
          }
          break;
        default:
          this.pose(move);
      }
    });
    this.cue("calm", 1.45, end);
  }

  private nap = () => {
    if (this.sleeping || this.grabbed || this.flung || this.parked || !this.panel.hidden || this.speech.matches(":focus-within")) return;
    const bed = this.map.find((p) => p.id === "bed" && this.visible(p, 36));
    const target =
      bed ?? (this.visible(this.here, 36) ? this.here : this.closest(this.x, this.top + this.height / 2));
    if (!target) return;
    this.reset();
    this.face.feel("drowsy");
    this.face.squash.t = -0.09;
    this.cue("yawn", 0.52, () =>
      this.go(target, {
        lift: 40,
        end: () => {
          this.sleeping = true;
          this.root.dataset.asleep = target.id === "bed" ? "bed" : "travel";
          this.face.feel("sleep");
          this.face.squash.t = 0.15;
          this.face.tilt.t = -8;
        },
      }),
    );
  };
  private rest = 0;
  private activity = () => {
    clearTimeout(this.rest);
    if (this.sleeping && !this.parked) {
      this.reset();
      this.face.kick(4);
      this.wake();
    }
    this.rest = window.setTimeout(this.nap, 10000);
  };
  private scroll = () => {
    const before = this.top;
    this.updateViewport();
    this.activity();
    if (before === this.top || this.grabbed || this.flung || this.parked) return;
    if (!this.catchUp) {
      this.origin = before;
      this.drop("hello", "awake", "look");
      this.silence();
      this.panel.hidden = true;
      this.root.setAttribute("aria-expanded", "false");
    }
    this.cancelCatchUp();
    if (prefersReduced()) this.follow(this.top - this.origin);
    else this.catchUp = window.setTimeout(() => {
      this.catchUp = 0;
      this.follow(this.top - this.origin);
    }, 280);
  };
  private choose = (action: string, el?: HTMLElement) => {
    this.cancelCatchUp();
    this.reset();
    this.activity();
    this.siblingX = undefined;
    if (this.parked) {
      this.parked = false;
      this.free();
    }
    const p = this.map.find((p) => p.id === "living" && this.visible(p));
    const another = () => this.closest(this.width - this.x, this.top + this.height * 0.61, this.here.id);
    if (action === "surprise") {
      const last = this.recent.at(-1);
      action = pickNextVariant("surprise", stunts, last === "hop" ? undefined : last);
    }
    if (stunts.includes(action as Stunt)) {
      const target = this.closest(this.width - this.x, this.top + this.height * (action === "rocket" ? 0.28 : 0.67));
      if (target) this.travel(target, action as Stunt);
      return;
    }
    if (action === "toss") {
      this.face.feel("wink");
      this.say("Drag me. Let go fast!");
      this.wake();
      return;
    }
    if (action === "sleep") return this.nap();
    if (action === "show") {
      const living = this.map.find((l) => l.id === "living")!;
      if (!p) living.el.scrollIntoView({ block: "center", behavior: prefersReduced() ? "instant" : "smooth" });
      const show = () =>
        this.go(living, {
          end: () => {
            living.el.querySelector<HTMLButtonElement>('[role="switch"]')?.click();
          },
        });
      if (p) show();
      else window.setTimeout(show, 650);
      return;
    }
    if (action === "spring") {
      const board = this.map.find((l) => l.el.parentElement === el)!;
      this.go(board, {
        end: () => {
          if (!prefersReduced())
            board.el.parentElement?.animate(
              [
                { transform: "scaleY(1)" },
                { transform: "scaleY(.45)" },
                { transform: "scaleY(1.4)" },
                { transform: "scaleY(1)" },
              ],
              { duration: 440, easing: "ease-out" },
            );
          const to =
            this.map.filter((l) => l.y > board.y + 50 && this.visible(l)).sort((a, b) => a.y - b.y)[0] ?? another();
          if (to)
            this.cue("bounce", 0.13, () =>
              this.go(to, { flip: true, lift: clamp(board.y - this.top - 68, 0, 205), duration: 0.78 }),
            );
        },
      });
    } else if (action === "hide") {
      const edge = this.map.find((l) => l.el.tagName === "ARTICLE" && this.visible(l)) ?? another() ?? this.here;
      this.go(
        { ...edge, x: edge.right },
        {
          end: () => {
            this.face.tilt.t = 32;
            this.face.look(1, 1);
            this.cue("hide", 0.48, () => (this.conceal.t = 0.94));
            this.cue("look", 1.43, () => {
              this.conceal.t = 0.36;
              this.face.feel("wink");
            });
            this.cue("found", 2.36, () => this.go(this.here, { lift: 54, flip: true }));
          },
        },
      );
    } else {
      this.go(another() ?? this.here, {
        flip: true,
        lift: 90,
        end: () => {
          this.go(this.here, {
            lift: 29,
            duration: 0.32,
            end: () => {
              const to = another();
              if (to) this.cue("last", 0.15, () => this.go(to, { flip: true, lift: 74 }));
            },
          });
        },
      });
    }
  };

  private click = (e: Event) => {
    const el = e.target as Element;
    const play = el.closest<HTMLElement>("[data-play]");
    if (play) return this.choose(play.dataset.play!, play);
    if (this.root.contains(el)) return;
    if (!this.panel.hidden) {
      this.reset();
      this.wake();
    }
    if (this.parked || this.flung || el.closest('a[href^="#"]')) return;
    const host = el.closest<HTMLElement>("[data-ledge]");
    const owner = el.closest("article");
    // A label forwards its click to its input. React once per user action.
    if (el.closest(".tm-checkbox") && !el.matches("input")) return;
    if (el.matches('input[type="file"]')) return;
    if (owner?.id === "search-field" && el.closest('[aria-pressed]')) return;
    const top = this.map.find((l) => l.el === owner);
    const p =
      top && this.visible(top)
        ? top
        : (this.map.find((l) => l.el === host && this.visible(l)) ??
          this.map.find((l) => owner?.contains(l.el) && this.visible(l)));
    if (!p || p.id === "period") return;
    this.cancelCatchUp();
    // Position the whisper once per interaction, outside the simulation.
    const sample = owner?.querySelector(".sample");
    const control = el.closest(".tm") ?? sample?.querySelector(".tm, .primary");
    const face = control?.querySelector(".tm-ink")?.getBoundingClientRect();
    this.siblingX = face?.width ? face.left + face.width / 2 : undefined;
    const whisper = sample?.querySelector<HTMLElement>(".exchange");
    if (sample && control && whisper) {
      const box = sample.getBoundingClientRect();
      const bounds = control.getBoundingClientRect();
      const x = (this.siblingX ?? bounds.left + bounds.width / 2) - box.left;
      whisper.style.left = clamp(x, 82, box.width - 82) + "px";
      whisper.style.top = Math.max(2, bounds.top - box.top - 26) + "px";
    }
    this.activity();
    const action = p.id === "living" ? (el.closest('[role="switch"]') ? "switch" : "action-button") : owner?.id || p.id;
    if (this.here.el === p.el) {
      if (this.trip) {
        this.x = this.here.x;
        this.y = this.here.y;
        this.twist = 0;
      }
      this.reset();
      this.face.kick(4);
      this.react(action);
      this.wake();
    } else this.go(owner?.id === "progress" && el.closest(".repeat") ? { ...p, x: p.left } : p,
      { end: () => this.react(action) });
  };

  private open = () => {
    if (this.trip || this.flung || this.grabbed) return;
    const closing = !this.panel.hidden;
    this.reset();
    const [pose, line] = pickNextVariant("poke", [
      ["nod", "That tickles."], ["double", "Poke received!"], ["peek", "You rang?"], ["spin", "My head’s spinning!"],
    ] as const);
    this.pose(pose);
    this.cue("rest", 0.75, () => this.calm());
    if (closing) {
      this.say(line);
      return;
    }
    this.panel.querySelector(".poke-line")!.textContent = line;
    this.root.setAttribute("aria-expanded", "true");
    this.panel.hidden = false;
    const beside = this.width - this.x > 332;
    const left = beside ? this.x + 44 : this.x - 96;
    const top = beside ? this.y - 126 : this.y - this.top > 344 ? this.y - 342 : this.y + 14;
    this.panel.style.left = clamp(left, 12, this.width - 300) + "px";
    this.panel.style.top = clamp(top, this.top + 8, this.top + this.height - 308) + "px";
    this.panel.querySelector("button")?.focus({ preventScroll: true });
    this.wake();
  };
  private down = (e: PointerEvent) => {
    if (e.button || !e.isPrimary) return;
    this.updateViewport();
    this.cancelCatchUp();
    this.root.setPointerCapture(e.pointerId);
    this.grip = { x: e.pageX, y: e.pageY, t: e.timeStamp, dx: this.x - e.pageX, dy: this.y - e.pageY };
  };
  private move = (e: PointerEvent) => {
    const g = this.grip;
    if (!g) return;
    if (!this.grabbed && Math.hypot(e.pageX - g.x, e.pageY - g.y) < 5) return;
    if (!this.grabbed) {
      this.reset();
      this.releaseFloor();
      this.grabbed = true;
      this.face.feel("shock");
      if (this.parked) {
        this.parked = false;
        this.free();
      }
    }
    const dt = Math.max(0.008, (e.timeStamp - g.t) / 1000);
    this.vx = clamp((e.pageX - g.x) / dt, -1300, 1300);
    this.vy = clamp((e.pageY - g.y) / dt, -1300, 1300);
    Object.assign(g, { x: e.pageX, y: e.pageY, t: e.timeStamp });
    this.x = clamp(g.x + g.dx, 26, this.width - 26);
    this.y = clamp(g.y + g.dy, this.top + 56, this.top + this.height - 22);
    this.face.look(this.vx / 700, this.vy / 700);
    this.wake();
  };
  private up = (e: PointerEvent) => {
    const g = this.grip;
    this.grip = undefined;
    if (!g) return;
    if (!this.grabbed) {
      if (e.type !== "pointercancel") this.open();
      return;
    }
    this.grabbed = false;
    if (e.timeStamp - g.t > 80) this.vx = this.vy = 0;
    if (e.type !== "pointercancel" && !prefersReduced() && Math.hypot(this.vx, this.vy) > 150) {
      const [spin, rebound, mood, launch, line] = pickNextVariant("toss", [
        [0, 0.7, "joy", "Wheee!", "240 Hz whiplash!"],
        [-11, 0.57, "shock", "Wrong way!", "I meant to do that."],
        [15, 0.78, "wink", "Watch this!", "Extra springs!"],
      ] as const);
      this.flung = { time: 0, resting: false, hits: 0, spin, rebound, line };
      this.face.feel(mood);
      this.say(launch);
      this.wake();
    } else {
      const p = this.closest(this.x, this.y);
      if (p) this.go(p);
    }
  };
  private keys = (e: KeyboardEvent) => {
    if (e.key === "Escape" && (!this.panel.hidden || this.speech.matches(":focus-within"))) {
      this.reset();
      this.wake();
      this.root.focus({ preventScroll: true });
    }
  };
  private keyboard = (e: MouseEvent) => {
    if (!e.detail) this.open();
  };

  override mount(root: HTMLElement) {
    this.face.shadow = false;
    this.face.feel("sleep");
    this.panel = document.querySelector(".dialogue")!;
    this.speech = document.querySelector(".greeting")!;
    this.line = this.speech.querySelector("span")!;
    this.silence();
    this.measure();
    const stop = super.mount(root);
    if (this.here.id === "period") {
      this.cue("awake", 0.26, () => {
        this.face.feel("alert");
        this.face.kick(-4);
      });
      this.cue("hello", 0.57, () => {
        this.face.feel("joy");
        this.say("Hi, I’m Ink!", true);
      });
      this.cue("look", 1.83, () => this.face.feel("normal"));
    } else this.face.feel("normal");
    const observer = new ResizeObserver(this.measure);
    observer.observe(document.querySelector("main")!);
    const mutations = new MutationObserver(this.measure);
    mutations.observe(document.querySelector(".gallery")!, { childList: true });
    const controller = new AbortController();
    const { signal } = controller;
    this.speech.addEventListener("focusout", (e) => {
      if (this.speech.dataset.kind === "intro" && !this.speech.contains(e.relatedTarget as Node)) this.silence();
    }, { signal });
    window.addEventListener("resize", this.measure, { signal });
    window.visualViewport?.addEventListener("resize", this.measure, { signal });
    window.addEventListener("scroll", this.scroll, { passive: true, signal });
    window.addEventListener("pointerdown", this.activity, { signal });
    window.addEventListener("keydown", this.keys, { signal });
    window.addEventListener("click", this.click, { signal });
    window.addEventListener("drop", this.click, { signal });
    window.addEventListener("search-settled", this.click, { signal });
    root.addEventListener("click", this.keyboard, { signal });
    root.addEventListener("pointerdown", this.down, { signal });
    root.addEventListener("pointermove", this.move, { signal });
    root.addEventListener("pointerup", this.up, { signal });
    root.addEventListener("pointercancel", this.up, { signal });
    document.fonts.addEventListener("loadingdone", this.measure, { signal });
    document.fonts.ready.then(() => {
      if (!signal.aborted) this.measure();
    });
    this.activity();
    return () => {
      this.balance?.disconnect();
      controller.abort();
      observer.disconnect();
      mutations.disconnect();
      this.cancelCatchUp();
      this.silence();
      clearTimeout(this.rest);
      clearTimeout(this.timer);
      stop();
    };
  }
  park(value: boolean) {
    this.parked = value;
    if (value) {
      this.cancelCatchUp();
      this.reset();
      this.twist = 0;
      this.x = this.here.x;
      this.y = this.here.y;
      this.wake();
    } else {
      this.follow(0);
      this.activity();
    }
  }
}

export function Companion({ parked, park }: { parked: boolean; park: (v: boolean) => void }) {
  const [ref, scene] = useScene<HTMLButtonElement, Traveler>(() => new Traveler());

  useLayoutEffect(() => {
    scene.free = () => park(false);
    scene.park(parked);
  }, [scene, parked, park]);
  return (
    <>
      <button id="ink" ref={ref} aria-label="Play with Ink" aria-controls="play" title="Talk to Ink or drag to throw">
        <span className="doze" aria-hidden="true">
          z z Z
        </span>
        <span className="travel-bed">
          <Bed />
        </span>
        <span data-p="mask">
          <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
            <FlightGear />
            <g data-p="rider"><InkShape name="actor" /></g>
          </svg>
        </span>
      </button>
      <div className="greeting">
        <span />
        <div className="chips">
          <button data-play="web">Show me a trick</button>
          <button data-play="hide">Hide &amp; seek</button>
          <button data-play="toss">Toss me!</button>
        </div>
      </div>
      <div id="play" className="dialogue" role="group" aria-label="Play with Ink" hidden>
        <span className="poke-line" />
        <button data-play="surprise">Surprise me</button>
        <button data-play="show">Show me</button>
        <button data-play="hide">Hide &amp; seek</button>
        <button data-play="jump">Jump around</button>
        <button data-play="web">Web swing</button>
        <button data-play="parachute">Parachute drop</button>
        <button data-play="rocket">Use jetpack</button>
        <button data-play="portal">Portal</button>
        <button data-play="paper-plane">Paper plane</button>
        <button data-play="bungee">Bungee drop</button>
        <button data-play="skateboard">Skateboard</button>
        <button data-play="sleep">Put Ink to sleep</button>
      </div>
    </>
  );
}
