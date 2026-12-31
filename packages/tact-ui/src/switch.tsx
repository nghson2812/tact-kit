import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "./cn";

/**
 * Tactile pill switch (44 x 24px visual track, 44px touch envelope).
 */
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer relative inline-flex h-6 w-11 shrink-0 items-center tact-switch rounded-full border border-input bg-secondary transition-[background-color,border-color,outline-color] duration-fast ease-standard before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:border-(--switch-edge) data-[state=checked]:bg-(--switch-track)",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="ui-switch-thumb pointer-events-none grid size-[18px] translate-x-0.5 place-items-center rounded-full transition-transform duration-fast ease-enter motion-reduce:transition-none data-[state=checked]:translate-x-[1.375rem]" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
