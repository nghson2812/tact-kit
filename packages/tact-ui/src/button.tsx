import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { controlHeight, pillCorner } from "./control-size";

const variants = cva(
  `inline-flex ${controlHeight} ${pillCorner} items-center justify-center gap-2 px-3.5 type-label transition-[background-color,border-color,color,outline-color,transform] duration-fast ease-standard motion-safe:active:translate-y-px active:duration-instant disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`,
  {
    variants: {
      variant: {
        default:
          "tact-primary bg-primary-fill text-primary-fill-foreground hover:bg-primary-fill-hover active:bg-primary-fill-pressed",
        destructive:
          "border border-destructive bg-destructive text-destructive-foreground hover:bg-destructive-hover active:bg-destructive-pressed",
        outline:
          "tact-outline text-foreground hover:bg-accent active:bg-secondary",
        ghost:
          "border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground active:bg-secondary",
        // Whole-row editorial expander: flush surface, zero detent lift.
        row: "w-full items-start justify-start gap-stack-md rounded-none px-3 py-3 md:py-2.5 text-left motion-safe:active:translate-y-0",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Button({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      className={twMerge(clsx(variants({ variant }), className))}
      {...props}
    />
  );
}
