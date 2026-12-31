import * as React from "react";
import { cn } from "./cn";
import { textFieldLook } from "./text-field";

/** iOS gives date and time controls their own width. Without this they overflow a narrow card. */
const pickerLook = "block min-w-0 max-w-full appearance-none [&::-webkit-date-and-time-value]:text-left";
const pickerTypes = new Set(["date", "time", "datetime-local", "month", "week"]);

export type InputLeadingState = {
  focused: boolean;
  hasValue: boolean;
  phase: "idle" | "active";
};

type InputProps = React.ComponentProps<"input"> & {
  /** One quiet action at the right edge of the field, inside its border. Use `InputAction`. */
  action?: React.ReactNode;
  /** The room the text leaves for `action`. Use "label" when the action shows words. */
  actionWidth?: "icon" | "label";
  /** Optional state-driven leading slot (for example, a @tact-kit/motion DotSearchCompanion). */
  renderLeading?: (state: InputLeadingState) => React.ReactNode;
};

/** The shared single-line text field. Use it inside `Field` for the label, help, and error. */
export function Input({
  className,
  action,
  actionWidth = "icon",
  renderLeading,
  onFocus,
  onBlur,
  onChange,
  ...props
}: InputProps) {
  const [focused, setFocused] = React.useState(false);
  const [hasText, setHasText] = React.useState(Boolean(props.value ?? props.defaultValue));
  const hasValue = props.value !== undefined ? String(props.value).length > 0 : hasText;

  const field = (
    <input
      data-slot="input"
      className={cn(
        textFieldLook,
        pickerTypes.has(props.type ?? "") && pickerLook,
        renderLeading && "pl-10",
        action && (actionWidth === "label" ? "pr-28" : "pr-14"),
        className,
      )}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      onChange={(event) => {
        if (props.value === undefined) setHasText(event.target.value.length > 0);
        onChange?.(event);
      }}
      {...props}
    />
  );
  if (!action && !renderLeading) return field;
  return (
    <span data-slot="input-action-slot" className="relative block w-full min-w-0">
      {renderLeading && (
        <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center">
          {renderLeading({ focused, hasValue, phase: focused ? "active" : "idle" })}
        </span>
      )}
      {field}
      {action}
    </span>
  );
}
