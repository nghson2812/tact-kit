import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, tune, useScene, type Size, type Spring } from "./scene.ts";

const EDGE = 4;
const R = 22;
const PAD = 18;
/** The extra space in the chosen tab for his face. */
const FACE = 33;

/** What he thinks of the word that he swallowed. */
const TASTES = ["yum", "hiccup", "sour", "spicy", "stuffed", "dizzy", "wink", "doubt"] as const;
/** How he gets there. */
const WAYS = ["stretch", "sling", "roll"] as const;
/** Every choice comes once before one comes again, and never twice in a row. */
function shuffled<T>(all: readonly T[]) {
  let bag: T[] = [];
  let last: T | undefined;
  return () => {
    if (!bag.length) {
      bag = [...all].sort(() => Math.random() - 0.5);
      if (bag.at(-1) === last) bag.reverse();
    }
    return (last = bag.pop()!);
  };
}

/** Ink is the chosen tab. He goes to the next one and swallows the word. It tastes different each time. */
class TabsScene extends Scene {
  ink = new Ink(this, "ink", 0, 26, 20);
  private from = this.spring(0, 300, 26);
  private to = this.spring(0, 300, 26);
  private bulge = this.spring(0, 420, 14);
  private grow: Spring[] = [];
  private words: number[] = [];
  private gulped = true;
  private resting = true;
  private readonly taste = shuffled(TASTES);
  private readonly way = shuffled(WAYS);

  constructor(private chosen: number, count: number) {
    super();
    this.grow = Array.from({ length: count }, (_, i) => this.spring(i === chosen ? 1 : 0, 230, 24));
    this.ink.grounded = false;
    // He is the tab himself, so he has no shadow.
    this.ink.shadowY = -200;
  }
  protected override layout() {
    this.words = [...this.root.querySelectorAll<HTMLElement>("[role=tab] > span")].map((word) => word.offsetWidth / this.s);
    const [from, to] = this.place(this.chosen);
    this.from.t = from;
    this.to.t = to;
  }
  /** Where a tab is when everything has settled. */
  private place(index: number) {
    let x = EDGE;
    for (let i = 0; i < index; i++) x += this.words[i]! + 2 * PAD;
    return [x, x + this.words[index]! + 2 * PAD + FACE] as const;
  }

  choose(index: number) {
    if (index === this.chosen || index < 0) return;
    const right = index > this.chosen;
    this.chosen = index;
    this.gulped = false;
    this.drop();
    const { ink } = this;
    const [from, to] = this.place(index);
    // In the middle of a trip he always stretches, so his speed and shape stay.
    const way = this.resting && !this.quiet ? this.way() : "stretch";
    this.resting = false;
    this.root.dataset["way"] = way;
    const go = (lead: number, pull: number) => {
      // The side that leads is quick. The other side has to be pulled along.
      tune(this.from, from, right ? pull : lead, right ? 2 * Math.sqrt(pull) * 0.71 : 2 * Math.sqrt(lead) * 0.69);
      tune(this.to, to, right ? lead : pull, right ? 2 * Math.sqrt(lead) * 0.69 : 2 * Math.sqrt(pull) * 0.71);
    };
    ink.shake = 0;
    ink.tilt.t = 0;
    if (way === "stretch") go(330, 120);
    else if (way === "sling") {
      // He leans back like a rubber band, and then he lets go.
      const back = right ? -9 : 9;
      tune(this.from, this.from.v + (right ? back : 14), 420, 30);
      tune(this.to, this.to.v + (right ? -14 : back), 420, 30);
      this.cue("go", 0.13, () => {
        go(520, 260);
        ink.feel("shock");
      });
    } else {
      // He curls up and rolls over the other tabs.
      const [ballFrom, ballTo] = right ? [this.to.v - 2 * R, this.to.v] : [this.from.v, this.from.v + 2 * R];
      tune(this.from, ballFrom, 700, 44);
      tune(this.to, ballTo, 700, 44);
      this.cue("go", 0.11, () => {
        const turns = Math.max(1, Math.round(Math.abs(from - this.from.v) / 150));
        ink.tilt.v = -360 * turns * (right ? 1 : -1);
        tune(ink.tilt, 0, 90, 18);
        tune(this.from, right ? to - 2 * R : from, 130, 21);
        tune(this.to, right ? to : from + 2 * R, 130, 21);
        this.cue("open", 0.36, () => go(300, 300));
      });
    }
    this.grow.forEach((spring, i) => (spring.t = i === index ? 1 : 0));
    ink.feel("alert");
    ink.look(right ? 1 : -1, 0);
    if (way === "stretch") this.cue("effort", 0.09, () => ink.feel("strain"));
    this.reveal(from, to);
    this.wake();
  }
  /** On a narrow screen the row scrolls with him. */
  private reveal(from: number, to: number) {
    const frame = this.root.parentElement!;
    if (frame.scrollWidth <= frame.clientWidth + 1) return;
    const middle = ((from + to) / 2) * this.s - frame.clientWidth / 2;
    frame.scrollTo({ left: middle, behavior: this.quiet ? "auto" : "smooth" });
  }

