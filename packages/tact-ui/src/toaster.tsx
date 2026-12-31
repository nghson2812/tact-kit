import { controlHeight, pillCorner } from "./control-size";
import { useEffect, useState } from "react";
import {
  Toaster as Sonner,
  toast as sonnerToast,
  type ExternalToast,
} from "sonner";
import { ArrowUUpLeft, CheckCircle, Info, X, XCircle } from "@phosphor-icons/react";
import { uiStrings } from "./strings";

export const TOAST_DURATION_MS = 5000;
export const TOAST_UNDO_DURATION_MS = 10000;

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  /** Optional single action button shown beside the message. */
  action?: ToastAction;
  /** Marks an Undo action so the toast stays for 10 s instead of 5 s. */
  undo?: boolean;
  /** Override duration in milliseconds. */
  duration?: number;
  /** Optional stable toast ID. */
  id?: string | number;
  /** Called when the toast closes automatically after its duration. */
  onAutoClose?: () => void;
  /** Called when the owner dismisses the toast. */
  onDismiss?: () => void;
  /** Move keyboard focus to the action button once the toast shows. */
  focusAction?: boolean;
}

// The page code below the toast list is far from the toast in tab order, so a
// keyboard owner who just decided something needs focus on Undo.
const ACTION_MARK = "data-toast-action";
// The toast list shows in a later task. Five seconds covers a starved device (a
// late render measured 2.5 s) and keeps no watcher on the page after a close.
// The limit never depends on the toast duration, which can be Infinity.
export const FOCUS_REQUEST_LIMIT_MS = 5000;
// One pending request at a time: a second request cancels the first.
let cancelPendingFocus: (() => void) | null = null;

// Sonner adds the toast in a later task. A slow phone or a busy PC can add it
// after any fixed number of frames, so the button is watched, not polled. A
// late toast must never take the focus from an owner who already does something
// else: a key, a pointer down, or focus on another real control cancels the
// request. The decided row leaves the page, so the loss of focus to the page
// body is not an owner action.
function focusToastAction(mark: string) {
  if (typeof document === "undefined" || typeof MutationObserver !== "function")
    return;
  cancelPendingFocus?.();
  const selector = `[${ACTION_MARK}="${mark}"]`;
  const findButton = () =>
    document.querySelector<HTMLElement>(selector)?.closest("button") ?? null;

  const shown = findButton();
  if (shown) {
    shown.focus();
    return;
  }

  const isOwnerControl = (node: Element | null) =>
    node !== null && node !== document.body && node !== document.documentElement;
  // The owner has done nothing since the request while the focus still sits
  // where it was, or on the page body after the decided row disappeared.
  const ownerIsIdle = () => {
    const active = document.activeElement;
    return active === requested || !isOwnerControl(active);
  };
  const requested = document.activeElement;
  const observer = new MutationObserver(() => {
    const button = findButton();
    if (!button) return;
    const idle = ownerIsIdle();
    stop();
    if (idle) button.focus();
  });
  const onFocusIn = (event: FocusEvent) => {
    if (isOwnerControl(event.target as Element | null)) stop();
  };
  const stop = () => {
    observer.disconnect();
    clearTimeout(limit);
    document.removeEventListener("keydown", stop, true);
    document.removeEventListener("pointerdown", stop, true);
    document.removeEventListener("focusin", onFocusIn, true);
    if (cancelPendingFocus === stop) cancelPendingFocus = null;
  };
  const limit = setTimeout(stop, FOCUS_REQUEST_LIMIT_MS);
  observer.observe(document.body ?? document.documentElement, {
    childList: true,
    subtree: true,
  });
  document.addEventListener("keydown", stop, true);
  document.addEventListener("pointerdown", stop, true);
  document.addEventListener("focusin", onFocusIn, true);
  cancelPendingFocus = stop;
}

