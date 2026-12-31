import * as React from "react";
import { cn } from "./cn";

export type KineticTextElement = "h1" | "h2" | "h3" | "p" | "span";

export interface KineticTextProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  text: string;
  as?: KineticTextElement;
}

/**
 * Calm editorial heading wrapper. Keeps full semantic fidelity without
 * per-character hover weight jitter.
 */
export function KineticText({
  text,
  as: Component = "span",
  className,
  ...props
}: KineticTextProps) {
  return (
    <Component
      data-slot="kinetic-text"
      className={cn(Component === "span" ? "inline-block" : "block", className)}
      {...props}
    >
      {text}
    </Component>
  );
}
