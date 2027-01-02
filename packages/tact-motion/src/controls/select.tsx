"use client";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
} from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, prefersReduced, smoothstep, useScene, type Size } from "./scene.ts";
import { place } from "./things.tsx";
import { composeHandlers, mergeRefs, useControllableState, useInertRef, useIsomorphicLayoutEffect } from "./utils.ts";

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export type SelectProps = Omit<ComponentPropsWithoutRef<"div">, "children" | "defaultValue" | "onChange"> & {
  label?: string;
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options: readonly SelectOption[];
  disabled?: boolean;
  size?: Size;
};

/** The center of the throne, measured from the right edge of the field. */
const THRONE = 21;
const KING = 11;
const HEIR = 8.5;
const CROWN = 0.62;
/** The moments of a coronation in seconds: the crown lands, the list closes, the new king is home. */
const LANDS = 0.3;
const LEAVES = 0.42;
const HOME = 0.86;

const curve = (from: number, over: number, to: number, u: number) => (1 - u) * (1 - u) * from + 2 * u * (1 - u) * over + u * u * to;

/**
 * The current choice wears the crown. The option under the pointer wakes and looks up at it.
 * Choose it, and the crown flies over, the old king leaves, and the new one rises with his word.
 */
class CrownScene extends Scene {
  protected override readonly high = 0;
  private readonly king = new Ink(this, "king", 0, 0, KING);
  private readonly heir = new Ink(this, "heir", 0, 0, HEIR);
  private readonly list = this.spring(0, 230, 26);
  private readonly wish = this.spring(0, 300, 18);
  private readonly worry = this.spring(0, 200, 18);
  private readonly flip = this.spring(0, 200, 20);
  private readonly land = this.spring(0, 420, 13);
  private open = false;
  private active = -1;
  private place = { y: 0, shown: false };
  private from = 0;
  /** Seconds since the choice. Null while nobody is crowned. */
  private crowning: number | null = null;
  private proud = 9;
  /** The choice of the owner. A parent can refuse a new one, so the crown follows this at the end. */
  private real: number;

  /** `chosen` is the index of the selected option, or -1 for an empty throne. */
  constructor(private chosen: number) {
    super();
    this.real = chosen;
    for (const ink of this.inks) ink.shadow = ink.grounded = false;
    this.king.squash.k = this.heir.squash.k = 380;
    this.king.squash.c = this.heir.squash.c = 14;
  }

  private get home() {
    return { x: this.w - THRONE, y: this.root.offsetHeight / 2 };
  }
  private find(index: number) {
    const menu = this.part("menu");
    const option = menu.querySelectorAll<HTMLElement>('[role="option"]')[index];
    if (!option) return { y: 0, shown: false };
    const y = menu.offsetTop + menu.clientTop + option.offsetTop - menu.scrollTop + option.offsetHeight / 2;
    return { y, shown: y > menu.offsetTop + 6 && y < menu.offsetTop + menu.offsetHeight - 6 };
  }
  protected override layout() {
    if (this.crowning === null) this.place = this.find(this.active);
  }
  refresh() {
    this.layout();
    this.wake();
  }

  /** The chosen option changed outside the list. */
  set(chosen: number) {
    this.real = chosen;
    if (this.crowning !== null && chosen !== this.active && chosen !== this.chosen) this.finish();
    if (this.crowning === null) this.chosen = chosen;
    this.wake();
  }
  show(open: boolean) {
    if (open === this.open) return;
    this.open = open;
    if (open && this.crowning !== null) this.finish();
    this.flip.t = open ? 1 : 0;
    if (this.crowning === null) this.list.t = open ? 1 : 0;
    if (!open && this.crowning === null) this.highlight(-1);
    this.wake();
  }
  highlight(index: number) {
    if (this.crowning !== null) return;
    if (index !== this.active) this.wish.v = Math.min(this.wish.v, 0.2);
    this.active = index;
    this.place = this.find(index);
    this.wish.t = this.worry.t = index >= 0 && index !== this.chosen ? 1 : 0;
    this.wake();
  }

