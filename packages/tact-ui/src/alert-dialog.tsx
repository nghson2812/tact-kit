import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";
import { cn } from "./cn";
import { useFocusReturn } from "./focus-return";
import { responsiveDialogMotion, responsivePanel, scrimMotion } from "./motion";

const AlertDialog = AlertDialogPrimitive.Root;
const AlertDialogTrigger = AlertDialogPrimitive.Trigger;
const AlertDialogPortal = AlertDialogPrimitive.Portal;
const AlertDialogCancel = AlertDialogPrimitive.Cancel;
const AlertDialogAction = AlertDialogPrimitive.Action;

function AlertDialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
  return (
    <AlertDialogPrimitive.Overlay
      className={cn(
        "fixed inset-0 z-50 bg-[var(--scrim)]",
        scrimMotion,
        className,
      )}
      {...props}
    />
  );
}

/**
 * A short question that needs an answer. It is a bottom sheet on phone and a
 * centered dialog from md. A scrim tap does not close it unless the caller
 * handles `overlayProps`.
 */
function AlertDialogContent({
  className,
  overlayProps,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content> & {
  overlayProps?: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>;
}) {
  const focusReturn = useFocusReturn(props);
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay {...overlayProps} />
      <AlertDialogPrimitive.Content
        className={cn(
          responsivePanel,
          "gap-4 overflow-y-auto p-6 pb-[calc(var(--spacing)*6+env(safe-area-inset-bottom))] md:max-w-md md:pb-6",
          responsiveDialogMotion,
          className,
        )}
        {...props}
        {...focusReturn}
      />
    </AlertDialogPortal>
  );
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-2", className)} {...props} />;
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex flex-wrap justify-end gap-2 pt-2", className)}
      {...props}
    />
  );
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      className={cn("m-0 type-heading [overflow-wrap:anywhere]", className)}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      className={cn(
        "m-0 type-body text-muted-foreground [overflow-wrap:anywhere]",
        className,
      )}
      {...props}
    />
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
