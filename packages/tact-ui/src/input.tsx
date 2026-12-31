import * as React from "react";
import { cn } from "./cn";
import { textFieldLook } from "./text-field";

/** iOS gives date and time controls their own width. Without this they overflow a narrow card. */
const pickerLook = "block min-w-0 max-w-full appearance-none [&::-webkit-date-and-time-value]:text-left";
const pickerTypes = new Set(["date", "time", "datetime-local", "month", "week"]);

type InputProps = React.ComponentProps<"input"> & {
  /** One quiet action at the right edge of the field, inside its border. Use `InputAction`. */
  action?: React.ReactNode;
  /** The room the text leaves for `action`. Use "label" when the action shows words. */
  actionWidth?: "icon" | "label";
};

/** The shared single-line text field. Use it inside `Field` for the label, help, and error. */
export function Input({ className, action, actionWidth = "icon", ...props }: InputProps) {
  const field = <input data-slot="input" className={cn(textFieldLook, pickerTypes.has(props.type ?? "") && pickerLook, action && (actionWidth === "label" ? "pr-28" : "pr-14"), className)} {...props} />;
  if (!action) return field;
  return <span data-slot="input-action-slot" className="relative block w-full min-w-0">{field}{action}</span>;
}
