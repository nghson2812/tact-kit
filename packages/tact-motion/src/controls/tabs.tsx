"use client";
import { forwardRef, useEffect, useId, useMemo, useRef, type ComponentPropsWithoutRef, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, tune, useScene, type Size, type Spring } from "./scene.ts";
import { mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

const R = 22;
/** The top of the line, his size on it, and his size when he is a drop in it. */
const LINE = 48;
const BALL = 15;
const DROP = 4.5;

/** What he thinks of the word that he swallowed. */
const TASTES = ["yum", "hiccup", "sour", "spicy", "stuffed", "dizzy", "wink", "doubt"] as const;
/** How he gets there. */
const WAYS = ["stretch", "sling", "roll"] as const;
/** What he does when he comes out of the line. */
const POPS = ["joy", "hop", "wink", "curious"] as const;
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

/** A row of tabs. The chosen tab is wider, so Ink has a place beside its word. */
abstract class TabRow extends Scene {
  /** The space before the first tab, on each side of a word, and for his face. */
  protected abstract readonly edge: number;
  protected abstract readonly pad: number;
  protected abstract readonly face: number;
  protected from = this.spring(0, 300, 26);
  protected to = this.spring(0, 300, 26);
  protected words: number[] = [];
  private readonly grow: Spring[] = [];

  constructor(protected chosen: number) {
    super();
  }
  abstract choose(index: number): void;

  /** The words changed. Measure them again. */
  relabel() {
    this.layout();
    this.wake();
  }
  protected override layout() {
    this.words = [...this.root.querySelectorAll<HTMLElement>("[role=tab] > span")].map((word) => word.offsetWidth / this.s);
    while (this.grow.length < this.words.length) this.grow.push(this.spring(this.grow.length === this.chosen ? 1 : 0, 230, 24));
    const [from, to] = this.place(this.chosen);
    this.from.t = from;
    this.to.t = to;
  }
  /** The space on each side of a word. A short word gets more, so a tab is never narrower than it is tall. His face fills that space in the chosen tab. */
  private side(index: number, open = 0) {
    return this.pad + Math.max(0, (52 - this.words[index]!) / 2 - this.pad) * (1 - clamp(open));
  }
  /** Where a tab is when everything has settled. */
  protected place(index: number) {
    let x = this.edge;
    for (let i = 0; i < index; i++) x += this.words[i]! + 2 * this.side(i);
    return [x, x + this.words[index]! + 2 * this.pad + this.face] as const;
  }
  /** The side that leads is quick. The other side has to be pulled along. */
  protected go([from, to]: readonly [number, number], right: boolean, lead: number, pull: number) {
    tune(this.from, from, right ? pull : lead, right ? 2 * Math.sqrt(pull) * 0.71 : 2 * Math.sqrt(lead) * 0.69);
    tune(this.to, to, right ? lead : pull, right ? 2 * Math.sqrt(lead) * 0.69 : 2 * Math.sqrt(pull) * 0.71);
  }
  protected open(index: number) {
    this.grow.forEach((spring, i) => (spring.t = i === index ? 1 : 0));
  }
  /** On a narrow screen the row scrolls with him. The row gets its final width first, because the tabs still grow. */
  reveal(smooth = !this.quiet) {
    const frame = this.root.parentElement!;
    // A hidden row has no width yet.
    if (!frame.clientWidth) return;
    const [from, to] = this.place(this.chosen);
    const rest = this.words.reduce((sum, word, i) => (i > this.chosen ? sum + word + 2 * this.side(i) : sum), to + this.edge) * this.s;
    const scrolls = rest > frame.clientWidth + 1;
    this.root.style.minWidth = scrolls ? `${rest.toFixed(2)}px` : "";
    if (scrolls) frame.scrollTo({ left: ((from + to) / 2) * this.s - frame.clientWidth / 2, behavior: smooth ? "smooth" : "auto" });
  }
  /** Give each tab its width. `copies` are the same words in another color. */
  protected size(copies?: HTMLCollection) {
    this.root.querySelectorAll<HTMLElement>("[role=tab]").forEach((tab, i) => {
      const face = this.face * clamp(this.grow[i]!.v, -0.1, 1.15);
      const side = this.side(i, this.grow[i]!.v);
      const width = `${((this.words[i]! + 2 * side + face) * this.s).toFixed(2)}px`;
      const left = `${((side + face) * this.s).toFixed(2)}px`;
      for (const node of [tab, copies?.[i] as HTMLElement | undefined]) {
        if (!node) continue;
        node.style.width = width;
        node.style.paddingLeft = left;
      }
    });
  }
}

/** Ink is the chosen tab. He goes to the next one and swallows the word. It tastes different each time. */
class PillScene extends TabRow {
  protected readonly edge = 4;
  protected readonly pad = 18;
  protected readonly face = 33;
  ink = new Ink(this, "ink", 0, 26, 20);
  private bulge = this.spring(0, 420, 14);
  private gulped = true;
  private resting = true;
  private readonly taste = shuffled(TASTES);
  private readonly way = shuffled(WAYS);

  constructor(chosen: number) {
    super(chosen);
    this.ink.grounded = false;
    // He is the tab himself, so he has no shadow.
    this.ink.shadow = false;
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
    const go = (lead: number, pull: number) => this.go([from, to], right, lead, pull);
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
    this.open(index);
    ink.feel("alert");
    ink.look(right ? 1 : -1, 0);
    if (way === "stretch") this.cue("effort", 0.09, () => ink.feel("strain"));
    this.reveal();
    this.wake();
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
    const rest = this.words[this.chosen]! + 2 * this.pad + this.face;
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
    this.size(inside.children);
    ink.draw();
  }
}

/** Ink stands on the line beside the chosen word. He melts into the line, runs through it, and comes out at the next word. */
class LineScene extends TabRow {
  protected readonly edge = 0;
  protected readonly pad = 10;
  protected readonly face = 2 * BALL + 7;
  ink = new Ink(this, "ink", 0, LINE - BALL, BALL);
  private lift = this.spring(0, 380, 17);
  private away = false;
  private placed = false;
  private readonly pop = shuffled(POPS);

  constructor(chosen: number) {
    super(chosen);
    this.ink.grounded = true;
    this.ink.shadow = false;
  }
  private home(index: number) {
    return this.place(index)[0] + this.pad + BALL;
  }
  protected override layout() {
    super.layout();
    this.ink.x.t = this.home(this.chosen);
    // The first position is not a trip.
    if (!this.placed) this.ink.x.v = this.ink.x.t;
    this.placed = true;
  }

  choose(index: number) {
    if (index === this.chosen || index < 0) return;
    const right = index > this.chosen;
    const { ink } = this;
    this.chosen = index;
    this.drop();
    const [from, to] = this.place(index);
    this.open(index);
    this.reveal();
    ink.look(right ? 1 : -1, 0.2);
    ink.tilt.t = 0;
    this.lift.t = 0;
    const run = () => {
      this.go([from, to], right, 330, 150);
      tune(ink.x, this.home(index), 260, 27);
      this.away = true;
    };
    tune(ink.r, DROP, 620, 42);
    // A drop that already runs does not stop to melt again.
    if (this.away || this.quiet) run();
    else {
      ink.feel("determined");
      ink.kick(5);
      this.cue("run", 0.09, run);
    }
    this.wake();
  }

  protected override step() {
    const { ink } = this;
    if (this.away && Math.abs(ink.x.v - ink.x.t) < 7) {
      this.away = false;
      this.arrive();
    } else if (!this.away && ink.mood === "normal") ink.lookAt(this.pointer);
  }

  private arrive() {
    const { ink } = this;
    const pop = this.quiet ? "joy" : this.pop();
    this.root.dataset["pop"] = pop;
    tune(ink.r, BALL, 430, 19);
    ink.feel(pop === "wink" ? "wink" : pop === "curious" ? "alert" : "joy");
    // He looks at the word that he has now.
    ink.look(pop === "curious" ? 1 : 0.5, 0);
    if (pop === "hop") {
      this.lift.d = 190;
      this.cue("land", 0.26, () => ink.kick(7));
    }
    if (pop === "wink") ink.tilt.t = 10;
    this.cue("calm", 0.95, () => {
      ink.tilt.t = 0;
      ink.look(0, 0);
      ink.feel("normal");
    });
  }

  protected override collide() {
    const { ink } = this;
    // The line is the floor.
    if (this.lift.v < 0) {
      this.lift.v = 0;
      this.lift.d = Math.max(0, this.lift.d);
    }
    this.lift.v = Math.min(this.lift.v, 14);
    ink.y.v = ink.y.t = LINE + 0.8 - ink.r.v - this.lift.v;
    ink.y.d = 0;
  }

  protected draw() {
    const { ink } = this;
    if (this.quiet) ink.y.v = ink.y.t = LINE + 0.8 - ink.r.v;
    const f = (value: number) => value.toFixed(2);
    const from = Math.max(0, this.from.v);
    const to = Math.max(from + 4, this.to.v);
    // The line rises to him, so he and the line are one body.
    const reach = ink.r.v * 1.15 + 3;
    const rise = (3 + 2.4 * clamp((BALL - ink.r.v) / (BALL - DROP))) * clamp(1 - this.lift.v / 6);
    const x = Math.max(from + reach, Math.min(to - reach, ink.x.v));
    this.part("body").setAttribute("d", `M${f(from + 2)} ${LINE}H${f(x - reach)}C${f(x - reach * 0.45)} ${LINE} ${f(x - reach * 0.5)} ${f(LINE - rise)} ${f(x)} ${f(LINE - rise)}S${f(x + reach * 0.45)} ${LINE} ${f(x + reach)} ${LINE}H${f(to - 2)}A2 2 0 0 1 ${f(to - 2)} 52H${f(from + 2)}A2 2 0 0 1 ${f(from + 2)} ${LINE}Z`);
    this.size();
    ink.draw();
  }
}

export type TabItem = {
  value: string;
  label: string;
  /** A longer name for a screen reader, when the label is very short. */
  name?: string;
  /** A short number after the label, for example the open items. */
  count?: string | number;
  /** The tab is a link to this address. A new window then works as for every link. */
  href?: string;
  panel?: ReactNode;
  /** Disabled tabs skip focus and activation. */
  disabled?: boolean;
};
export type TabsProps = Omit<ComponentPropsWithoutRef<"div">, "defaultValue" | "value" | "children"> & {
  /** The name of the group for a screen reader. */
  label: string;
  /** Controlled chosen value. Leave unset to use `defaultValue` and internal state. */
  value?: string;
  /** Initial chosen value when `value` is unset. */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  items: readonly TabItem[];
  /** "pill" is a closed group. "underline" is a flat row on a line, for the views of a page. */
  variant?: "pill" | "underline";
  /** "ink" has the color of the page text. "primary" has the main color of the site. */
  tone?: "ink" | "primary";
  size?: Size;
  /** Disable every tab in the group. */
  disabled?: boolean;
};

const Words = ({ item }: { item: TabItem }) => (
  <span>{item.label}{item.count !== undefined && <>{" "}<span className="tm-tab-count">{item.count}</span></>}</span>
);

export const Tabs = forwardRef<HTMLDivElement, TabsProps>(function Tabs(
  {
    label,
    value,
    defaultValue,
    onValueChange,
    items,
    variant = "pill",
    tone = "ink",
    size = "default",
    disabled = false,
    className = "",
    style,
    ...props
  },
  forwardedRef,
) {
  const [selected, setSelected] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? items[0]?.value ?? "",
    onChange: onValueChange,
  });
  const chosen = Math.max(0, items.findIndex((item) => item.value === selected));
  const [root, scene] = useScene<HTMLDivElement, TabRow>(() => (variant === "underline" ? new LineScene(chosen) : new PillScene(chosen)));
  const id = useId();
  const before = useRef(chosen);
  const words = items.map((item) => `${item.label} ${item.count ?? ""}`).join("|");
  const measured = useRef(words);
  const setRootRef = useMemo(() => mergeRefs<HTMLDivElement>(forwardedRef), [forwardedRef]);
  const tabDisabled = (item: TabItem) => disabled || Boolean(item.disabled);
  const chosenDisabled = items[chosen] ? tabDisabled(items[chosen]!) : false;
  const firstEnabled = items.findIndex((item) => !tabDisabled(item));
  useIsomorphicLayoutEffect(() => {
    if (measured.current !== words) scene.relabel();
    measured.current = words;
  }, [scene, words]);
  useEffect(() => {
    scene.choose(chosen);
    before.current = chosen;
  }, [scene, chosen]);
  // The chosen tab stays in view when the page opens, when the screen gets narrower, and when the row gets its new width.
  useEffect(() => {
    const row = root.current;
    const frame = row?.parentElement;
    if (!row || !frame || typeof ResizeObserver === "undefined") return;
    let width = -1;
    const resize = new ResizeObserver(() => {
      if (frame.clientWidth === width) scene.reveal();
      else scene.reveal(false);
      width = frame.clientWidth;
    });
    resize.observe(frame);
    resize.observe(row);
    return () => resize.disconnect();
  }, [root, scene]);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const row = root.current;
    if (!row) return;
    const tabs = [...row.querySelectorAll<HTMLElement>("[role=tab]")];
    const enabled = tabs
      .map((tab, i) => ({ tab, item: items[i] }))
      .filter((entry): entry is { tab: HTMLElement; item: TabItem } => Boolean(entry.item) && !tabDisabled(entry.item!));
    const at = enabled.findIndex(({ tab }) => tab === event.target || tab.contains(event.target as Node));
    if (at < 0) return;
    const last = enabled.length - 1;
    const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = enabled[next]!;
    // A link opens with Enter. An arrow key only moves to it.
    if (!target.item.href) setSelected(target.item.value);
    // The row already scrolls to a tab that is chosen. A link is not chosen yet, so the browser scrolls to it.
    target.tab.focus({ preventScroll: !target.item.href });
  };
  const onLink = (event: MouseEvent, next: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    setSelected(next);
  };
  const panel = items[chosen]?.panel;
  return (
    <div
      {...props}
      ref={setRootRef}
      className={`tm tm-tabs ${className}`}
      style={style}
      data-variant={variant}
      data-tone={tone}
      data-size={size}
      data-disabled={disabled || undefined}
    >
      <div className="tm-tabs-frame">
        <div ref={root} role="tablist" aria-label={label} className="tm-tabs-row" onKeyDown={onKeyDown}>
          {items.map((item, i) => {
            const isDisabled = tabDisabled(item);
            const tab = {
              role: "tab", id: `${id}-tab-${i}`, "aria-selected": i === chosen, "aria-controls": i === chosen && panel ? `${id}-panel` : undefined,
              "aria-label": item.name, "aria-disabled": isDisabled ? "true" as const : undefined, "data-disabled": isDisabled || undefined,
              tabIndex: !isDisabled && (i === chosen || (chosenDisabled && i === firstEnabled)) ? 0 : -1, className: "tm-tab",
            } as const;
            return item.href
              ? (
                <a
                  key={item.value}
                  {...tab}
                  href={item.href}
                  aria-current={i === chosen ? "page" : undefined}
                  onClick={(event) => {
                    if (isDisabled) {
                      event.preventDefault();
                      return;
                    }
                    onLink(event, item.value);
                  }}
                >
                  <Words item={item} />
                </a>
              )
              : (
                <button
                  key={item.value}
                  type="button"
                  {...tab}
                  disabled={isDisabled || undefined}
                  onClick={() => {
                    if (!isDisabled) setSelected(item.value);
                  }}
                >
                  <Words item={item} />
                </button>
              );
          })}
          <svg className="tm-stage" aria-hidden="true">
            <path data-p="body" className="tm-ink" />
            <InkShape name="ink" />
          </svg>
          {variant === "pill" && <div data-p="inside" className="tm-tabs-inside" aria-hidden="true">
            {items.map((item) => <span key={item.value} className="tm-tab"><Words item={item} /></span>)}
          </div>}
        </div>
      </div>
      {panel && <div key={selected} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${chosen}`} tabIndex={0} className="tm-tabs-panel" data-from={chosen < before.current ? "left" : chosen > before.current ? "right" : undefined}>{panel}</div>}
    </div>
  );
});
Tabs.displayName = "Tabs";
