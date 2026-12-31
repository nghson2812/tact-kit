import { CircleNotch } from "@phosphor-icons/react";
import { cn } from "./cn";

/**
 * One loading icon: a 16px CircleNotch. It stops moving when the device asks
 * for less motion (motion-safe:animate-spin).
 */
export function LoadingIcon({ className }: { className?: string }) {
  return (
    <CircleNotch
      aria-hidden="true"
      size={16}
      className={cn("shrink-0 motion-safe:animate-spin", className)}
    />
  );
}
