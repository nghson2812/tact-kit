import * as React from "react";

type AutoFocusHandler = (event: Event) => void;

/**
 * Radix returns focus only to its own Trigger part. Apps that open dialogs
 * from state, with no Trigger. This hook remembers the focused element at
 * open time and focuses it again at close time. Pass the result to the
 * `onOpenAutoFocus` and `onCloseAutoFocus` props of a Radix Content part.
 */
export function useFocusReturn(handlers?: {
  onOpenAutoFocus?: AutoFocusHandler;
  onCloseAutoFocus?: AutoFocusHandler;
}) {
  const previous = React.useRef<HTMLElement | null>(null);
  const { onOpenAutoFocus, onCloseAutoFocus } = handlers ?? {};
  return {
    onOpenAutoFocus(event: Event) {
      onOpenAutoFocus?.(event);
      const active = document.activeElement;
      previous.current =
        active instanceof HTMLElement && active !== document.body
          ? active
          : null;
    },
    onCloseAutoFocus(event: Event) {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented) return;
      const target = previous.current;
      previous.current = null;
      if (target?.isConnected) {
        event.preventDefault();
        target.focus();
      }
    },
  };
}
