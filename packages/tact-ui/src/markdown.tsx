// The one safe Markdown renderer. It builds React nodes, so no raw HTML runs.
import React from "react";
import { cn } from "./cn";

const HEADING_RE = /^(#{1,6})(?:[ \t]+([\s\S]*)|[ \t]*)$/;
const HR_RE = /^---+$/;
const UL_RE = /^\s*[-*]\s+/;
const OL_RE = /^\s*\d+\.\s+/;
const URL_RE = /https?:\/\/[^\s<>"')\]]+/g;
const BARE_URL_RE = /https?:\/\/[^\s<>"')\]`*]+/y;
const MAX_INLINE_DEPTH = 4;

function normalizeSearch(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

export function highlightMatches(text: string, query: string): React.ReactNode {
  const trimmed = query.trim();
  if (!trimmed || !text) return text;

  const normQuery = normalizeSearch(trimmed).replace(/\s+/g, " ").trim();
  if (!normQuery) return text;

  let normText = "";
  const mapStart: number[] = [];
  const mapEnd: number[] = [];

  let i = 0;
  while (i < text.length) {
    const cp = text.codePointAt(i)!;
    const chLen = cp > 0xffff ? 2 : 1;
    const ch = text.slice(i, i + chLen);
    const normCh = normalizeSearch(ch);
    if (normCh.length === 0) {
      if (mapEnd.length > 0) {
        mapEnd[mapEnd.length - 1] = i + chLen;
      }
    } else {
      for (let k = 0; k < normCh.length; k++) {
        normText += normCh[k];
        mapStart.push(i);
        mapEnd.push(i + chLen);
      }
    }
    i += chLen;
  }

  const terms = [
    normQuery,
    ...normQuery.split(/[^a-z0-9]+/).filter((t) => t.length >= 2),
  ];
  const ranges: Array<[number, number]> = [];
  for (const term of terms) {
    let idx = normText.indexOf(term);
    while (idx !== -1) {
      const start = mapStart[idx]!;
      const end = mapEnd[idx + term.length - 1]!;
      ranges.push([start, end]);
      idx = normText.indexOf(term, idx + term.length);
    }
  }

  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const prev = merged.at(-1);
    if (!prev || r[0] > prev[1]) {
      merged.push([...r]);
    } else if (r[1] > prev[1]) {
      prev[1] = r[1];
    }
  }

  const out: React.ReactNode[] = [];
  let cursor = 0;
  merged.forEach(([start, end], idx) => {
    if (start > cursor) {
      out.push(text.slice(cursor, start));
    }
    out.push(
      <mark
        key={`m-${idx}-${start}`}
        className="bg-brand-muted text-brand-muted-foreground rounded-sm px-0.5"
      >
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  });
  if (cursor < text.length) {
    out.push(text.slice(cursor));
  }
  return <>{out}</>;
}

export function safeHref(raw: string): { href: string; host: string } | null {
  try {
    const parsed = new URL(raw.trim());
    if (!["http:", "https:", "mailto:"].includes(parsed.protocol)) {
      return null;
    }
    return {
      href: parsed.toString(),
      host: parsed.host || parsed.protocol.replace(":", ""),
    };
  } catch {
    return null;
  }
}

function renderLinkNode(
  label: string,
  safe: { href: string; host: string },
  key: string,
) {
  return (
    <span key={key} className="[overflow-wrap:anywhere]">
      <a
        href={safe.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline underline-offset-3 [overflow-wrap:anywhere]"
      >
        {label}
      </a>{" "}
      <span className="type-caption text-muted-foreground">({safe.host})</span>
    </span>
  );
}

interface InlineRules {
  /** Plain web addresses become links. */
  urls: boolean;
  refer?: (text: string) => React.ReactNode;
}

// Linear-time inline tokenizer so hostile inputs (e.g. 60,000 '[' chars) never backtrack.
function renderInline(
  text: string,
  keyPrefix: string,
  inline: InlineRules,
  depth = 0,
): React.ReactNode[] {
  if (!text) return [];
  if (depth >= MAX_INLINE_DEPTH) return [text];
  const linkUrls = inline.urls;

  const nodes: React.ReactNode[] = [];
  let plain = "";
  let pos = 0;
  let partIdx = 0;
  let noMoreCloseBrackets = false;

  const flushPlain = () => {
    if (plain) {
      const own = inline.refer?.(plain);
      nodes.push(own ? <React.Fragment key={`${keyPrefix}-${partIdx++}`}>{own}</React.Fragment> : plain);
      plain = "";
    }
  };

  while (pos < text.length) {
    const ch = text[pos]!;

    if (ch === "`") {
      const end = text.indexOf("`", pos + 1);
      if (end > pos + 1) {
        flushPlain();
        nodes.push(
          <code
            key={`${keyPrefix}-${partIdx++}`}
            className="type-mono bg-muted px-1 py-0.5 rounded-sm [overflow-wrap:anywhere]"
          >
            {text.slice(pos + 1, end)}
          </code>,
        );
        pos = end + 1;
        continue;
      }
      plain += ch;
      pos += 1;
      continue;
    }

    if (ch === "*" && text[pos + 1] === "*") {
      const end = text.indexOf("**", pos + 2);
      if (end > pos + 2) {
        flushPlain();
        const key = `${keyPrefix}-${partIdx++}`;
        nodes.push(
          <strong key={key}>
            {renderInline(text.slice(pos + 2, end), key, inline, depth + 1)}
          </strong>,
        );
        pos = end + 2;
        continue;
      }
      plain += "**";
      pos += 2;
      continue;
    }

    if (ch === "*") {
      const end = text.indexOf("*", pos + 1);
      if (end > pos + 1) {
        flushPlain();
        const key = `${keyPrefix}-${partIdx++}`;
        nodes.push(
          <em key={key}>
            {renderInline(text.slice(pos + 1, end), key, inline, depth + 1)}
          </em>,
        );
        pos = end + 1;
        continue;
      }
      plain += ch;
      pos += 1;
      continue;
    }

    if (ch === "[" && !noMoreCloseBrackets) {
      const closeBracket = text.indexOf("]", pos + 1);
      if (closeBracket === -1) {
        noMoreCloseBrackets = true;
      } else {
        const nextOpen = text.indexOf("[", pos + 1);
        if (nextOpen !== -1 && nextOpen < closeBracket) {
          plain += text.slice(pos, nextOpen);
          pos = nextOpen;
          continue;
        }
        if (text[closeBracket + 1] === "(") {
          const closeParen = text.indexOf(")", closeBracket + 2);
          if (closeParen !== -1) {
            const label = text.slice(pos + 1, closeBracket);
            const rawUrl = text.slice(closeBracket + 2, closeParen);
            const safe = label ? safeHref(rawUrl) : null;
            if (safe) {
              flushPlain();
              nodes.push(
                renderLinkNode(label, safe, `${keyPrefix}-${partIdx++}`),
              );
              pos = closeParen + 1;
              continue;
            }
          }
        }
      }
    }

    if (linkUrls && ch === "h") {
      BARE_URL_RE.lastIndex = pos;
      const found = BARE_URL_RE.exec(text)?.[0];
      const rawUrl = found && trimUrl(found);
      const safe = rawUrl ? safeHref(rawUrl) : null;
      if (rawUrl && safe) {
        flushPlain();
        const own = inline.refer?.(rawUrl);
        nodes.push(own ? <React.Fragment key={`${keyPrefix}-${partIdx++}`}>{own}</React.Fragment> :
          <a
            key={`${keyPrefix}-${partIdx++}`}
            href={safe.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-3 [overflow-wrap:anywhere]"
          >
            {rawUrl}
          </a>,
        );
        pos += rawUrl.length;
        continue;
      }
      if (found) {
        // Take the whole refused address at once, so a repeat stays linear.
        plain += found;
        pos += found.length;
        continue;
      }
    }

    const nextSpecial = findNextSpecial(text, pos + 1, linkUrls);
    plain += text.slice(pos, nextSpecial);
    pos = nextSpecial;
  }

  flushPlain();
  return nodes;
}

/** Leave the sentence punctuation after an address outside the link. */
function trimUrl(url: string): string {
  let end = url.length;
  while (end > 0 && ".,;:!?".includes(url[end - 1]!)) end -= 1;
  return url.slice(0, end);
}

function findNextSpecial(text: string, from: number, linkUrls: boolean): number {
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (ch === "*" || ch === "`" || ch === "[") return i;
    if (linkUrls && ch === "h" && text.startsWith("http", i)) return i;
  }
  return text.length;
}

function isBlockStart(line: string): boolean {
  return (
    line.trim() === "" ||
    line.trimStart().startsWith("```") ||
    HEADING_RE.test(line) ||
    line.startsWith("> ") ||
    UL_RE.test(line) ||
    OL_RE.test(line) ||
    HR_RE.test(line.trim())
  );
}

export function PlainOutsideText({ source }: { source: string }) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  return (
    <div
      lang="vi"
      className="type-body max-w-[var(--measure)] whitespace-pre-wrap [overflow-wrap:anywhere] hyphens-manual"
    >
      {lines.map((line, lineIdx) => {
        const parts: React.ReactNode[] = [];
        let cursor = 0;
        URL_RE.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = URL_RE.exec(line)) !== null) {
          if (match.index > cursor) {
            parts.push(line.slice(cursor, match.index));
          }
          const rawUrl = match[0];
          const safe = safeHref(rawUrl);
          if (safe) {
            parts.push(
              renderLinkNode(rawUrl, safe, `out-${lineIdx}-${match.index}`),
            );
          } else {
            parts.push(rawUrl);
          }
          cursor = match.index + rawUrl.length;
        }
        if (cursor < line.length) {
          parts.push(line.slice(cursor));
        }
        return (
          <React.Fragment key={`ol-${lineIdx}`}>
            {parts}
            {lineIdx < lines.length - 1 ? "\n" : null}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export function SafeMarkdown({
  source,
  compact = false,
  refer,
}: {
  source: string;
  /**
   * Short interface text, such as a work card: the body style, the page
   * language, one line per typed line, and links for plain web addresses.
   */
  compact?: boolean;
  /**
   * Turns names inside plain text or a plain web address into links of the app.
   * It returns null when the text holds none. Code never comes here.
   */
  refer?: (text: string) => React.ReactNode;
}) {
  const inline: InlineRules = { urls: compact, refer };
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.trimStart().startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trimStart().startsWith("```")) {
        codeLines.push(lines[i]!);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <pre
          key={`code-${i}`}
          className="type-mono bg-muted rounded-md p-3 border border-border max-w-full overflow-x-auto"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (HR_RE.test(line.trim())) {
      blocks.push(<hr key={`hr-${i}`} className="border-border my-4" />);
      i++;
      continue;
    }

    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const headingText = (headingMatch[2] ?? "").trim();
      if (headingText) {
        const level = Math.min(6, headingMatch[1]!.length + 1);
        const content = renderInline(headingText, `h-${i}`, inline);
        const cls =
          level === 2 && !compact
            ? "type-heading mt-4 [overflow-wrap:anywhere]"
            : "type-subheading mt-3 [overflow-wrap:anywhere]";
        blocks.push(
          React.createElement(
            // A compact text sits under an h3, so its headings start at h4.
            `h${compact ? Math.min(6, level + 2) : level}`,
            { key: `h-${i}`, className: cls },
            content,
          ),
        );
      }
      i++;
      continue;
    }

    if (line.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i]!.startsWith("> ")) {
        quoteLines.push(lines[i]!.slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="border-s-2 border-border ps-3 text-muted-foreground [overflow-wrap:anywhere]"
        >
          {renderInline(quoteLines.join(" "), `bq-${i}`, inline)}
        </blockquote>,
      );
      continue;
    }

    if (UL_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && UL_RE.test(lines[i]!)) {
        items.push(lines[i]!.replace(UL_RE, ""));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="list-disc ps-6 space-y-1 [overflow-wrap:anywhere]"
        >
          {items.map((item, idx) => (
            <li key={`uli-${i}-${idx}`}>
              {renderInline(item, `uli-${i}-${idx}`, inline)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (OL_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && OL_RE.test(lines[i]!)) {
        items.push(lines[i]!.replace(OL_RE, ""));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="list-decimal ps-6 space-y-1 [overflow-wrap:anywhere]"
        >
          {items.map((item, idx) => (
            <li key={`oli-${i}-${idx}`}>
              {renderInline(item, `oli-${i}-${idx}`, inline)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length && !isBlockStart(lines[i]!)) {
      paraLines.push(lines[i]!);
      i++;
    }
    if (paraLines.length === 0) {
      paraLines.push(lines[i]!);
      i++;
    }
    blocks.push(
      <p key={`p-${i}`} className={cn("[overflow-wrap:anywhere]", compact && "whitespace-pre-line")}>
        {renderInline(paraLines.join(compact ? "\n" : " "), `p-${i}`, inline)}
      </p>,
    );
  }

  return (
    <div
      lang={compact ? undefined : "vi"}
      className={cn(
        "max-w-[var(--measure)] space-y-3 hyphens-manual [overflow-wrap:anywhere]",
        compact ? "type-body" : "type-reading",
      )}
    >
      {blocks}
    </div>
  );
}
