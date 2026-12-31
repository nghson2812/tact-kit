import * as React from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "./cn";

const Tabs = TabsPrimitive.Root;

type Variant = "segmented" | "underline";
const VariantContext = React.createContext<Variant>("segmented");

/**
 * A row of choices. Touch devices keep a 44px target.
 * "segmented" is an inverted pill on a recessed track. "underline" is a flat row
 * with a line under the chosen tab, for page sections.
 */
function TabsList({
  className,
  variant = "segmented",
  indicator,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & {
  variant?: Variant;
  /** Optional travelling indicator (for example, a @tact-kit/motion DotTabRail). */
  indicator?: React.ReactNode;
}) {
  return (
    <VariantContext.Provider value={variant}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(
          variant === "underline"
            ? "relative flex w-full max-w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto border-b border-border"
            : "relative inline-flex max-w-full items-center gap-0.5 overflow-x-auto ui-segments rounded-full p-1",
          className,
        )}
        {...props}
      >
        {children}
        {indicator}
      </TabsPrimitive.List>
    </VariantContext.Provider>
  );
}

function TabsTrigger({
  className,
  onPointerDown,
  onPointerCancel,
  onMouseDown,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const underline = React.useContext(VariantContext) === "underline";
  // Radix TabsTrigger calls .focus() inside onMouseDown, which makes browsers match
  // :focus-visible on pointer clicks. Track pointer-initiated focus so mouse/touch
  // clicks stay clean while keyboard focus keeps the full outline.
  const pointerDown = React.useRef(false);
  const [pointerFocus, setPointerFocus] = React.useState(false);

  return (
    <TabsPrimitive.Trigger
      data-pointer-focus={pointerFocus ? "" : undefined}
      onPointerDown={(event) => {
        if (event.button === 0) {
          pointerDown.current = true;
          setPointerFocus(true);
        }
        onPointerDown?.(event);
      }}
      onPointerCancel={(event) => {
        pointerDown.current = false;
        setPointerFocus(false);
        onPointerCancel?.(event);
      }}
      onMouseDown={(event) => {
        if (event.button === 0 && !event.ctrlKey) {
          pointerDown.current = true;
          setPointerFocus(true);
          queueMicrotask(() => {
            pointerDown.current = false;
          });
        }
        onMouseDown?.(event);
      }}
      onFocus={(event) => {
        if (pointerDown.current) {
          pointerDown.current = false;
          setPointerFocus(true);
        } else {
          setPointerFocus(false);
        }
        onFocus?.(event);
      }}
      onBlur={(event) => {
        pointerDown.current = false;
        setPointerFocus(false);
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        if (!event.metaKey && !event.ctrlKey && !event.altKey && !["Shift", "Control", "Alt", "Meta"].includes(event.key)) {
          pointerDown.current = false;
          setPointerFocus(false);
        }
        onKeyDown?.(event);
      }}
      className={cn(
        "inline-flex min-h-11 min-w-11 md:pointer-fine:min-h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap type-label text-muted-foreground transition-colors duration-fast ease-standard motion-reduce:transition-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[pointer-focus]:focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        underline
          ? "border-b-2 border-transparent px-2 focus-visible:-outline-offset-2 data-[state=active]:border-primary data-[state=active]:font-semibold data-[state=active]:text-foreground"
          : "ui-segment rounded-full border px-3 focus-visible:-outline-offset-2 data-[state=active]:bg-pill-active data-[state=active]:font-semibold data-[state=active]:text-pill-active-foreground data-[state=active]:focus-visible:outline-pill-active-foreground",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn(
        "mt-4 data-[state=active]:motion-safe:animate-in data-[state=active]:motion-safe:fade-in-0 duration-fast ease-enter motion-reduce:animate-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
