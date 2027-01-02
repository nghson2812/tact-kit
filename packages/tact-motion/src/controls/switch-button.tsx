"use client";
import * as React from "react";
import { useEffect, useRef, type ComponentProps, type PointerEvent } from "react";
import { useScene, type Scene } from "./scene.ts";
import { composeEventHandlers, mergeRefs, useControllableState } from "./utils.ts";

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

export type SwitchButtonProps = Omit<ComponentProps<"button">, "onChange" | "value"> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** With a name, the switch sends its value in a form. */
  value?: string;
  /** Build the scene that draws this switch. */
  make: (on: boolean) => SwitchLike;
};

/** The button of a switch: a press, a drag, the keyboard, and the value in a form. */
export const SwitchButton = React.forwardRef<HTMLButtonElement, SwitchButtonProps>(function SwitchButton(
  {
    make,
    checked,
    defaultChecked = false,
    onCheckedChange,
    className = "",
    name,
    value = "on",
    children,
    onClick,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerEnter,
    onPointerLeave,
    ...props
  },
  forwardedRef,
) {
  const [on, setOn] = useControllableState<boolean>({
    value: checked,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });
  const [root, scene] = useScene<HTMLButtonElement, SwitchLike>(() => make(on));
  const press = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);
  const skipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mergedRef = React.useMemo(() => mergeRefs<HTMLButtonElement>(root, forwardedRef), [root, forwardedRef]);

  useEffect(() => {
    scene.flip(on);
  }, [on, scene]);

  useEffect(
    () => () => {
      if (skipTimer.current !== null) {
        clearTimeout(skipTimer.current);
        skipTimer.current = null;
      }
    },
    [],
  );

  const change = (next: boolean) => {
    setOn(next);
  };
  const drop = () => {
    scene.press?.(false);
    if (press.current?.moved) {
      skipClick.current = true;
      if (skipTimer.current !== null) clearTimeout(skipTimer.current);
      skipTimer.current = setTimeout(() => {
        skipClick.current = false;
        skipTimer.current = null;
      });
      change(scene.release());
    }
    press.current = null;
  };

  const handleClick = composeEventHandlers<React.MouseEvent<HTMLButtonElement>>(
    onClick,
    () => {
      if (!skipClick.current) change(!on);
    },
    true,
  );
  const handlePointerDown = composeEventHandlers<PointerEvent<HTMLButtonElement>>(onPointerDown, (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    press.current = { x: event.clientX, from: scene.thumb, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    scene.press?.(true);
  });
  const handlePointerMove = composeEventHandlers<PointerEvent<HTMLButtonElement>>(onPointerMove, (event) => {
    const start = press.current;
    if (!start || scene.slides === false) return;
    const moved = event.clientX - start.x;
    if (Math.abs(moved) > 5) start.moved = true;
    if (start.moved) scene.drag(start.from + moved / scene.s);
  });
  const handlePointerUp = composeEventHandlers<PointerEvent<HTMLButtonElement>>(onPointerUp, () => drop());
  const handlePointerCancel = composeEventHandlers<PointerEvent<HTMLButtonElement>>(onPointerCancel, () => drop());
  const handlePointerEnter = composeEventHandlers<PointerEvent<HTMLButtonElement>>(onPointerEnter, (event) => {
    if (event.pointerType === "mouse") scene.point(true);
  });
  const handlePointerLeave = composeEventHandlers<PointerEvent<HTMLButtonElement>>(onPointerLeave, () => scene.point(false));

  return (
    <button
      {...props}
      ref={mergedRef}
      type="button"
      role="switch"
      aria-checked={on}
      className={`tm ${className}`}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      {children}
      {name && <input type="hidden" name={name} value={value} disabled={!on} />}
    </button>
  );
});
