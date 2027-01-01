import {
  cloneElement,
  useId,
  type AnchorHTMLAttributes,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type RefCallback,
} from "react";
import { Tray } from "@phosphor-icons/react";
import { ErrorLine } from "./error-line";
import { cn } from "./cn";

type CardProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  ref?: RefCallback<HTMLElement>;
  as?: "section" | "article" | "div" | "figure";
  header?: ReactNode;
  footer?: ReactNode;
};

/** One surface, with one padding boundary around its slots. */
export function Card({ as: Tag = "section", header, footer, children, className, ...props }: CardProps) {
  return <Tag data-slot="card" className={cn("ui-card", className)} {...props}>
    {header && <div data-slot="card-header">{header}</div>}
    <div data-slot="card-body">{children}</div>
    {footer && <div data-slot="card-footer">{footer}</div>}
  </Tag>;
}

type LinkCardProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "title"> & {
  /** Names the destination. The visible text is only a summary. */
  label: string;
};

/**
 * A card whose whole surface is one link to an outside page. Use it only from
 * a card list. A link card holds no other control, because a control inside a
 * link is not usable.
 */
export function LinkCard({ label, className, children, ...props }: LinkCardProps) {
  return <a
    data-slot="card"
    data-card-link=""
    aria-label={label}
    className={cn("ui-card group gap-0 overflow-hidden p-0 text-left no-underline transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:p-0", className)}
    {...props}
  >{children}</a>;
}

/**
 * The page column. It sets the rhythm between the top-level sections of one
 * route: 24px on the phone and 12px from 768px.
 */
export function PageBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="page-body" className={cn("ui-page-body", className)} {...props} />;
}

type SectionProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  /** The heading text. The part renders it with `SectionHeading`. */
  title?: ReactNode;
  /** A ready heading element, when the caller needs its own markup. */
  heading?: ReactNode;
  /** Heading level for `title`. Use "h3" inside a section that has its own h2. */
  level?: "h2" | "h3";
};

/** One labelled block of a page or a card, with a 12px gap between its items. */
export function Section({ title, heading, level = "h2", children, className, ...props }: SectionProps) {
  const headingId = useId();
  const labelled = Boolean(title) && !heading;
  return <section
    data-slot="section"
    aria-labelledby={labelled ? headingId : undefined}
    className={cn("ui-section", className)}
    {...props}
  >
    {heading ?? (title && <SectionHeading as={level} id={headingId}>{title}</SectionHeading>)}
    {children}
  </section>;
}

type StackProps = HTMLAttributes<HTMLElement> & {
  /** Items in one column, separated by 8px, 12px, or 24px from the stack tokens. */
  gap?: "sm" | "md" | "lg";
  as?: "section" | "article" | "div";
};

/** Related items in one column. The part owns the gap, so children need no margin. */
export function Stack({ gap = "md", as: Tag = "div", className, ...props }: StackProps) {
  return <Tag data-slot="stack" data-gap={gap} className={cn("ui-stack", className)} {...props} />;
}

export function List({ variant = "surface", className, ...props }: HTMLAttributes<HTMLUListElement> & {
  /**
   * "flush" continues the surface that holds the list: no frame, and no inline
   * row padding, so the rows sit inside the padding of their card.
   * "rail" draws a frameless vertical topology rail between leading icons.
   */
  variant?: "surface" | "flush" | "rail";
}) {
  return <ul
    data-slot="list"
    data-variant={variant === "surface" ? undefined : variant}
    className={cn("ui-list", className)}
    {...props}
  />;
}

type RowProps = Omit<HTMLAttributes<HTMLLIElement>, "title"> & {
  leading?: ReactNode;
  title?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  /**
   * "enter" is the default: a row that mounts grows from no height and fades in.
   * "exit" collapses a row that is leaving. Keep the row mounted for one
   * transition, then remove it from the data.
   * "none" shows the row at once, for a page that moves only late arrivals.
   */
  motion?: "enter" | "exit" | "none";
};
export function ListRow({ leading, title, meta, trailing, children, className, motion = "enter", ...props }: RowProps) {
  return <li data-slot="list-row" data-motion={motion} className={cn("ui-list-row", className)} {...props}>
    {leading && <span className="ui-row-leading" aria-hidden="true">{leading}</span>}
    <div className="ui-row-content">
      {title && <div className="type-body">{title}</div>}
      {meta && <div className="type-caption text-muted-foreground">{meta}</div>}
      {children}
    </div>
    {trailing && <div className="ui-row-trailing">{trailing}</div>}
  </li>;
}

