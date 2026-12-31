import { useId, useState, type ReactNode } from "react";
import { StackSimple, Warning, XCircle } from "@phosphor-icons/react";
import { uiStrings } from "./strings";
import { IconButton } from "./icon-button";
import { cn } from "./cn";

/** A reading that needs a look. The caller decides the rule and supplies the word. */
export type ProgressSeverity = { level: "warning" | "critical"; word: string };

const layerLimit = 7;

const levels = {
  warning: { tone: "text-warning", Icon: Warning },
  critical: { tone: "text-destructive", Icon: XCircle },
};

/** The text color of a warning or critical value. */
export const severityTone = (severity?: ProgressSeverity) =>
  severity ? levels[severity.level].tone : undefined;

/** The dense form of a severity: an icon to see, and the word for a screen reader. */
export function SeverityMark({ severity }: { severity: ProgressSeverity }) {
  const { Icon } = levels[severity.level];
  return (
    <>
      <Icon size={12} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">{severity.word} </span>
    </>
  );
}

/**
 * The one progress and usage bar. `stacked` puts the label and value above the
 * bar, `inline` puts them on one line, and `bare` is the bar only. Use `steps`
 * for a count of completed items. Its `text` is the unit after the count. With a `name`
 * it is a progressbar for a screen reader. Without one the bar is decoration,
 * because its value shows as text.
 */
export function ProgressBar({ layout = "bare", value, max = 100, color, name, indeterminate, label, text, muted, severity, detail, brandMark, labels, ...data }: {
  layout?: "stacked" | "inline" | "bare" | "steps";
  /** Null draws an empty bar. */
  value: number | null;
  max?: number;
  /** A CSS color for the fill. */
  color?: string;
  name?: string;
  /** The size is unknown, so the bar moves. */
  indeterminate?: boolean;
  label?: ReactNode;
  text?: ReactNode;
  /** A value that is old or unknown. */
  muted?: boolean;
  severity?: ProgressSeverity;
  /** A line below a stacked bar. */
  detail?: ReactNode;
  /** Optional 20px emblem rendered on the top plate of the steps layer view. */
  brandMark?: ReactNode;
  /** Optional label overrides for the layer toggle button. */
  labels?: { showLayers?: string; compactProgress?: string };
  [data: `data-${string}`]: string | undefined;
}) {
  const known = !indeterminate && max > 0 && Number.isFinite(max);
  const hasValue = known && value !== null && Number.isFinite(value);
  const amount = hasValue ? Math.max(0, Math.min(max, value)) : 0;
  const width = known ? (amount / max) * 100 : 0;
  // A fraction or an unknown total has no one-to-one mapping to items.
  const countable = hasValue && Number.isInteger(max) && Number.isInteger(value) && value === amount;
  const view = layout === "steps" && !countable ? "stacked" : layout;
  const segmented = view === "steps" && max >= 2 && max <= layerLimit;
  const paint = color ?? (view === "steps" && amount === max ? "var(--success)" : "var(--primary)");
  const plainTrack = view === "bare" || indeterminate;
  const tone = severityTone(severity) ?? (muted ? "text-muted-foreground" : "text-foreground");
  const track = (
    <span
      {...(name
        ? {
            role: "progressbar",
            "aria-label": name,
            "aria-valuemin": known ? 0 : undefined,
            "aria-valuemax": known ? max : undefined,
            "aria-valuenow": hasValue ? amount : undefined,
          }
        : { "aria-hidden": true })}
      data-indeterminate={indeterminate ? "true" : undefined}
      data-meter-layout={view}
      data-segmented={segmented || undefined}
      style={segmented ? { maskSize: `${100 / max}% 100%` } : undefined}
      {...(layout === "bare" ? data : {})}
      className={cn(
        "progress-bar block overflow-hidden",
        plainTrack && "h-1.5 rounded-full bg-border",
        layout === "inline" ? "flex-1" : "w-full",
      )}
    >
      <span
        className={cn(
          "progress-bar-fill block h-full transition-[width,background-color] duration-base ease-standard motion-reduce:transition-none",
          plainTrack && "rounded-full",
          indeterminate && "bg-primary",
        )}
        style={indeterminate ? undefined : { width: `${width}%`, background: paint }}
      />
    </span>
  );
  if (layout === "bare") return track;
  if (view === "steps") {
    return (
      <StepProgress
        canShowLayers={segmented}
        amount={amount}
        total={max}
        label={label}
        unit={text}
        named={!!name}
        brandMark={brandMark}
        labels={labels}
        {...data}
      >
        {track}
      </StepProgress>
    );
  }
  if (layout === "inline") {
    return (
      <span className="flex w-full min-w-0 items-center gap-2" {...data}>
        <span className="w-9 shrink-0 type-tag text-muted-foreground">{label}</span>
        {track}
        <span className={cn("inline-flex min-w-12 shrink-0 items-center justify-end gap-0.5 whitespace-nowrap type-caption font-mono tabular-nums", tone)}>
          {severity && <SeverityMark severity={severity} />}
          {text}
        </span>
      </span>
    );
  }
  const Icon = severity && levels[severity.level].Icon;
  return (
    <div className="flex min-w-0 flex-col gap-1" {...data}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 type-label">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          {label}
          {severity && Icon && (
            <span className={cn("inline-flex items-center gap-0.5 type-caption font-medium", levels[severity.level].tone)}>
              <Icon size={13} aria-hidden="true" />
              {severity.word}
            </span>
          )}
        </span>
        <span className={cn("tabular-nums", tone)}>{text}</span>
      </div>
      {track}
      {detail}
    </div>
  );
}

