import type { ComponentProps, ReactNode } from "react";
import { ArrowRight, ArrowSquareOut } from "@phosphor-icons/react";
import { Slot } from "radix-ui";
import { cn } from "./cn";

/**
 * The one text link. A link on its own line is blue with no underline, and an
 * arrow shows where it goes: `page` for a page of the app, `outside` for
 * another site. Leave the arrow out for a name or a title in a list.
 *
 * `inline` is a link inside a sentence. It keeps its underline, because color
 * alone does not mark a link there. It has no arrow and no 44px height.
 *
 * With `asChild`, the one child is a router `Link`, and it holds the words.
 */
export function TextLink({ arrow, inline = false, asChild = false, className, children, ...props }: Omit<ComponentProps<"a">, "children"> & {
  arrow?: "page" | "outside";
  inline?: boolean;
  asChild?: boolean;
  children: ReactNode;
}) {
  const Root = asChild ? Slot.Root : "a";
  const Arrow = arrow === "outside" ? ArrowSquareOut : ArrowRight;
  return (
    <Root
      data-slot="text-link"
      className={cn(
        "rounded-sm text-primary [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        inline
          ? "underline underline-offset-3"
          : "inline-flex min-h-11 items-center gap-1 type-label no-underline transition-colors duration-fast ease-standard hover:underline hover:underline-offset-3 md:pointer-fine:min-h-8",
        className,
      )}
      {...props}
    >
      {asChild ? <Slot.Slottable>{children}</Slot.Slottable> : children}
      {arrow && !inline && <Arrow aria-hidden="true" className="size-icon-sm shrink-0" />}
    </Root>
  );
}
