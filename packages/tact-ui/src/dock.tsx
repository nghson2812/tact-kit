import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from "react";
import { LazyMotion, domMax, m } from "motion/react";
import { cn } from "./cn";
import { usePrefersReducedMotion } from "./reduced-motion";

type DockContextValue = {
  reduced: boolean;
  layoutId: string;
};

const DockContext = createContext<DockContextValue | null>(null);

/**
 * Floating ("fly") architectural mobile dock. Detached from screen edges with
 * one cohesive layoutId spring on the sapphire active capsule and subtle press
 * feedback, without pointer-proximity zoom distortion.
 */
export function Dock({
  className,
  children,
  indicatorId = "dock-active-indicator",
  ...props
}: ComponentProps<"nav"> & { indicatorId?: string }) {
  const reduced = usePrefersReducedMotion();

  return (
    <LazyMotion features={domMax} strict>
      <DockContext.Provider value={{ reduced, layoutId: indicatorId }}>
        <nav
          data-slot="dock"
          data-reduced-motion={reduced ? "true" : undefined}
          className={cn(className)}
          {...props}
        >
          {children}
        </nav>
      </DockContext.Provider>
    </LazyMotion>
  );
}

/**
 * One equal tab slot inside the floating mobile dock. Renders a shared
 * layoutId spring sapphire active plate behind the selected route.
 */
export function DockItem({
  active = false,
  className,
  layoutId,
  children,
}: {
  active?: boolean;
  className?: string;
  layoutId?: string;
  children: ReactNode;
}) {
  const ctx = useContext(DockContext);
  const reduced = ctx?.reduced ?? true;
  const resolvedLayoutId = layoutId ?? ctx?.layoutId ?? "dock-active-indicator";

  return (
    <m.div
      data-slot="dock-item"
      data-active={active ? "true" : undefined}
      className={cn(
        "relative flex min-w-0 items-stretch justify-center [&>*:not([data-slot=dock-indicator])]:relative [&>*:not([data-slot=dock-indicator])]:z-10",
        active && "[&>*:not([data-slot=dock-indicator])]:text-pill-active-foreground",
        className,
      )}
      whileTap={reduced ? undefined : { scale: 0.95 }}
      transition={
        reduced
          ? { duration: 0 }
          : { type: "spring", stiffness: 520, damping: 34, mass: 0.6 }
      }
    >
      {active && (
        <m.span
          layoutId={resolvedLayoutId}
          data-slot="dock-indicator"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0.5 rounded-full bg-pill-active shadow-[0_4px_14px_-3px_color-mix(in_srgb,var(--pill-active)_55%,transparent)]"
          transition={
            reduced
              ? { duration: 0 }
              : { type: "spring", stiffness: 460, damping: 34 }
          }
        />
      )}
      {children}
    </m.div>
  );
}
