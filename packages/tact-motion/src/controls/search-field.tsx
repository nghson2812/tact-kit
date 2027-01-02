"use client";
import * as React from "react";
import type { ComponentProps } from "react";
import { caretX } from "./caret.ts";
import { Ink, InkShape } from "./ink.tsx";
import { FoundNote, Magnifier, Sparkles, drawSparkles, place } from "./things.tsx";
import { Scene, clamp, prefersReduced, smoothstep, snapSpring, tune, useScene, type Size } from "./scene.ts";
import { composeHandlers, mergeRefs, useControllableState, useIsomorphicLayoutEffect } from "./utils.ts";

export type SearchStatus = "idle" | "searching" | "found" | "empty";
const HOME_X = 28;
const HOME_Y = 26;
const UNDER = 82;
const PEEK = -11;
const DUCK = 32;
/** Ink stands on the top edge of the field. */
const RIM = -19;

/** Ink dives under the field and hunts with a magnifying glass. A result makes him climb on top and show it. */
class SearchScene extends Scene {
  ink = new Ink(this, "ink", HOME_X, HOME_Y, 19);
  /** The same Ink, seen behind the field. Only one of the two is ever visible. */
  scout = new Ink(this, "scout", 0, DUCK, 19);
  status: SearchStatus = "idle";
  focused = false;
  caret = 0;
  private behind = false;
  /** After a find: he climbs out, shows the note, and jumps home over the front of the field. */
  private cheer: "no" | "show" | "leap" = "no";
  private note = this.spring(0, 330, 17);
  private badge = this.spring(0, 300, 19);
  private lens = this.spring(0, 320, 22);
  private spark = -9;
  private spot = 0;

  constructor() {
    super();
    this.scout.grounded = false;
    this.ink.grounded = false;
    this.ink.walls = [4, Infinity];
  }

