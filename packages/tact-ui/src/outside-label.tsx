import type { ReactNode } from "react";
import { ArrowSquareOut, Envelope, Globe } from "@phosphor-icons/react";
import { uiStrings } from "./strings";
import { Badge } from "./badge";
import { cn } from "./cn";
import { controlHeight } from "./control-size";

/**
 * The mark of a record that email created, or of other outside text. The caller
 * decides which one applies and passes only a safe link. The source is an office
 * name or a website host. With `href`, the whole label is one link, so never put
 * that form inside another link or a button.
 */
export function OutsideLabel({ kind, source, href, title, before, labels, className, ...data }: {
  kind: "email" | "outside";
  source?: ReactNode;
  href?: string;
  /** The tooltip of the link. */
  title?: string;
  /** Another mark that belongs to the same link. */
  before?: ReactNode;
  /** Override visible badge labels. */
  labels?: { email?: string; outside?: string };
  className?: string;
  [data: `data-${string}`]: string | undefined;
}) {
  const Icon = kind === "email" ? Envelope : Globe;
  // `outside-label` also marks the label for tests and for the style sheet.
  const frame = cn("outside-label flex w-fit max-w-full flex-wrap items-center gap-2", href && controlHeight, className);
  const content = (
    <>
      {before}
      <Badge variant="outside">
        <Icon aria-hidden="true" />
        {kind === "email" ? (labels?.email ?? uiStrings.fromEmail) : (labels?.outside ?? uiStrings.outside)}
      </Badge>
      {source && <span className="min-w-0 type-caption text-muted-foreground wrap-anywhere">{source}</span>}
      {href && <ArrowSquareOut aria-hidden="true" size={16} className="shrink-0 text-muted-foreground" />}
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noreferrer noopener" title={title} className={frame} {...data}>{content}</a>
  ) : (
    <span className={frame} {...data}>{content}</span>
  );
}
