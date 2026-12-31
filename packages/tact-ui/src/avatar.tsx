import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";
import { cn } from "./cn";

export type AvatarSize = 20 | 24 | 32;

export interface AvatarFrameProps {
  /** Image source URL for the round avatar. */
  image: string;
  /** Optional data attribute key for testing or styling. */
  dataAvatar?: string;
  /** Round image size in pixels. */
  size?: AvatarSize;
  /** Optional class override on the inner disc (e.g. a fixed brand backing). */
  discClassName?: string;
  /** Optional class override on the image element. */
  imageClassName?: string;
  /** Optional corner marker icon node (e.g. an AI sparkle badge). */
  marker?: ReactNode;
  className?: string;
}

export interface AvatarOnlyFrameProps extends AvatarFrameProps {
  /** Tooltip text shown on hover and keyboard focus. */
  tooltip: string;
  /** Accessible name announced by screen readers. */
  screenReaderText: string;
}

const sizeClasses: Record<AvatarSize, string> = {
  20: "size-5",
  24: "size-6",
  32: "size-8",
};

const markerClasses: Record<AvatarSize, string> = {
  20: "size-2 right-0 bottom-0",
  24: "size-[9px] right-0 bottom-0",
  32: "size-2.5 right-0 bottom-0",
};

/**
 * Brand-neutral round avatar frame. Decorative for screen readers when placed
 * beside a visible plain-text name.
 */
export function AvatarFrame({
  image,
  dataAvatar,
  size = 32,
  discClassName,
  imageClassName,
  marker,
  className,
}: AvatarFrameProps) {
  return (
    <span
      aria-hidden="true"
      data-avatar={dataAvatar}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-secondary align-middle text-secondary-foreground",
        sizeClasses[size],
        className,
      )}
    >
      <span
        className={cn(
          "flex size-full items-center justify-center overflow-hidden rounded-full bg-secondary text-secondary-foreground",
          discClassName,
        )}
      >
        <img
          src={image}
          alt=""
          draggable={false}
          className={cn("block size-full shrink-0", imageClassName)}
        />
      </span>
      {marker && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute flex items-center justify-center rounded-full border border-border bg-card p-px text-foreground",
            markerClasses[size],
          )}
        >
          {marker}
        </span>
      )}
    </span>
  );
}

/**
 * Avatar-only variant for dense slots: keeps a 44px touch target with tooltip
 * on hover/focus and a visible caption on touch-only screens.
 */
export function AvatarOnlyFrame({
  tooltip,
  screenReaderText,
  size = 20,
  className,
  ...frameProps
}: AvatarOnlyFrameProps) {
  return (
    <span className="-m-3 inline-flex items-center">
      <TooltipProvider delayDuration={0}>
        <Tooltip disableHoverableContent>
          <TooltipTrigger asChild>
            <span
              role="img"
              tabIndex={0}
              aria-label={screenReaderText}
              className={cn(
                "relative inline-flex size-11 shrink-0 cursor-help items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                className,
              )}
            >
              <AvatarFrame size={size} className="pointer-events-none" {...frameProps} />
            </span>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            align="start"
            className="pointer-events-none max-w-[min(220px,80vw)] border border-border bg-popover px-2 py-1 type-caption break-words text-popover-foreground shadow-float"
          >
            {tooltip}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <span
        data-avatar-caption
        aria-hidden="true"
        className="hidden pr-3 type-caption text-muted-foreground [@media(hover:none)]:inline"
      >
        {tooltip}
      </span>
    </span>
  );
}
