import * as React from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { cn } from "./cn";
import { controlHeight, fieldPadding, pillCorner } from "./control-size";

export interface InteractiveHoverButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  icon?: React.ReactNode;
}

/**
 * Primary editorial CTA. Clean architectural press
 * detent without sweeping glass overlays or glowing dots.
 */
export function InteractiveHoverButton({
  children,
  className,
  asChild = false,
  icon,
  type = "button",
  ...props
}: InteractiveHoverButtonProps) {
  const rootClassName = cn(
    "tact-primary group relative inline-flex w-auto cursor-pointer items-center justify-center gap-2 bg-primary-fill type-label text-primary-fill-foreground transition-[background-color,border-color,color,transform] duration-fast ease-standard hover:bg-primary-fill-hover active:bg-primary-fill-pressed motion-safe:active:translate-y-px active:duration-instant focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
    controlHeight,
    pillCorner,
    fieldPadding,
    className,
  );

  const isSlotted =
    asChild &&
    React.isValidElement<{
      children?: React.ReactNode;
      className?: string;
    }>(children);
  const label = isSlotted ? children.props.children : children;
  const trailingIcon = icon ?? <ArrowRight size={15} aria-hidden="true" />;

  const content = (
    <span className="inline-flex items-center gap-2">
      {icon ? (
        <>
          <span className="inline-flex shrink-0">{trailingIcon}</span>
          <span>{label}</span>
        </>
      ) : (
        <>
          <span>{label}</span>
          <span className="inline-flex shrink-0 transition-transform duration-fast ease-standard group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">
            {trailingIcon}
          </span>
        </>
      )}
    </span>
  );

  if (isSlotted) {
    return React.cloneElement(
      children,
      {
        ...(props as Record<string, unknown>),
        className: cn(rootClassName, children.props.className),
      },
      content,
    );
  }

  return (
    <button type={type} className={rootClassName} {...props}>
      {content}
    </button>
  );
}