  private react() {
    const { ink } = this;
    const taste = this.quiet ? "yum" : this.taste();
    this.root.dataset["taste"] = taste;
    this.resting = true;
    const calm = (delay: number) => this.cue("calm", delay, () => {
      ink.shake = 0;
      ink.tilt.t = 0;
      ink.look(0, 0);
      ink.feel("normal");
    });
    if (taste === "yum") {
      ink.feel("joy");
      this.bulge.d = 30;
      calm(1);
    } else if (taste === "hiccup") {
      const hic = () => {
        ink.feel("shock");
        ink.look(0, -0.7);
        this.bulge.d = 85;
        this.cue("after", 0.16, () => {
          ink.feel("normal");
          ink.look(0, 0);
        });
      };
      hic();
      this.cue("again", 0.55, hic);
      this.cue("last", 1.25, hic);
      calm(1.6);
    } else if (taste === "sour") {
      ink.feel("strain");
      ink.shake = 1.5;
      this.bulge.d = -45;
      this.cue("bah", 0.5, () => {
        ink.shake = 0;
        ink.feel("sad");
      });
      calm(1.3);
    } else if (taste === "spicy") {
      ink.feel("shock");
      ink.shake = 2.2;
      ink.look(0, -0.5);
      this.cue("hot", 0.4, () => {
        ink.look(-0.9, 0);
        this.bulge.d = 50;
      });
      this.cue("hotter", 0.65, () => ink.look(0.9, 0));
      calm(1.1);
    } else if (taste === "stuffed") {
      // A heavy meal. He falls asleep and wakes up with a start.
      this.bulge.d = 50;
      ink.feel("drowsy");
      ink.look(0, 0.5);
      this.cue("nap", 0.55, () => ink.feel("sleep"));
      this.cue("wake", 1.75, () => {
        ink.feel("shock");
        ink.look(0, 0);
        this.bulge.d = 60;
      });
      calm(2.1);
    } else if (taste === "dizzy") {
      ink.feel("dazed");
      ink.tilt.d = 520;
      this.cue("sway", 0.4, () => (ink.tilt.d = -420));
      this.cue("sway back", 0.8, () => (ink.tilt.d = 260));
      calm(1.4);
    } else if (taste === "wink") {
      ink.feel("wink");
      ink.tilt.t = 12;
      this.bulge.d = 24;
      calm(0.85);
    } else {
      // He chews on it and is not sure.
      ink.feel("skeptic");
      ink.look(0.8, -0.3);
      this.bulge.d = 34;
      this.cue("chew", 0.4, () => {
        ink.look(-0.8, -0.3);
        this.bulge.d = 34;
      });
      this.cue("chew on", 0.8, () => (this.bulge.d = 34));
      calm(1.4);
    }
  }

