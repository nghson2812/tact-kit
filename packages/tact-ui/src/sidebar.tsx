import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { SidebarSimple } from "@phosphor-icons/react";
import { cn } from "./cn";
import { Button } from "./button";
import { hasOpenDialog, isEditing } from "./shortcut-guards";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

/*
 * Sidebar, adapted from the shadcn/ui Radix sidebar.
 * Source: https://ui.shadcn.com/docs/components/radix/sidebar
 *
 * Changes from upstream:
 * - The inset variant only. The phone keeps the bottom tab bar, so the mobile
 *   Sheet is gone.
 * - The owner saves the desktop state in localStorage, so the provider takes
 *   the state from the app and writes no cookie.
 * - Only the parts the app uses are here: no sub menu, input, action, or
 *   skeleton.
 * - Widths come from the design tokens, not from inline variables.
 */

const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }
  return context;
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  // Uncontrolled use keeps the state here. The app passes `open` to save it.
  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = openProp ?? openState;

  const setOpen = React.useCallback(
    (value: boolean) => {
      if (onOpenChange) onOpenChange(value);
      else setOpenState(value);
    },
    [onOpenChange],
  );

  const toggleSidebar = React.useCallback(
    () => setOpen(!open),
    [open, setOpen],
  );

  // The width, the page offset, and the label fades start after the first
  // paint. A page load never animates.
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setReady(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Ctrl+B and Cmd+B flip the sidebar. A field or an open dialog keeps the
  // shortcut for itself.
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== SIDEBAR_KEYBOARD_SHORTCUT) return;
      if (!event.metaKey && !event.ctrlKey) return;
      if (isEditing(event.target) || hasOpenDialog()) return;
      event.preventDefault();
      toggleSidebar();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  const state = open ? "expanded" : "collapsed";
  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({ state, open, setOpen, toggleSidebar }),
    [state, open, setOpen, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <TooltipProvider delayDuration={0}>
        <div
          data-slot="sidebar-wrapper"
          data-ready={ready ? "true" : undefined}
          className={cn("group/sidebar-wrapper flex min-h-dvh w-full", className)}
          {...props}
        >
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  );
}

function Sidebar({ className, children, ...props }: React.ComponentProps<"div">) {
  const { state } = useSidebar();
  return (
    // A landmark, so that assistive tools find the content inside the panel.
    <aside
      data-slot="sidebar"
      data-state={state}
      data-collapsible={state === "collapsed" ? "icon" : ""}
      data-variant="inset"
      data-side="left"
      className="group peer hidden text-sidebar-foreground md:block"
    >
      {/* The gap holds the page offset. Its width animates with the panel. */}
      <div
        data-slot="sidebar-gap"
        className="relative w-(--sidebar-width) shrink-0 bg-transparent group-data-[collapsible=icon]:w-(--rail-width)"
      />
      <div
        data-slot="sidebar-container"
        className={cn(
          "fixed inset-y-0 left-0 z-20 hidden h-svh w-(--sidebar-width) p-3 pr-0 group-data-[collapsible=icon]:w-(--rail-width) md:flex",
          className,
        )}
        {...props}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="flex h-full w-full flex-col overflow-hidden rounded-(--radius-surface-facing) border border-rim bg-glass shadow-float backdrop-blur-xl"
        >
          {children}
        </div>
      </div>
    </aside>
  );
}

/** The header control. The app passes the label and the expanded state. */
function SidebarTrigger({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { toggleSidebar } = useSidebar();
  return (
    <Button
      data-sidebar="trigger"
      data-slot="sidebar-trigger"
      variant="ghost"
      className={cn(
        "size-11 md:size-8 pointer-coarse:md:size-11 shrink-0 px-0 text-foreground hover:bg-accent",
        className,
      )}
      onClick={(event) => {
        onClick?.(event);
        toggleSidebar();
      }}
      {...props}
    >
      <SidebarSimple size={18} aria-hidden="true" />
      <span className="sr-only">Toggle sidebar</span>
    </Button>
  );
}

/** The edge handle. It flips the sidebar and shows a 2px mark on hover. */
function SidebarRail({ className, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar();
  return (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      type="button"
      tabIndex={-1}
      aria-label="Toggle sidebar"
      title="Toggle sidebar"
      onClick={toggleSidebar}
      className={cn(
        "absolute inset-y-4 right-0 z-20 hidden w-2.5 cursor-w-resize sm:flex after:absolute after:inset-y-0 after:right-0.5 after:w-[2px] after:rounded-full hover:after:bg-primary/50 in-data-[state=collapsed]:cursor-e-resize",
        className,
      )}
      {...props}
    />
  );
}

/** The page panel. It sits after the sidebar gap. */
function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="sidebar-inset"
      // A block, not a flex column: centered page content must keep its full width.
      className={cn("relative w-full min-w-0 flex-1", className)}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn(
        "flex h-11 shrink-0 items-center overflow-hidden border-b border-border/60",
        className,
      )}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn(
        "flex shrink-0 flex-col gap-1 border-t border-border/60 py-2",
        className,
      )}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden py-1.5",
        className,
      )}
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn("relative flex w-full min-w-0 flex-col py-1", className)}
      {...props}
    />
  );
}

function SidebarGroupLabel({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-label"
      data-sidebar="group-label"
      className={cn(
        // Collapsed, the label lifts over the row above it, so it must never
        // hold the pointer that row needs.
        "flex h-6 shrink-0 items-center overflow-hidden px-5 text-[11px] font-medium tracking-[0.04em] whitespace-nowrap text-muted-foreground group-data-[collapsible=icon]:-mt-6 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:pointer-events-none",
        className,
      )}
      {...props}
    />
  );
}

function SidebarGroupContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn("w-full", className)}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn("flex w-full min-w-0 flex-col gap-0.5 px-1.5", className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn("group/menu-item relative", className)}
      {...props}
    />
  );
}

/*
 * One row. Inside the 60px collapsed glass card (58px interior), px-1.5 on the
 * menu leaves 46px (>= 44px touch target); px-3.5 padding centers an 18px icon
 * (14 + 18 + 14 = 46px) on the exact 29px axis with no shift on collapse.
 */
const sidebarMenuButton =
  "group/menu-button relative flex h-11 md:h-8 pointer-coarse:md:h-11 w-full items-center gap-2.5 overflow-hidden rounded-full px-3.5 type-label text-muted-foreground transition-[background-color,color,box-shadow] duration-fast ease-standard hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[active=true]:bg-pill-active data-[active=true]:font-semibold data-[active=true]:text-pill-active-foreground data-[active=true]:shadow-[0_4px_14px_-3px_color-mix(in_srgb,var(--pill-active)_55%,transparent)] [&_svg]:shrink-0";

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
  tooltip?: string;
}) {
  const Comp = asChild ? Slot : "button";
  const { state } = useSidebar();

  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-sidebar="menu-button"
      data-active={isActive}
      className={cn(sidebarMenuButton, className)}
      {...props}
    />
  );

  if (!tooltip) return button;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent
        side="right"
        align="center"
        sideOffset={14}
        hidden={state !== "collapsed"}
      >
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
};
