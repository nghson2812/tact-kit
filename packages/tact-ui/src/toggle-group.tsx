import * as React from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { cn } from "./cn";

type Option<T extends string> = { value: T; label: React.ReactNode };

/**
 * A single-choice filter. One option is always selected: pressing the chosen
 * option again changes nothing. The track is as wide as its options, also in a
 * stretched column. Touch targets stay at least 44px square.
 */
export function ToggleGroup<T extends string>({
  label,
  value,
  onChange,
  options,
  disabled = false,
  className,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly Option<T>[];
  disabled?: boolean;
  className?: string;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      aria-label={label}
      value={value}
      disabled={disabled}
      onValueChange={(next) => { if (next) onChange(next as T); }}
      className={cn("inline-flex w-fit max-w-full shrink-0 flex-wrap items-center gap-0.5 ui-segments rounded-full p-1", className)}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item
          key={option.value}
          value={option.value}
          className="inline-flex min-h-11 min-w-11 md:pointer-fine:min-h-7 md:pointer-fine:min-w-8 items-center justify-center gap-2 whitespace-nowrap ui-segment rounded-full border px-2.5 type-label text-xs font-medium text-muted-foreground transition-[background-color,color,border-color,outline-color] duration-fast ease-standard hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-pill-active data-[state=on]:font-semibold data-[state=on]:text-pill-active-foreground"
        >
          {option.label}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}