/**
 * `size` picks the one type style. Do not pass a `type-*` class in `className`.
 * `trailing` holds a note, badge, or action on the right. The row wraps on a
 * narrow screen. `className` applies to the outermost element: the heading
 * alone, or the row when `trailing` is set.
 */
export function SectionHeading({ as: Tag = "h2", size = "heading", trailing, className, ...props }: HTMLAttributes<HTMLHeadingElement> & { as?: "h2" | "h3"; size?: "heading" | "subheading"; trailing?: ReactNode }) {
  const headingClass = cn("ui-section-heading", size === "subheading" ? "type-tag" : "type-subheading");
  if (!trailing) {
    return <Tag data-slot="section-heading" className={cn(headingClass, className)} {...props} />;
  }
  return <div data-slot="section-heading-row" className={cn("ui-section-heading-row", className)}>
    <Tag data-slot="section-heading" className={headingClass} {...props} />
    <div data-slot="section-heading-trailing" className="ui-section-heading-trailing">{trailing}</div>
  </div>;
}

export function EmptyState({ icon, title, text, context, action, level = "h2", size = "page" }: {
  icon?: ReactNode;
  title: string;
  /** Heading level. Use "h3" inside a section that has its own "h2". */
  level?: "h2" | "h3";
  text?: ReactNode;
  /** Compatibility for offices that still pass context. */
  context?: string;
  action?: ReactNode;
  /** "compact" is for a card or a panel: little space around it, and small text. */
  size?: "page" | "compact";
}) {
  const compact = size === "compact";
  return <div data-slot="empty-state" className={cn("ui-empty-state", compact && "gap-stack-sm py-2")}>
    <span className="ui-empty-icon" aria-hidden="true">{icon ?? <Tray />}</span>
    <SectionHeading as={level}>{title}</SectionHeading>
    {(text ?? context) && <p className={cn(compact ? "type-caption" : "type-body", "text-muted-foreground")}>{text ?? context}</p>}
    {action && <div>{action}</div>}
  </div>;
}

type ControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};
export function Field({ id, label, help, error, children, className }: {
  id?: string;
  label: ReactNode;
  help?: ReactNode;
  error?: ReactNode;
  children: ReactElement<ControlProps>;
  className?: string;
}) {
  const generated = useId();
  const controlId = id ?? children.props.id ?? generated;
  const message = error || help;
  const messageId = controlId + (error ? "-error" : "-help");
  const describedBy = [children.props["aria-describedby"], message ? messageId : undefined].filter(Boolean).join(" ") || undefined;
  return <div data-slot="field" className={cn("ui-field", className)}>
    <label className="type-label" htmlFor={controlId}>{label}</label>
    {cloneElement(children, { id: controlId, "aria-describedby": describedBy, "aria-invalid": error ? true : children.props["aria-invalid"] })}
    {message && (error
      ? <ErrorLine id={messageId} role="alert">{error}</ErrorLine>
      : <p id={messageId} className="type-caption flex items-center gap-stack-sm text-muted-foreground">{help}</p>)}
  </div>;
}

/**
 * The one header of a page: optional folio eyebrow, sculptural title, one line
 * of context, and right-aligned actions.
 */
export function PageHeader({ title, eyebrow, context, actions, className }: {
  title: ReactNode;
  eyebrow?: ReactNode;
  context?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return <header data-slot="page-header" className={cn("ui-page-header", className)}>
    <div className="ui-page-header-text">
      {eyebrow && <p className="type-eyebrow text-muted-foreground">{eyebrow}</p>}
      <h1 className="type-title">{title}</h1>
      {context && <p className="type-caption text-muted-foreground">{context}</p>}
    </div>
    {actions && <div className="ui-page-header-actions">{actions}</div>}
  </header>;
}
