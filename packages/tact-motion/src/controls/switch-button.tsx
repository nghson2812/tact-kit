import { useEffect, useRef, useState, type ComponentProps, type PointerEvent } from "react";
import { useScene, type Scene, type Size } from "./scene.ts";

/** What every switch on a track can do. */
export type SwitchLike = Scene & {
  /** False for a switch without a track. A finger that moves a little still taps it. */
  readonly slides?: boolean;
  /** Where the thumb is now, in stage units. */
  readonly thumb: number;
  flip: (on: boolean) => void;
  drag: (x: number) => void;
  /** Let go. It returns the side that the thumb goes to. */
  release: () => boolean;
  point: (hover: boolean) => void;
  press?: (down: boolean) => void;
};

export type SwitchProps = Omit<ComponentProps<"button">, "onChange" | "value"> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** With a name, the switch sends its value in a form. */
  value?: string;
  size?: Size;
};

/** The button of a switch: a press, a drag, the keyboard, and the value in a form. */
export function SwitchButton({ make, checked, defaultChecked = false, onCheckedChange, className = "", name, value = "on", children, ...props }: Omit<SwitchProps, "size"> & { make: (on: boolean) => SwitchLike }) {
  const [own, setOwn] = useState(defaultChecked);
  const on = checked ?? own;
  const [root, scene] = useScene<HTMLButtonElement, SwitchLike>(() => make(on));
  const press = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);
  useEffect(() => scene.flip(on), [on, scene]);

  const change = (next: boolean) => {
    if (next === on) return;
    if (checked === undefined) setOwn(next);
    onCheckedChange?.(next);
  };
  const drop = () => {
    scene.press?.(false);
    if (press.current?.moved) {
      skipClick.current = true;
      setTimeout(() => (skipClick.current = false));
      change(scene.release());
    }
    press.current = null;
  };
  return (
    <button
      {...props}
      ref={root}
      type="button"
      role="switch"
      aria-checked={on}
      className={`tm ${className}`}
      onClick={() => !skipClick.current && change(!on)}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0 || !event.isPrimary) return;
        press.current = { x: event.clientX, from: scene.thumb, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
        scene.press?.(true);
      }}
      onPointerMove={(event) => {
        const start = press.current;
        if (!start || scene.slides === false) return;
        const moved = event.clientX - start.x;
        if (Math.abs(moved) > 5) start.moved = true;
        if (start.moved) scene.drag(start.from + moved / scene.s);
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onPointerEnter={(event) => event.pointerType === "mouse" && scene.point(true)}
      onPointerLeave={() => scene.point(false)}
    >
      {children}
      {name && <input type="hidden" name={name} value={value} disabled={!on} />}
    </button>
  );
}