  crown(index: number, before: string, after: string) {
    if (index === this.chosen) return;
    this.active = index;
    this.place = this.find(index);
    if (prefersReduced() || !this.place.shown) {
      this.list.t = 0;
      this.wish.t = this.worry.t = 0;
      this.wake();
      return;
    }
    this.from = this.chosen;
    this.crowning = 0;
    this.wish.t = 1;
    this.part("old").textContent = before;
    this.part("new").textContent = after;
    this.part("old").toggleAttribute("data-empty", this.chosen < 0);
    this.king.kick(-6);
    this.cue("land", LANDS, () => {
      this.heir.kick(8);
      this.land.d += 8;
      this.worry.t = 0;
    });
    this.cue("close", LANDS + 0.06, () => (this.list.t = 0));
    this.cue("home", HOME, () => this.finish());
    this.wake();
  }
  private finish() {
    this.drop("land", "close", "home");
    this.crowning = null;
    this.chosen = this.real;
    this.active = -1;
    this.proud = 0;
    this.list.t = this.open ? 1 : 0;
    this.worry.t = this.wish.t = this.wish.v = this.wish.d = 0;
    this.king.squash.v = 0;
    this.king.kick(6);
  }

  protected override busy() {
    return this.crowning !== null || this.proud < 1.2;
  }

  protected override step(dt: number) {
    const { king, heir } = this;
    const { x, y } = this.home;
    const u = this.crowning;
    if (u !== null) this.crowning = u + dt;
    this.proud += dt;
    const hold = (ink: Ink, px: number, py: number, r: number) => {
      ink.x.v = ink.x.t = px;
      ink.y.v = ink.y.t = py;
      ink.r.v = ink.r.t = Math.max(0, r);
      ink.x.d = ink.y.d = ink.r.d = 0;
    };
    if (u === null) {
      hold(king, x, y, this.chosen < 0 ? 0 : KING);
      king.alpha = 1;
      king.feel(this.proud < 0.9 ? "joy" : "normal");
      king.look(this.open ? -0.15 : -0.25, this.wish.t ? 0.85 : this.open ? 0.3 : 0);
      king.squash.t = this.worry.v * 0.07;
      hold(heir, x, this.place.y, this.place.shown ? HEIR * this.wish.v : 0);
      heir.feel("normal");
      heir.look(0, -0.9);
      heir.squash.t = -0.06 * this.wish.t;
      return;
    }
    const move = smoothstep(LEAVES, HOME - 0.04, u);
    const grown = clamp((u - LANDS) / 0.2);
    hold(king, curve(x, x - 46, x - 6, move), mix(y, this.find(Math.max(0, this.from)).y, move), this.from < 0 ? 0 : mix(KING, 6, move));
    king.alpha = 1 - clamp((move - 0.55) / 0.45);
    king.feel(u < LANDS ? "shock" : "sad");
    king.look(-0.25, 0.5);
    king.squash.t = 0;
    hold(heir, x, mix(this.place.y, y, move), mix(HEIR, KING, grown) * clamp(this.wish.v, 0, 1.15));
    heir.feel(u < LANDS ? "shock" : "joy");
    heir.look(0, u < LANDS ? -0.9 : 0);
    heir.squash.t = 0;
  }

  protected draw() {
    const { king, heir } = this;
    const { x, y } = this.home;
    const u = this.crowning;
    king.draw();
    heir.draw();

    const menu = this.part("menu");
    const shown = clamp(this.list.v);
    menu.style.opacity = shown.toFixed(3);
    menu.style.visibility = shown > 0.02 ? "visible" : "hidden";
    menu.style.transform = `translateY(${((1 - shown) * -5).toFixed(2)}px)`;
    const caret = this.part("caret");
    caret.style.opacity = (u === null ? clamp(this.proud * 4) : clamp(1 - u * 6)).toFixed(3);
    caret.style.transform = `scaleY(${mix(1, -1, clamp(this.flip.v)).toFixed(3)})`;

    const gem = this.part("crown");
    if (u !== null && u < LANDS) {
      const q = u / LANDS;
      place(gem, curve(x, x - 30, x, q), curve(y - KING * 0.9, y - 16, this.place.y - HEIR - 2, q), CROWN, -360 * q);
    } else if (u !== null) {
      place(gem, heir.x.v, heir.y.v - heir.r.v * 0.92 - this.land.v, CROWN, Math.sin(u * 22) * 8 * Math.exp(-(u - LANDS) * 6));
    } else if (this.chosen < 0) place(gem, x, y, CROWN, 0);
    else place(gem, x + this.worry.v, y - KING * 0.9 - Math.abs(king.squash.v) * 6 + this.worry.v * 1.4, CROWN, this.worry.v * 9);

    const words = this.part("words");
    const [before, after] = [this.part("old"), this.part("new")];
    const move = u === null ? 0 : smoothstep(LEAVES, HOME - 0.04, u);
    words.style.opacity = u === null ? "" : "0";
    // His word leaves the list with him, so it never shows twice.
    menu.toggleAttribute("data-leaving", move > 0);
    before.style.visibility = after.style.visibility = u === null ? "hidden" : "visible";
    if (u === null) return;
    before.style.opacity = (1 - clamp(move * 2.2)).toFixed(3);
    before.style.transform = `translateY(${(move * 16).toFixed(2)}px)`;
    after.style.opacity = move > 0 ? "1" : "0";
    after.style.transform = `translateY(${((this.place.y - y) * (1 - move)).toFixed(2)}px)`;
  }
}

