import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "@phosphor-icons/react";
import { cn } from "./cn";
import { useFocusReturn } from "./focus-return";
import {
  cornerCloseButton,
  responsiveDialogMotion,
  responsivePanel,
  scrimMotion,
} from "./motion";
import { uiStrings } from "./strings";

export type ResponsiveDialogProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** A button or link that opens the dialog. Leave it out for a controlled dialog. */
  trigger?: React.ReactNode;
  title: React.ReactNode;
  /** Hide the title visually. Screen readers still read it. */
  hideTitle?: boolean;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Buttons for the end of the dialog. They stay in view while the body scrolls. */
  footer?: React.ReactNode;
  closeLabel?: string;
  className?: string;
  bodyClassName?: string;
} & Pick<
  React.ComponentProps<typeof DialogPrimitive.Content>,
  "onOpenAutoFocus" | "onCloseAutoFocus" | "onEscapeKeyDown"
>;

/**
 * A dialog that is a bottom sheet below the md breakpoint (768px) and a
 * centered dialog from md. Radix gives it the scroll lock, the focus trap,
 * Escape and scrim-tap close, and focus return to the opener.
 */
export function ResponsiveDialog({
  open,
  defaultOpen,
  onOpenChange,
  trigger,
  title,
  hideTitle = false,
  description,
  children,
  footer,
  closeLabel = uiStrings.close,
  className,
  bodyClassName,
  ...contentProps
}: ResponsiveDialogProps) {
  const focusReturn = useFocusReturn(contentProps);
  return (
    <DialogPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {trigger ? (
        <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>
      ) : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn("fixed inset-0 z-50 bg-[var(--scrim)]", scrimMotion)}
        />
        <DialogPrimitive.Content
          className={cn(
            responsivePanel,
            "gap-4 pb-[calc(var(--spacing)*6+env(safe-area-inset-bottom))] md:pb-6",
            responsiveDialogMotion,
            className,
          )}
          {...contentProps}
          {...focusReturn}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <div
            aria-hidden="true"
            data-grabber=""
            className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border md:hidden"
          />
          <div
            className={cn(
              "flex shrink-0 flex-col gap-2 px-6 pr-14 md:pt-6",
              hideTitle && !description && "sr-only",
            )}
          >
            <DialogPrimitive.Title
              className={cn(
                "m-0 type-heading [overflow-wrap:anywhere]",
                hideTitle && "sr-only",
              )}
            >
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="m-0 type-body text-muted-foreground [overflow-wrap:anywhere]">
                {description}
              </DialogPrimitive.Description>
            ) : null}
          </div>
          {children ? (
            <div
              className={cn(
                "min-h-0 flex-1 overflow-y-auto overscroll-contain px-6",
                bodyClassName,
              )}
            >
              {children}
            </div>
          ) : null}
          {footer ? (
            <div className="flex shrink-0 flex-wrap justify-end gap-2 px-6">
              {footer}
            </div>
          ) : null}
          <DialogPrimitive.Close
            aria-label={closeLabel}
            className={cn(cornerCloseButton, "top-3")}
          >
            <X className="size-icon-md" aria-hidden="true" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