  set(status: SearchStatus) {
    if (status === this.status) return;
    this.status = status;
    this.badge.t = 0;
    if (status === "searching") return this.dive();
    this.drop("dive");
    if (this.cheer === "leap") return;
    if (this.cheer === "show" && status !== "found") return this.leap();
    if (this.behind && status === "found") return this.climb();
    if (this.behind) {
      // He has the answer. One quick look out, then down and home.
      this.scout.feel(status === "empty" ? "sad" : "normal");
      this.lens.t = 0;
      this.scout.look(0, 0);
      this.drop("left", "right", "next");
      this.cue("duck", 0.2, () => tune(this.scout.y, DUCK, 420, 34));
      this.cue("home", 0.36, () => this.surface());
    } else this.surface();
  }
  private dive() {
    const { ink } = this;
    this.drop("calm", "shake1", "shake2", "shake3", "home", "duck");
    // In the air he first has to land. Then he dives again.
    if (this.cheer === "leap") return;
    if (this.cheer === "show") {
      this.cheer = "no";
      this.note.t = 0;
      this.badge.t = 0;
      this.drop("leap", "smile");
      tune(this.scout.y, DUCK, 300, 28);
      this.cue("next", 0.2, () => this.peek());
      return;
    }
    if (this.behind) return this.peek();
    ink.feel("determined");
    ink.look(0.4, 0.5);
    ink.squash.t = 0.16;
    ink.tilt.t = 0;
    if (prefersReduced()) {
      // Without motion he stays home and reads.
      ink.squash.t = 0;
      tune(ink.y, HOME_Y, 230, 19);
      return this.wake();
    }
    this.cue("dive", 0.1, () => {
      ink.squash.t = -0.1;
      ink.y.d -= 260;
      tune(ink.y, UNDER, 190, 20);
    });
  }
  private peek() {
    const { scout } = this;
    if (!this.behind) return;
    const spots = [0.42, 0.78, 0.58, 0.9, 0.34];
    snapSpring(scout.x, clamp(this.w * spots[this.spot++ % spots.length]!, 60, this.w - 34));
    scout.feel("inspect");
    this.lens.t = 1;
    scout.look(-0.9, 0.7);
    tune(scout.y, PEEK, 330, 20);
    this.cue("right", 0.26, () => scout.look(0.9, 0.7));
    this.cue("duck", 0.52, () => tune(scout.y, DUCK, 420, 32));
    this.cue("next", 0.68, () => this.peek());
  }
  /** Found: one gasp, a quick grab below the edge, then up on the rim with the note in the air. */
  private climb() {
    const { scout } = this;
    this.cheer = "show";
    this.drop("right", "duck", "next", "home");
    this.lens.t = 0;
    scout.feel("shock");
    scout.look(0, 0.6);
    this.cue("duck", 0.13, () => tune(scout.y, DUCK - 6, 520, 38));
    this.cue("leap", 0.27, () => {
      scout.look(0, -0.7);
      tune(scout.y, RIM, 250, 15);
      scout.y.d -= 260;
      this.note.t = 1;
      this.cue("smile", 0.12, () => {
        scout.feel("joy");
        this.badge.t = 1;
        this.spark = this.time;
      });
      this.cue("leap", 0.85, () => this.leap());
    });
  }
  private leap() {
    const { scout } = this;
    this.cheer = "leap";
    this.drop("smile", "leap");
    scout.look(-0.6, 0);
    scout.kick(4);
    tune(scout.x, HOME_X, 74, 15);
    tune(scout.y, HOME_Y, 95, 15);
    scout.y.d = -330;
  }
  private land() {
    const { ink, scout } = this;
    this.cheer = "no";
    this.behind = false;
    // The Ink in the field takes over with the same place and speed.
    for (const axis of ["x", "y"] as const) {
      ink[axis].v = scout[axis].v;
      ink[axis].d = scout[axis].d * 0.5;
    }
    tune(ink.x, HOME_X, 260, 20);
    snapSpring(scout.y, DUCK);
    this.note.t = 0;
    ink.squash.t = 0;
    ink.kick(5);
    if (this.status === "searching") return this.dive();
    if (this.status !== "found") return this.surface();
    tune(ink.y, HOME_Y, 260, 20);
    ink.feel("joy");
    ink.look(0.5);
    this.badge.t = 1;
    this.cue("calm", 1.1, () => ink.feel("normal"));
  }
  private surface() {
    const { ink } = this;
    this.behind = false;
    this.drop("next", "duck", "right");
    snapSpring(this.scout.y, DUCK);
    ink.squash.t = 0;
    if (this.status === "empty") {
      ink.feel("sad");
      ink.look(0.2, 0.4);
      tune(ink.y, HOME_Y, 70, 14);
      // No words: a slow "no".
      [0.34, 0.5, 0.66].forEach((at, i) => this.cue(`shake${i + 1}`, at, () => {
        ink.look(i % 2 ? 0.9 : -0.9, 0.3);
        ink.tilt.t = i % 2 ? 9 : -9;
      }));
      this.cue("calm", 0.86, () => {
        ink.tilt.t = 0;
        ink.look(0.3, 0.6);
      });
      return;
    }
    tune(ink.y, HOME_Y, 230, 19);
    if (this.status === "found") {
      ink.feel("joy");
      ink.kick(-5);
      this.badge.t = 1;
      this.spark = this.time;
      this.cue("calm", 1, () => ink.feel("normal"));
    } else ink.feel("normal");
  }
  key(caret: number) {
    this.caret = caret / this.s;
    if (!this.behind && !this.quiet) this.ink.kick(1.7);
    this.wake();
  }
  focus(focused: boolean) {
    this.focused = focused;
    if (focused && !this.behind && this.ink.mood === "normal") {
      this.ink.y.d -= 170;
      this.ink.kick(-2);
    }
    this.wake();
  }

  protected override step() {
    const { ink } = this;
    if (this.status === "searching" && !this.behind && ink.y.t === UNDER && ink.y.v > 66) {
      this.behind = true;
      this.spot = 0;
      this.peek();
    }
    if (this.cheer === "leap" && Math.abs(this.scout.x.v - HOME_X) < 5 && this.scout.y.v > 8) this.land();
    if (ink.mood !== "normal") return;
    if (this.focused) ink.look(clamp(0.45 + this.caret / 420), 0.12);
    else ink.lookAt(this.pointer);
  }
  protected draw() {
    const { scout, ink } = this;
    const leaping = this.cheer === "leap";
    // Above the edge both layers look the same, so the change of layer never shows.
    const layer = this.part(leaping ? "front" : "back");
    const actor = this.part("actor");
    if (actor.parentNode !== layer) layer.append(actor);
    scout.alpha = this.behind ? 1 : 0;
    ink.alpha = this.behind ? 0 : 1;
    scout.draw();
    ink.draw();
    const holder = this.behind ? scout : ink;
    const lens = clamp(this.lens.v);
    place(this.part("lens"), scout.at.eyeX, scout.at.eyeY, this.behind ? lens * 1.35 : 0, 0);
    const lift = 33 + 5 * Math.max(0, this.note.v - 1);
    place(this.part("note"), holder.at.x, holder.at.y - lift, this.behind ? clamp(this.note.v, 0, 1.3) : 0, scout.x.d * 0.03 - 8);
    const spark = clamp((this.time - this.spark) / 0.6);
    drawSparkles(this.part("sparks"), holder.at.x, holder.at.y - (this.behind ? 33 : 0), this.quiet ? 1 : spark);
    const badge = this.part("badge");
    badge.style.opacity = clamp(this.badge.v).toFixed(3);
    badge.style.transform = `scale(${(0.6 + 0.4 * this.badge.v).toFixed(3)})`;
    badge.style.visibility = smoothstep(0, 0.1, this.badge.v) > 0 ? "visible" : "hidden";
  }
}