/** Keep the same count and progressbar mounted when switching density. */
function StepProgress({ canShowLayers, amount, total, label, unit, named, brandMark, labels, children, ...data }: {
  canShowLayers: boolean;
  amount: number;
  total: number;
  label?: ReactNode;
  unit?: ReactNode;
  named: boolean;
  brandMark?: ReactNode;
  labels?: { showLayers?: string; compactProgress?: string };
  children: ReactNode;
}) {
  const [compact, setCompact] = useState(false);
  const expanded = canShowLayers && !compact;
  return (
    <div className="progress-steps" data-expanded={expanded} {...data}>
      <div className="progress-readout">
        {label && <div className="type-label">{label}</div>}
        <div className="progress-count tabular-nums" aria-hidden={named || undefined}>
          <span className={amount === total ? "text-success" : undefined}>{amount}</span>
          <span className="progress-total text-muted-foreground">/<span>{total}</span></span>
          {unit && <span className="type-label text-muted-foreground">{unit}</span>}
        </div>
        {children}
      </div>
      {expanded && <ProgressLayers amount={amount} total={total} brandMark={brandMark} />}
      {canShowLayers && (
        <IconButton
          type="button"
          aria-label={labels?.showLayers ?? uiStrings.progressLayers}
          title={expanded ? (labels?.compactProgress ?? uiStrings.compactProgress) : (labels?.showLayers ?? uiStrings.progressLayers)}
          aria-pressed={expanded}
          className="progress-toggle text-muted-foreground"
          onClick={() => setCompact(!compact)}
        >
          <StackSimple size={18} weight={expanded ? "fill" : "regular"} aria-hidden="true" />
        </IconButton>
      )}
    </div>
  );
}

// Project a 32-unit square onto the top of each plate. The front edge is
// eight units deep. The last plate carries the same Logo as the app shell.
const projection = "matrix(4.65 2.18 -4.1 2.5 -8.8 -74.88)";
const face = "M8 3H24Q29 3 29 8V24Q29 29 24 29H8Q3 29 3 24V8Q3 3 8 3Z";
const edge = "M-103 4Q-102 10 -90.5 15L-16 50Q7 61 28 48L93 8Q103 2 103 -4V4Q103 10 93 16L28 56Q7 69 -16 58L-90.5 23Q-102 18 -103 12Z";

function ProgressLayers({ amount, total, brandMark }: { amount: number; total: number; brandMark?: ReactNode }) {
  const id = useId();
  const complete = amount === total;
  const gap = Math.min(22, 86 / (total - 1));
  return (
    <svg className="progress-layers" data-complete={complete} viewBox="-160 -109 320 218" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + "-edge"}>
          <stop stopColor="var(--layer-deep)" />
          <stop offset=".09" stopColor="var(--layer-glint)" />
          <stop offset=".15" stopColor="var(--layer-mid)" />
          <stop offset=".46" stopColor="var(--layer-deep)" />
          <stop offset=".56" stopColor="var(--layer-glint)" />
          <stop offset=".61" stopColor="var(--layer-mid)" />
          <stop offset=".89" stopColor="var(--layer-deep)" />
          <stop offset=".98" stopColor="var(--layer-glint)" />
        </linearGradient>
        <linearGradient id={id + "-face"} x2="100%" y2="80%">
          <stop stopColor="var(--layer-deep)" />
          <stop offset=".32" stopColor="var(--layer-mid)" />
          <stop offset=".78" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--layer-shine)" />
        </linearGradient>
        <linearGradient id={id + "-glass"} x2="100%" y2="80%">
          <stop stopColor="var(--layer-wire)" stopOpacity=".38" />
          <stop offset=".5" stopColor="var(--card)" stopOpacity=".45" />
          <stop offset="1" stopColor="var(--layer-wire)" stopOpacity=".32" />
        </linearGradient>
        <pattern id={id + "-grid"} width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r=".7" fill="var(--layer-wire)" />
        </pattern>
      </defs>
      <g className="progress-guides">
        <rect x="-160" y="-109" width="320" height="218" fill={`url(#${id}-grid)`} opacity=".35" />
        <path stroke="var(--layer-wire)" strokeWidth=".8" opacity=".42" strokeDasharray="2 3" d="M-160-57 160 93M-160 100 160-95M-160 44 107-109M-115-109 160 20" />
        <path stroke="var(--layer-wire)" d="M-120-60h10m-5-5v10M110 64h10m-5-5v10M-123 62h8m-4-4v8" />
      </g>
      <g className="progress-stack">
        {Array.from({ length: total }, (_, index) => {
          const top = index === total - 1;
          const y = complete ? 0 : ((total - 1) / 2 - index) * gap - 4;
          return (
            <g key={index} className="progress-plate" data-filled={index < amount} style={{ transform: `translateY(${y}px)` }}>
              <g stroke="var(--layer-wire)" strokeOpacity=".65">
                <path d={edge} fill={`url(#${id}-glass)`} />
                <path d={face} transform={projection} strokeWidth=".24" fill={`url(#${id}-glass)`} />
              </g>
              <g className="progress-ink" stroke="var(--layer-glint)">
                <path d={edge} fill={`url(#${id}-edge)`} strokeWidth=".75" />
                <path d={face} transform={projection} strokeWidth=".25" fill={`url(#${id}-face)`} />
              </g>
              {top && (
                <g transform={projection}>
                  <path className="progress-lid" d={face} fill="var(--card)" stroke="var(--layer-wire)" strokeWidth=".2" />
                  <path d={face} transform="translate(1.8 1.8) scale(.8875)" stroke="var(--layer-wire)" strokeOpacity=".45" strokeWidth=".12" />
                  {brandMark && <g transform="translate(6 6)">{brandMark}</g>}
                </g>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
