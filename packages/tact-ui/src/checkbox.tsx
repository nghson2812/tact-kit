import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check, Minus } from "@phosphor-icons/react";
import { cn } from "./cn";

export type CheckboxIndicatorState = {
  checked: boolean;
  indeterminate: boolean;
  phase: "idle" | "done" | "active";
};

/**
 * Circular checkbox (20px visual box, 44px touch envelope).
 */
function Checkbox({
  className,
  renderIndicator,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root> & {
  /** Optional state-driven indicator slot (for example, a @tact-kit/motion DotIndicator). */
  renderIndicator?: (state: CheckboxIndicatorState) => React.ReactNode;
}) {
  const isIndeterminate = props.checked === "indeterminate";
  const isChecked = props.checked === true;
  if (renderIndicator) {
    return (
      <CheckboxPrimitive.Root
        className={cn(
          "peer relative inline-flex size-6 shrink-0 items-center justify-center rounded-full before:absolute before:-inset-3 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        {...props}
      >
        {renderIndicator({
          checked: isChecked,
          indeterminate: isIndeterminate,
          phase: isIndeterminate ? "active" : isChecked ? "done" : "idle",
        })}
      </CheckboxPrimitive.Root>
    );
  }
  return (
    <CheckboxPrimitive.Root
      className={cn(
        "peer relative inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-input bg-card transition-[background-color,border-color,color,outline-color] duration-fast ease-standard before:absolute before:-inset-3 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive data-[state=checked]:border-pill-active data-[state=checked]:bg-pill-active data-[state=checked]:text-pill-active-foreground data-[state=indeterminate]:border-pill-active data-[state=indeterminate]:bg-pill-active data-[state=indeterminate]:text-pill-active-foreground",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center data-[state=checked]:animate-in data-[state=checked]:fade-in-0 data-[state=checked]:duration-fast data-[state=checked]:ease-standard motion-reduce:animate-none">
        {isIndeterminate ? (
          <Minus className="size-icon-sm" aria-hidden="true" />
        ) : (
          <Check className="size-icon-sm" aria-hidden="true" />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