function firstEnabledIndex(options: readonly SelectOption[]): number {
  return options.findIndex((opt) => !opt.disabled);
}

function lastEnabledIndex(options: readonly SelectOption[]): number {
  for (let i = options.length - 1; i >= 0; i--) {
    if (!options[i]?.disabled) return i;
  }
  return -1;
}

function nextEnabledIndex(options: readonly SelectOption[], from: number, step: 1 | -1): number {
  const len = options.length;
  if (len === 0) return -1;
  for (let offset = 1; offset <= len; offset++) {
    const idx = (from + step * offset + len) % len;
    if (!options[idx]?.disabled) return idx;
  }
  return -1;
}

export const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select(
  {
    label,
    placeholder = "Select an option",
    value,
    defaultValue = "",
    onValueChange,
    options,
    disabled = false,
    size = "default",
    className = "",
    style,
    onKeyDown,
    ...props
  },
  forwardedRef,
) {
  const [selectedValue, setSelectedValue] = useControllableState<string>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const activeIndexRef = useRef(-1);
  activeIndexRef.current = activeIndex;
  const triggerId = useId();
  const listId = useId();

  const inertRef = useInertRef<HTMLDivElement>(!open);

  const setTriggerRef = useMemo(
    () => mergeRefs<HTMLButtonElement>(forwardedRef, triggerRef),
    [forwardedRef],
  );
  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === selectedValue),
    [options, selectedValue],
  );
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const [stage, scene] = useScene<HTMLDivElement, CrownScene>(() => new CrownScene(selectedIndex));

  const getInitialActiveIndex = useCallback(
    (preferEnd = false): number => {
      if (selectedIndex >= 0 && !options[selectedIndex]?.disabled) return selectedIndex;
      return preferEnd ? lastEnabledIndex(options) : firstEnabledIndex(options);
    },
    [options, selectedIndex],
  );

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const openMenu = useCallback(
    (preferEnd = false) => {
      if (disabled) return;
      const initial = getInitialActiveIndex(preferEnd);
      activeIndexRef.current = initial;
      setActiveIndex(initial);
      setOpen(true);
    },
    [disabled, getInitialActiveIndex],
  );

  const selectOption = useCallback(
    (index: number) => {
      const opt = options[index];
      if (!opt || opt.disabled || disabled) return;
      scene.crown(index, selected?.label ?? placeholder, opt.label);
      setSelectedValue(opt.value);
      closeMenu(true);
    },
    [closeMenu, disabled, options, placeholder, scene, selected, setSelectedValue],
  );

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useIsomorphicLayoutEffect(() => scene.set(selectedIndex), [scene, selectedIndex]);
  useIsomorphicLayoutEffect(() => scene.show(open), [scene, open]);
  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    const option = stage.current?.querySelectorAll<HTMLElement>('[role="option"]')[activeIndex];
    option?.scrollIntoView?.({ block: "nearest" });
    scene.highlight(activeIndex);
  }, [scene, stage, open, activeIndex, options]);

  // Close when clicking outside the select root.
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const onOutside = (event: Event) => {
      const target = event.target as Node | null;
      if (target && rootRef.current?.contains(target)) return;
      closeMenu(false);
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("mousedown", onOutside);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("mousedown", onOutside);
    };
  }, [closeMenu, open]);

  const handleTriggerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      switch (event.key) {
        case "ArrowDown": {
          event.preventDefault();
          if (!open) openMenu(false);
          else {
            const next = activeIndex >= 0 ? nextEnabledIndex(options, activeIndex, 1) : firstEnabledIndex(options);
            if (next >= 0) setActiveIndex(next);
          }
          break;
        }
        case "ArrowUp": {
          event.preventDefault();
          if (!open) openMenu(true);
          else {
            const prev = activeIndex >= 0 ? nextEnabledIndex(options, activeIndex, -1) : lastEnabledIndex(options);
            if (prev >= 0) setActiveIndex(prev);
          }
          break;
        }
        case "Home": {
          event.preventDefault();
          const first = firstEnabledIndex(options);
          if (!open) {
            activeIndexRef.current = first;
            setActiveIndex(first);
            setOpen(true);
          } else if (first >= 0) {
            setActiveIndex(first);
          }
          break;
        }
        case "End": {
          event.preventDefault();
          const last = lastEnabledIndex(options);
          if (!open) {
            activeIndexRef.current = last;
            setActiveIndex(last);
            setOpen(true);
          } else if (last >= 0) {
            setActiveIndex(last);
          }
          break;
        }
        case "Enter":
        case " ": {
          event.preventDefault();
          if (!open) {
            openMenu(false);
          } else if (activeIndex >= 0 && !options[activeIndex]?.disabled) {
            selectOption(activeIndex);
          } else {
            closeMenu(true);
          }
          break;
        }
        case "Escape": {
          if (open) {
            event.preventDefault();
            closeMenu(true);
          }
          break;
        }
        case "Tab": {
          if (open) closeMenu(false);
          break;
        }
        default:
          break;
      }
    },
    [activeIndex, closeMenu, disabled, open, openMenu, options, selectOption],
  );

  const handleRootKeyDown = useMemo(
    () =>
      composeHandlers(onKeyDown, (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape" && open && !event.defaultPrevented) {
          event.preventDefault();
          closeMenu(true);
        }
      }),
    [closeMenu, onKeyDown, open],
  );

  return (
    <div
      {...props}
      ref={rootRef}
      className={`tm tm-group tm-select ${className}`}
      data-size={size}
      data-open={open || undefined}
      data-disabled={disabled || undefined}
      style={style}
      onKeyDown={handleRootKeyDown}
    >
      {label ? (
        <label className="tm-label" htmlFor={triggerId}>
          {label}
        </label>
      ) : null}
      <div ref={stage} className="tm-select-stage">
        <button
          ref={setTriggerRef}
          id={triggerId}
          type="button"
          className="tm-select-trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined}
          disabled={disabled}
          onKeyDown={handleTriggerKeyDown}
          onClick={() => {
            if (disabled) return;
            if (open) closeMenu(false);
            else openMenu(false);
          }}
        >
          <span data-p="words" className={selected ? "tm-select-value" : "tm-select-placeholder"}>
            {selected ? selected.label : placeholder}
          </span>
          <svg data-p="caret" className="tm-select-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.25L6 7.75L9.5 4.25" /></svg>
        </button>
        <div
          ref={inertRef}
          data-p="menu"
          id={listId}
          role="listbox"
          className="tm-select-menu"
          aria-label={label ?? placeholder}
          onScroll={() => scene.refresh()}
        >
          {options.map((opt, i) => {
            const isSelected = opt.value === selectedValue;
            const isHighlighted = open && i === activeIndex;
            return (
              <button
                key={opt.value}
                id={`${listId}-opt-${i}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={opt.disabled}
                data-highlighted={isHighlighted || undefined}
                data-disabled={opt.disabled || undefined}
                className="tm-select-option"
                tabIndex={-1}
                onPointerEnter={() => {
                  if (opt.disabled || disabled) return;
                  setActiveIndex(i);
                }}
                onClick={() => selectOption(i)}
              >
                <span className="tm-select-option-label">{opt.label}</span>
                {opt.description ? (
                  <span className="tm-select-option-desc">{opt.description}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {/* The crown and the chosen word travel above the field and the list. */}
        <div className="tm-select-air" aria-hidden="true">
          <span data-p="old" className="tm-select-fly" />
          <span data-p="new" className="tm-select-fly" />
          <svg className="tm-stage">
            <InkShape name="king" />
            <InkShape name="heir" />
            <g data-p="crown">
              <path className="tm-select-crown" d="M-10 3L-12-8L-5.5-3.5L0-11L5.5-3.5L12-8L10 3Z" />
              <circle className="tm-crown-gem" cy="-1" r="1.9" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
});
Select.displayName = "Select";
