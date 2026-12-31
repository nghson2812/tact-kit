import * as React from "react";
import { cn } from "./cn";

export interface SparklesTextProps {
  children: React.ReactNode;
  className?: string;
  sparklesCount?: number;
  colors?: {
    first: string;
    second: string;
  };
}

/**
 * Quiet editorial text wrapper. Animated sparkle stars are retired in
 * calm typography conveys clear states cleanly.
 */
export function SparklesText({
  children,
  className,
}: SparklesTextProps) {
  return <span className={cn("inline-block", className)}>{children}</span>;
}
