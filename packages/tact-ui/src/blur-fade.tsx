import * as React from "react";
import { cn } from "./cn";

export type BlurFadeDirection = "up" | "down" | "left" | "right";

export interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  duration?: number;
  delay?: number;
  offset?: number;
  direction?: BlurFadeDirection;
  inView?: boolean;
  inViewMargin?: string;
  blur?: string;
  trigger?: boolean;
}

/**
 * Clean pass-through wrapper. Scattered per-card blur pop-ins are retired
 * in favor of unified route-level editorial registration.
 */
export function BlurFade({ children, className }: BlurFadeProps) {
  return <div className={cn(className)}>{children}</div>;
}
