"use client";
import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { Scene, clamp, mix, smoothstep, snapSpring, useScene, type Size, type Spring } from "./scene.ts";
import { mergeRefs, useControllableState, useInertRef, useIsomorphicLayoutEffect } from "./utils.ts";

/** The lower edge is a row of springs, so it opens from the icon outward like a liquid. */
const COLUMNS = 24;
/** The center of the icon, measured from the right edge of the card. */
const ICON = 23;
/** The left edge of the words. */
const WORDS = 14;
const QUARTER = Math.PI / 2;

const n = (value: number) => value.toFixed(2);

/** The cards of a group. A card that opens pushes the cards below it with the same liquid edge. */
class Stack {
  private cards: LiquidScene[] = [];
  /** True when several cards can be open at the same time. */
  multiple = false;

  add(card: LiquidScene) {
    this.cards.push(card);
    this.cards.sort((a, b) => (a.root.compareDocumentPosition(b.root) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return () => {
      this.cards = this.cards.filter((other) => other !== card);
      for (const other of this.cards) other.paint();
    };
  }
  opened(card: LiquidScene) {
    if (this.multiple) return;
    for (const other of this.cards) if (other !== card) other.close();
  }
  /** How far the cards above have moved this column from its place in the page. */
  offset(card: LiquidScene, at: number) {
    let sum = 0;
    for (const other of this.cards) {
      if (other === card) break;
      if (other.liquid) sum += other.depth(at) - other.tallest;
    }
    return sum;
  }
  after(card: LiquidScene) {
    for (const other of this.cards.slice(this.cards.indexOf(card) + 1)) other.paint();
  }
}

const Group = createContext<Stack | null>(null);

/**
 * The plus is two strokes. They part into two eyes, look at the work, and close into a minus.
 * Without a pointer on it, the card is a plain card: no face and no drawing.
 */
class LiquidScene extends Scene {
  protected override readonly high = 0;
  private readonly edge: Spring[] = Array.from({ length: COLUMNS + 1 }, () => this.spring(0, 150, 17));
  private readonly face = this.spring(0, 250, 22);
  private readonly minus = this.spring(0, 230, 22);
  private readonly dip = this.spring(0, 260, 15);
  private readonly lookX = this.spring(0, 240, 24);
  private readonly lookY = this.spring(0, 240, 24);
  private full = 0;
  private head = 44;
  private radius = 12;
  private since = 9;
  private blinkAt = -9;
  private hover: number | null = null;
  private moved = false;
  stack: Stack | null = null;
  close = () => {};

  constructor(private open: boolean) {
    super();
    this.minus.v = this.minus.t = open ? 1 : 0;
  }

  /** True while the edge is not a straight line at its final place. */
  get liquid() {
    return !this.still;
  }
  private get still() {
    const end = this.open ? this.full : 0;
    return Math.abs(this.dip.v) < 0.04 && this.edge.every((spring) => Math.abs(spring.v - end) < 0.15 && Math.abs(spring.d) < 4);
  }
  get tallest() {
    let most = 0;
    for (const spring of this.edge) most = Math.max(most, spring.v);
    return most;
  }

  protected override layout() {
    const blind = this.part("blind");
    this.head = this.part("row").offsetHeight || 44;
    this.radius = parseFloat(getComputedStyle(this.root).borderTopLeftRadius) || 0;
    const full = (blind.firstElementChild as HTMLElement).offsetHeight;
    if (full === this.full) return;
    const settled = this.still;
    this.full = full;
    // Content that grows in an open card takes its room at once.
    if (this.open && settled) for (const spring of this.edge) snapSpring(spring, full);
  }

  set(open: boolean) {
    if (open === this.open) return;
    this.open = open;
    this.since = 0;
    this.layout();
    this.cue("blink", 0.42, () => (this.blinkAt = this.time));
    if (open) this.stack?.opened(this);
    this.wake();
  }
  point(clientX: number | null) {
    this.hover = clientX === null ? null : clientX - this.root.getBoundingClientRect().left;
    this.wake();
  }

  protected override busy() {
    return this.since < 0.8 || this.time - this.blinkAt < 0.25;
  }

  protected override step(dt: number) {
    this.since += dt;
    const { open, since, full, quiet } = this;
    const acting = since < 0.8 && !quiet;
    const eyes = acting || (this.hover !== null && !quiet);
    this.face.t = eyes ? 1 : 0;
    if (!eyes || since > 0.1) this.minus.t = open ? 1 : 0;
    // A tall card waits less between its columns, so the edge never becomes a steep slope.
    const calm = Math.min(1, 70 / Math.max(1, full));
    const icon = this.w - ICON;
    this.edge.forEach((spring, i) => {
      const wait = quiet ? 0 : ((Math.abs((i / COLUMNS) * this.w - icon) / Math.max(1, this.w)) * 0.19 + (open ? 0.07 : 0)) * mix(0.35, 1, calm);
      if (since < wait) return;
      const ramp = quiet ? 1 : clamp((since - wait) / 0.07);
      spring.t = open ? full * ramp : Math.min(spring.t, full * (1 - ramp));
      spring.k = open ? 150 : 230;
      spring.c = open ? mix(23, 17, calm) : 25;
    });
    this.dip.t = eyes ? (acting && open && since < 0.3 ? 5 : 3.2) : 0;
    this.lookY.t = acting && open && since > 0.06 ? 1 : 0;
    this.lookX.t = acting ? (open && since > 0.3 ? -0.9 : 0) : this.hover === null ? 0 : clamp((this.hover - icon) / 120, -1, 1);
  }

  /** The depth of the open part in one column. `at` goes from 0 at the left to 1 at the right. */
  depth(at: number) {
    const place = clamp(at) * COLUMNS;
    const i = Math.min(COLUMNS - 1, Math.floor(place));
    const q = place - i;
    const value = (j: number) => this.edge[clamp(j, 0, COLUMNS)]!.v;
    const [a, b] = [value(i), value(i + 1)];
    const [from, to] = [(b - value(i - 1)) / 2, (value(i + 2) - a) / 2];
    return a + (b - a) * q * q * (3 - 2 * q) + q * (1 - q) * ((1 - q) * from - q * to);
  }

  private offset(x: number) {
    return this.stack?.offset(this, x / Math.max(1, this.w)) ?? 0;
  }

  paint() {
    const { w, head, radius } = this;
    const still = this.still;
    const [left, right] = [this.offset(WORDS), this.offset(w - ICON)];
    const flat = still && Math.abs(left) < 0.05 && Math.abs(right) < 0.05 && Math.abs(this.offset(w)) < 0.05;
    const blind = this.part("blind");
    const card = this.part("card");
    blind.style.height = still ? (this.open ? "auto" : "0px") : `${n(this.tallest)}px`;
    blind.style.visibility = still && !this.open ? "hidden" : "";

    const strokes = this.part("icon").children;
    const face = clamp(this.face.v, 0, 1.1);
    const lid = 1 - 0.9 * Math.exp(-(((this.time - this.blinkAt - 0.07) / 0.045) ** 2));
    const [dx, dy] = [this.lookX.v * 1.8 * face, this.lookY.v * 2 * face];
    const long = mix(11, 6.2 * lid, face) / 2;
    [0, mix(QUARTER, 0, clamp(this.minus.v))].forEach((rest, i) => {
      const turn = mix(rest, QUARTER, face);
      const x = 8 + (i ? 3.7 : -3.7) * face + dx;
      const [ax, ay] = [Math.cos(turn) * long, Math.sin(turn) * long];
      strokes[i]!.setAttribute("d", `M${n(x - ax)} ${n(8 + dy - ay)}L${n(x + ax)} ${n(8 + dy + ay)}`);
    });
    this.part("icon").style.strokeWidth = n(mix(1.7, 2.3, face));

    if (flat && !this.moved) return;
    this.moved = !flat;
    const shift = (name: string, y: number) => (this.part(name).style.transform = flat ? "" : `translateY(${n(y)}px)`);
    shift("words", left);
    shift("icon", right);
    shift("content", left);
    this.root.toggleAttribute("data-liquid", !flat);
    const content = this.part("content");
    content.style.opacity = still ? "" : n(smoothstep(0.25, 0.85, this.edge[3]!.v / Math.max(1, this.full)));
    if (flat) {
      card.setAttribute("d", "");
      blind.style.clipPath = "";
      return;
    }

    const icon = w - ICON;
    const top = (x: number) => this.offset(x);
    const low = (x: number) => head + this.depth(x / w) + this.offset(x) + this.dip.v * Math.exp(-(((x - icon) / 9.5) ** 2));
    const q = Math.min(radius, w / 2);
    const inside: number[] = [];
    for (let x = q; x < w - q; x += x > icon - 34 && x < icon + 34 ? 2 : 7) inside.push(x);
    inside.push(w - q);
    const upper = inside.map((x) => `L${n(x)} ${n(top(x))}`).join("");
    const lower = [...inside].reverse().map((x) => `L${n(x)} ${n(low(x))}`).join("");
    const shape = (y: number) => {
      const move = (path: string) => (y ? path.replace(/ (-?[\d.]+)/g, (_, v: string) => ` ${n(Number(v) + y)}`) : path);
      return move(
        `M${n(q)} ${n(top(q))}${upper}Q${n(w)} ${n(top(w))} ${n(w)} ${n(top(w) + q)}L${n(w)} ${n(low(w) - q)}Q${n(w)} ${n(low(w))} ${n(w - q)} ${n(low(w - q))}${lower}Q0.00 ${n(low(0))} 0.00 ${n(low(0) - q)}L0.00 ${n(top(0) + q)}Q0.00 ${n(top(0))} ${n(q)} ${n(top(q))}Z`,
      );
    };
    card.setAttribute("d", shape(0));
    // The words stay inside the liquid edge.
    blind.style.clipPath = still ? "" : `path("${shape(-head)}")`;
  }

  protected draw() {
    this.paint();
    this.stack?.after(this);
  }
}

export type DisclosureProps = Omit<ComponentPropsWithoutRef<"div">, "children"> & {
  summary: ReactNode;
  children: ReactNode;
  /** Initial state when `open` is unset. */
  defaultOpen?: boolean;
  /** Controlled state. Leave unset to use `defaultOpen` and internal state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  headingLevel?: "h2" | "h3" | "h4";
  size?: Size;
  /** Prevent the summary button from opening or closing the content. */
  disabled?: boolean;
};

export const Disclosure = forwardRef<HTMLDivElement, DisclosureProps>(function Disclosure(
  { summary, children, defaultOpen = false, open, onOpenChange, headingLevel: Heading, size = "default", disabled = false, className = "", style, ...props },
  forwardedRef,
) {
  const [shown, setShown] = useControllableState<boolean>({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  // The scene draws the icon after the first render.
  const [first] = useState(shown);
  const id = useId();
  const stack = useContext(Group);
  const [root, scene] = useScene<HTMLDivElement, LiquidScene>(() => new LiquidScene(shown));
  const inertRef = useInertRef<HTMLDivElement>(!shown);
  const setRootRef = useMemo(() => mergeRefs<HTMLDivElement>(forwardedRef, root), [forwardedRef, root]);
  useIsomorphicLayoutEffect(() => {
    scene.close = () => setShown(false);
  }, [scene, setShown]);
  useIsomorphicLayoutEffect(() => {
    scene.stack = stack;
    return stack?.add(scene);
  }, [scene, stack]);
  useEffect(() => scene.set(shown), [scene, shown]);
  const row = (
    <button
      type="button"
      data-p="row"
      className="tm-fold-row"
      aria-expanded={shown}
      aria-controls={id}
      disabled={disabled || undefined}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") scene.point(event.clientX);
      }}
      onPointerLeave={() => scene.point(null)}
      onClick={() => {
        if (!disabled) setShown(!shown);
      }}
    >
      <span data-p="words" className="tm-fold-summary">{summary}</span>
      <svg data-p="icon" className="tm-fold-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M2.5 8L13.5 8" />
        <path d={first ? "M2.5 8L13.5 8" : "M8 2.5L8 13.5"} />
      </svg>
    </button>
  );
  return (
    <div
      {...props}
      ref={setRootRef}
      className={`tm tm-fold ${className}`}
      style={style}
      data-size={size}
      data-state={shown ? "open" : "closed"}
      data-disabled={disabled || undefined}
    >
      <svg className="tm-fold-card" aria-hidden="true"><path data-p="card" /></svg>
      {Heading ? <Heading className="tm-fold-heading">{row}</Heading> : row}
      <div id={id} ref={inertRef} data-p="blind" className="tm-fold-blind">
        <div data-p="content" className="tm-fold-content">{children}</div>
      </div>
    </div>
  );
});
Disclosure.displayName = "Disclosure";

export type DisclosureGroupProps = ComponentPropsWithoutRef<"div"> & {
  /** Let several cards stay open. By default a card closes when another one opens. */
  multiple?: boolean;
};

/** A list of `Disclosure` cards that move as one liquid. */
export const DisclosureGroup = forwardRef<HTMLDivElement, DisclosureGroupProps>(function DisclosureGroup(
  { multiple = false, className = "", ...props },
  ref,
) {
  const [stack] = useState(() => new Stack());
  useIsomorphicLayoutEffect(() => {
    stack.multiple = multiple;
  }, [stack, multiple]);
  return (
    <Group.Provider value={stack}>
      <div {...props} ref={ref} className={`tm-fold-group ${className}`} />
    </Group.Provider>
  );
});
DisclosureGroup.displayName = "DisclosureGroup";