function useIsDesktop() {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(min-width: 48rem)").matches
      : true,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function")
      return;
    const mq = window.matchMedia("(min-width: 48rem)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

function buildOptions(
  defaultDuration: number,
  options?: ToastOptions,
  mark?: string,
): ExternalToast {
  const isUndo = Boolean(options?.undo);
  const duration =
    options?.duration ?? (isUndo ? TOAST_UNDO_DURATION_MS : defaultDuration);
  return {
    id: options?.id,
    duration,
    closeButton: true,
    onAutoClose: options?.onAutoClose ? () => options.onAutoClose!() : undefined,
    onDismiss: options?.onDismiss ? () => options.onDismiss!() : undefined,
    action: options?.action
      ? {
          label: isUndo ? (
            <span
              className="inline-flex items-center gap-1.5"
              {...{ [ACTION_MARK]: mark }}
            >
              <ArrowUUpLeft aria-hidden size={16} />
              {options.action.label}
            </span>
          ) : (
            options.action.label
          ),
          onClick: () => options.action!.onClick(),
        }
      : undefined,
  };
}

function show(
  make: (message: string, data: ExternalToast) => string | number,
  defaultDuration: number,
  message: string,
  options?: ToastOptions,
) {
  const mark = options?.focusAction ? crypto.randomUUID() : undefined;
  const id = make(message, buildOptions(defaultDuration, options, mark));
  if (mark && options?.action) focusToastAction(mark);
  return id;
}

export const toast = {
  success: (message: string, options?: ToastOptions) =>
    show(sonnerToast.success, TOAST_DURATION_MS, message, options),
  info: (message: string, options?: ToastOptions) =>
    show(sonnerToast.info, TOAST_DURATION_MS, message, options),
  error: (message: string, options?: ToastOptions) =>
    show(sonnerToast.error, Infinity, message, options),
  dismiss: (id?: string | number) => sonnerToast.dismiss(id),
};

export function Toaster() {
  const isDesktop = useIsDesktop();
  // The tab bar is exactly --tabbar-height plus the safe area (style.css), so
  // the gap above it is a true 1 rem. PwaOverlays sets --overlay-stack-offset
  // to its own height while a prompt shows, so toasts sit above the prompts.
  const phoneBottom =
    "calc(var(--tabbar-height) + env(safe-area-inset-bottom) + 1rem + var(--overlay-stack-offset, 0px))";
  const desktopBottom =
    "calc(var(--page-gutter) + var(--overlay-stack-offset, 0px))";

  return (
    <Sonner
      position={isDesktop ? "bottom-right" : "bottom-center"}
      offset={
        isDesktop
          ? { bottom: desktopBottom, right: "var(--page-gutter)" }
          : { bottom: phoneBottom }
      }
      mobileOffset={{
        bottom: phoneBottom,
        left: "1rem",
        right: "1rem",
      }}
      gap={8}
      closeButton
      icons={{
        success: (
          <CheckCircle aria-hidden size={20} className="text-success" />
        ),
        info: (
          <Info aria-hidden size={20} className="text-info" />
        ),
        error: (
          <XCircle aria-hidden size={20} className="text-destructive" />
        ),
        close: <X aria-hidden size={18} />,
      }}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: uiStrings.close,
        classNames: {
          toast:
            "group flex w-full items-center gap-3 rounded-(--radius-control-facing) border border-rim bg-popover p-4 text-popover-foreground shadow-float type-body",
          content: "grow min-w-0",
          title: "type-body text-popover-foreground",
          description: "type-caption text-muted-foreground",
          icon: "shrink-0 flex size-5 items-center justify-center",
          actionButton:
            `inline-flex shrink-0 items-center justify-center ${controlHeight} ${pillCorner} tact-outline px-3 type-label text-foreground transition-[background-color,border-color,color,transform] duration-fast ease-standard hover:bg-accent motion-safe:active:translate-y-px active:duration-instant focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`,
          cancelButton:
            `inline-flex shrink-0 items-center justify-center ${controlHeight} ${pillCorner} px-3 type-label text-muted-foreground transition-[background-color,color] duration-fast ease-standard hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`,
          closeButton:
            "order-last inline-flex size-11 shrink-0 items-center justify-center rounded-(--radius-small-facing) text-muted-foreground transition-[background-color,color] duration-fast ease-standard hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        },
      }}
    />
  );
}