  protected override step() {
    const { ink } = this;
    if (!this.gulped) {
      const behind = Math.abs(this.from.v - this.from.t) + Math.abs(this.to.v - this.to.t);
      if (behind < 9 && Math.abs(this.from.t - this.place(this.chosen)[0]) + Math.abs(this.to.t - this.place(this.chosen)[1]) < 1) {
        this.gulped = true;
        this.drop();
        this.bulge.d = 62;
        ink.look(0, 0);
        ink.tilt.t = 0;
        ink.feel("full");
        this.cue("taste", 0.22, () => this.react());
      }
    } else if (ink.mood === "normal") ink.lookAt(this.pointer);
  }
  protected override collide() {
    const { ink } = this;
    ink.x.v = ink.x.t = this.from.v + R;
    ink.x.d = this.from.d;
  }
  protected draw() {
    const { s, ink } = this;
    if (this.quiet) ink.x.v = ink.x.t = this.from.v + R;
    ink.x.d = 0;
    const [from, to] = [Math.max(1, this.from.v), Math.min(this.w - 1, this.to.v)];
    const rest = this.words[this.chosen]! + 2 * PAD + FACE;
    const pulled = clamp(((to - from) / rest - 1.04) / 1.3);
    const tall = clamp(R + this.bulge.v, 17, 25);
    const waist = tall * (1 - 0.62 * pulled);
    const mid = (from + to) / 2;
    const [a, b] = [from + tall, Math.max(from + tall, to - tall)];
    const k = Math.max(0, (b - a) / 4);
    const f = (value: number) => value.toFixed(2);
    this.part("body").setAttribute(
      "d",
      `M${f(a)} ${f(26 - tall)}C${f(a + k)} ${f(26 - tall)} ${f(mid - k)} ${f(26 - waist)} ${f(mid)} ${f(26 - waist)}S${f(b - k)} ${f(26 - tall)} ${f(b)} ${f(26 - tall)}A${f(tall)} ${f(tall)} 0 0 1 ${f(b)} ${f(26 + tall)}C${f(b - k)} ${f(26 + tall)} ${f(mid + k)} ${f(26 + waist)} ${f(mid)} ${f(26 + waist)}S${f(a + k)} ${f(26 + tall)} ${f(a)} ${f(26 + tall)}A${f(tall)} ${f(tall)} 0 0 1 ${f(a)} ${f(26 - tall)}Z`,
    );
    const inside = this.part("inside");
    inside.style.clipPath = `inset(0 ${f((this.w - to) * s)}px 0 ${f(from * s)}px round ${f(R * s)}px)`;
    const tabs = this.root.querySelectorAll<HTMLElement>("[role=tab]");
    this.grow.forEach((spring, i) => {
      const face = FACE * clamp(spring.v, -0.1, 1.15);
      const width = `${f((this.words[i]! + 2 * PAD + face) * s)}px`;
      const pad = `${f((PAD + face) * s)}px`;
      for (const node of [tabs[i]!, inside.children[i] as HTMLElement]) {
        node.style.width = width;
        node.style.paddingLeft = pad;
      }
    });
    ink.draw();
  }
}

export type TabItem = { value: string; label: string; panel?: ReactNode };
export type TabsProps = {
  /** The name of the group for a screen reader. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  items: readonly TabItem[];
  size?: Size;
  className?: string;
};

export function Tabs({ label, value, onValueChange, items, size = "default", className = "" }: TabsProps) {
  const chosen = Math.max(0, items.findIndex((item) => item.value === value));
  const [root, scene] = useScene<HTMLDivElement, TabsScene>(() => new TabsScene(chosen, items.length));
  const id = useId();
  const before = useRef(chosen);
  useEffect(() => {
    scene.choose(chosen);
    before.current = chosen;
  }, [scene, chosen]);
  const onKeyDown = (event: KeyboardEvent) => {
    const last = items.length - 1;
    const next = { ArrowRight: chosen === last ? 0 : chosen + 1, ArrowLeft: chosen === 0 ? last : chosen - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onValueChange(items[next]!.value);
    root.current?.querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus({ preventScroll: true });
  };
  const panel = items[chosen]?.panel;
  return (
    <div className={`tm tm-tabs ${className}`} data-size={size}>
      <div className="tm-tabs-frame">
        <div ref={root} role="tablist" aria-label={label} className="tm-tabs-row" onKeyDown={onKeyDown}>
          {items.map((item, i) => (
            <button key={item.value} type="button" role="tab" id={`${id}-tab-${i}`} aria-selected={i === chosen} aria-controls={i === chosen && panel ? `${id}-panel` : undefined} tabIndex={i === chosen ? 0 : -1} className="tm-tab" onClick={() => onValueChange(item.value)}><span>{item.label}</span></button>
          ))}
          <svg className="tm-stage" aria-hidden="true">
            <path data-p="body" className="tm-ink" />
            <InkShape name="ink" />
          </svg>
          <div data-p="inside" className="tm-tabs-inside" aria-hidden="true">
            {items.map((item) => <span key={item.value} className="tm-tab"><span>{item.label}</span></span>)}
          </div>
        </div>
      </div>
      {panel && <div key={value} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${chosen}`} tabIndex={0} className="tm-tabs-panel" data-from={chosen < before.current ? "left" : chosen > before.current ? "right" : undefined}>{panel}</div>}
    </div>
  );
}