export type SearchFieldProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "size" | "ref"> & {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  status?: SearchStatus;
  /** The number of results. It shows in the field after a find. */
  count?: number;
  /** The result in words, for a screen reader. */
  message?: string;
  size?: Size;
  labels?: {
    clear?: string;
    searching?: string;
    found?: (count: number) => string;
    empty?: string;
  };
};

export const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { label, value, defaultValue, onValueChange, status = "idle", message, count, labels, size: scale = "default", className = "", style, id, onFocus, onBlur, onChange, onKeyDown, onSelect, ...props },
  forwardedRef,
) {
  const auto = React.useId();
  const key = id ?? auto;
  const input = React.useRef<HTMLInputElement>(null);
  const ref = React.useMemo(() => mergeRefs(forwardedRef, input), [forwardedRef]);
  const [current, setValue] = useControllableState<string>({ value, defaultValue: defaultValue ?? "", onChange: onValueChange });
  const [root, scene] = useScene<HTMLDivElement, SearchScene>(() => new SearchScene());
  React.useEffect(() => scene.set(status), [scene, status]);
  // Keep the last number while the badge fades out.
  const lastCount = React.useRef<number | undefined>(count);
  useIsomorphicLayoutEffect(() => {
    if (status === "found") lastCount.current = count;
  }, [status, count]);
  const shownCount = status === "found" ? count : lastCount.current;
  const clearLabel = labels?.clear ?? `Clear ${label.toLowerCase()}`;
  const foundText = (n: number | undefined) => (n === undefined ? (labels?.found ? labels.found(0) : "Found") : labels?.found ? labels.found(n) : `${n} found`);
  const live = message ?? (status === "searching" ? labels?.searching ?? "Searching" : status === "found" ? foundText(count) : status === "empty" ? labels?.empty ?? "No results" : "");
  const clear = () => {
    setValue("");
    scene.key(0);
    input.current?.focus();
  };
  return (
    <div className={`tm tm-group ${className}`} data-size={scale} style={style}>
      <label className="tm-label" htmlFor={key}>{label}</label>
      <div ref={root} className="tm-search">
        <svg className="tm-stage tm-behind" aria-hidden="true"><g data-p="back"><g data-p="actor"><Sparkles /><InkShape name="scout" /><Magnifier /><FoundNote /></g></g></svg>
        <div className="tm-field" data-status={status}>
          <input
            {...props}
            ref={ref}
            id={key}
            type="text"
            role="searchbox"
            enterKeyHint="search"
            autoComplete="off"
            value={current}
            onChange={composeHandlers(onChange, (event) => {
              setValue(event.target.value);
              scene.key(caretX(event.target));
            })}
            onSelect={composeHandlers(onSelect, (event) => {
              scene.caret = caretX(event.currentTarget) / scene.s;
              scene.wake();
            })}
            onKeyDown={composeHandlers(onKeyDown, (event) => {
              if (event.key === "Escape" && current) {
                event.preventDefault();
                clear();
              }
            })}
            onFocus={composeHandlers(onFocus, () => scene.focus(true))}
            onBlur={composeHandlers(onBlur, () => scene.focus(false))}
          />
          <span data-p="badge" className="tm-badge" aria-hidden="true">{foundText(shownCount)}</span>
          {current && (
            <button type="button" className="tm-clear" aria-label={clearLabel} onClick={clear}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          )}
          <svg className="tm-stage" aria-hidden="true"><InkShape name="ink" /></svg>
        </div>
        <svg className="tm-stage tm-front" aria-hidden="true"><g data-p="front" /></svg>
      </div>
      <span className="tm-sr" role="status" aria-live="polite">{live}</span>
    </div>
  );
});
