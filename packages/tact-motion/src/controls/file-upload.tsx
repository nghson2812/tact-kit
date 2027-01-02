"use client";
import * as React from "react";
import type { ComponentProps, DragEvent, ReactNode } from "react";
import { Ink, InkShape } from "./ink.tsx";
import { Scene, clamp, mix, tune, useScene, type Size } from "./scene.ts";
import { Basket, Rocket, Sparkles, drawSparkles, place } from "./things.tsx";
import { composeHandlers, mergeRefs } from "./utils.ts";

const GROUND = 188;
const R = 20;
const FEET = GROUND - R;
const HOME = 46;
const PAD = GROUND - 22;
const SKY = 42;
const PUFFS = 6;
type Work = "none" | "busy" | "done" | "failed";
type Point = { x: number; y: number };

/** Ink catches the files in a basket and puts them in a rocket. The height of the rocket is the progress. */
class UploadScene extends Scene {
  protected override readonly high = 200;
  ink = new Ink(this, "ink", HOME, FEET, R);
  private basket = this.spring(0, 380, 20);
  private rocket = this.spring(0, 260, 18);
  private lift = this.spring(PAD, 46, 11);
  private turn = this.spring(0, 90, 9);
  private phase: "home" | "drag" | "catch" | "carry" | "fly" | "away" | "crash" = "home";
  private work: Work = "none";
  private share = 0;
  private parcel: { t: number; time: number; a: Point; b: () => Point; high: number; land: () => void } | null = null;
  private smokeAt = -9;
  private smokeX = 0;
  private sparkAt = -9;

  private get padX() {
    return this.w - 44;
  }
  constructor() {
    super();
    tune(this.ink.x, HOME, 90, 14);
  }

  /** The person drags files over the field. He runs along below them. */
  drag(point: Point | null) {
    const { ink } = this;
    if (this.quiet) return;
    if (point) {
      if (this.phase !== "drag") {
        if (this.phase === "catch" || this.phase === "carry") return;
        this.drop("calm", "bye");
        this.phase = "drag";
        this.basket.t = 1;
        ink.feel("alert");
        ink.kick(-5);
      }
      tune(ink.x, clamp(point.x / this.s, 30, this.w - 34), 150, 17);
      ink.look((point.x / this.s - ink.x.v) / 90, -0.9);
    } else if (this.phase === "drag") {
      ink.feel("sad");
      ink.look(0, 0.3);
      this.basket.t = 0;
      this.phase = this.work === "busy" ? "fly" : "home";
      this.goHome(0.7);
    }
    this.wake();
  }
  receive(point: Point | null) {
    const { ink } = this;
    this.drop();
    if (this.quiet) {
      this.phase = "fly";
      return this.wake();
    }
    const from = point ? { x: clamp(point.x / this.s, 24, this.w - 24), y: point.y / this.s } : { x: HOME + 46, y: -14 };
    this.phase = "catch";
    this.basket.t = 1;
    tune(ink.x, clamp(from.x, 30, this.w - 34), 260, 24);
    ink.feel("alert");
    ink.look(0, -1);
    const top = () => ({ x: ink.at.x, y: ink.at.y - R - 13 });
    this.parcel = {
      t: 0, time: 0.42, a: from, b: top, high: 5, land: () => {
        ink.kick(9);
        ink.feel("joy");
        this.cue("carry", 0.26, () => this.carry());
      },
    };
    this.wake();
  }
  private carry() {
    const { ink } = this;
    this.phase = "carry";
    this.turn.t = 0;
    this.rocket.t = 1;
    if (this.work !== "busy") tune(this.lift, PAD, 200, 24);
    ink.feel("determined");
    ink.look(1, 0);
    tune(ink.x, this.padX - 50, 110, 17);
    this.cue("throw", 0.5, () => {
      const start = { x: ink.at.x, y: ink.at.y - R - 13 };
      ink.y.d = -260;
      ink.kick(-4);
      ink.look(0.7, -0.6);
      this.basket.t = 0;
      this.parcel = {
        t: 0, time: 0.36, a: start, b: () => ({ x: this.padX, y: this.lift.v }), high: 26, land: () => {
          this.rocket.d = 5;
          this.launch();
        },
      };
    });
  }
  private launch() {
    const { ink } = this;
    this.phase = "fly";
    this.smokeAt = this.time;
    this.smokeX = this.padX;
    ink.feel("alert");
    ink.x.d = -170;
    tune(ink.x, this.padX - 74, 120, 17);
  }

  /** The state of the real upload. The rocket follows it as soon as it is loaded. */
  report(work: Work, part: number) {
    const before = this.work;
    this.work = work;
    this.share = part;
    if (work === "none" && before !== "none") {
      this.drop();
      this.parcel = null;
      this.rocket.t = this.basket.t = 0;
      this.goHome(0);
      this.phase = "home";
    }
    if (work === "busy" && this.phase === "crash") {
      // A second try: the rocket stands up again.
      this.drop();
      this.turn.t = 0;
      this.ink.feel("determined");
      if (this.quiet) this.phase = "fly";
      else this.cue("again", 0.45, () => this.launch());
    }
    this.wake();
  }
  private goHome(delay: number) {
    this.cue("calm", delay, () => {
      tune(this.ink.x, HOME, 60, 13);
      this.ink.feel("normal");
      this.ink.look(-0.4, 0);
      this.cue("home", 0.8, () => {
        if (this.phase === "away") this.phase = "home";
      });
    });
  }
  private leave() {
    const { ink } = this;
    this.phase = "away";
    tune(this.lift, -150, 60, 9);
    this.lift.d -= 130;
    this.sparkAt = this.time + 0.32;
    ink.feel("joy");
    ink.look(0.8, -1);
    ink.y.d = -330;
    this.cue("hop", 0.5, () => (ink.y.d = -260));
    this.cue("gone", 0.75, () => {
      this.rocket.t = 0;
      this.goHome(0.5);
    });
  }
  private crash() {
    const { ink } = this;
    this.phase = "crash";
    this.smokeX = this.padX;
    tune(this.lift, PAD + 8, 150, 12);
    tune(this.turn, 98, 60, 8);
    ink.feel("shock");
    ink.look(0.8, -0.4);
    this.cue("bang", 0.36, () => {
      this.smokeAt = this.time;
      ink.y.d = -200;
      ink.x.d = -240;
      ink.kick(7);
      ink.feel("dazed");
    });
    this.cue("calm", 1.6, () => {
      ink.feel("sad");
      ink.look(0.8, 0.3);
    });
  }

  protected override busy() {
    return !this.quiet && (this.parcel !== null || this.phase === "fly" || this.time - this.smokeAt < 0.8 || this.time - this.sparkAt < 0.6);
  }
  protected override step(dt: number) {
    const { ink } = this;
    if (this.quiet) {
      this.parcel = null;
      this.basket.t = 0;
      ink.x.t = HOME;
      this.rocket.t = this.work === "busy" || this.work === "failed" ? 1 : 0;
      this.turn.t = this.work === "failed" ? 98 : 0;
      this.lift.t = this.work === "failed" ? PAD + 8 : mix(PAD, SKY, this.share);
      this.phase = this.work === "failed" ? "crash" : this.work === "busy" ? "fly" : "home";
      ink.feel(this.work === "failed" ? "sad" : this.work === "done" ? "joy" : "normal");
      return;
    }
    const { parcel } = this;
    if (parcel) {
      parcel.t += dt / parcel.time;
      if (parcel.t >= 1) {
        this.parcel = null;
        parcel.land();
      }
    }
    if (this.phase === "fly") {
      tune(this.lift, mix(PAD, SKY, this.share), 46, 11);
      this.turn.t = 3 * Math.sin(this.time * 5);
      ink.look(0.8, (this.lift.v - ink.y.v) / 70);
      if (ink.mood === "alert" && this.time - this.smokeAt > 1) ink.feel("normal");
      if (this.time - this.smokeAt > 0.25) {
        if (this.work === "done") this.leave();
        else if (this.work === "failed") this.crash();
      }
    }
    if (this.phase === "home" && ink.mood === "normal") ink.lookAt(this.pointer);
  }
  protected override collide() {
    // Quick little steps while he runs.
    const { ink } = this;
    const speed = Math.abs(ink.x.d);
    if (speed > 60 && ink.y.v > FEET - 0.6 && ink.y.d >= -1) ink.y.d = -Math.min(120, 46 + speed * 0.2);
    if (ink.y.v > FEET) {
      if (ink.y.d > 140) ink.kick(ink.y.d * 0.016);
      ink.y.v = FEET;
      ink.y.d = 0;
    }
  }
  protected draw() {
    const { ink } = this;
    ink.shadowY = GROUND;
    ink.draw();
    place(this.part("basket"), ink.at.x, ink.at.y - R + 1, this.basket.v, ink.tilt.v + clamp(ink.x.d * 0.02, -9, 9));
    const parcel = this.part("parcel");
    if (this.parcel && !this.quiet) {
      const { a, b, high } = this.parcel;
      const u = clamp(this.parcel.t);
      const end = b();
      const fall = this.phase === "catch" ? u * u : u;
      place(parcel, mix(a.x, end.x, u), mix(a.y, end.y, fall) - 4 * high * u * (1 - u), this.phase === "carry" ? 1 - 0.55 * u : 1, 200 * u);
    } else place(parcel, ink.at.x, ink.at.y - R - 10, this.basket.t === 1 && (this.phase === "catch" || this.phase === "carry") ? 1 : 0, 8);

    const node = this.part("rocket");
    place(node, this.padX, this.lift.v, this.rocket.v, this.turn.v);
    node.style.opacity = clamp((this.lift.v + 90) / 60).toFixed(2);
    const burn = !this.quiet && (this.phase === "fly" || this.phase === "away") ? clamp(0.55 - this.lift.d * 0.006, 0.35, 1.7) * (0.86 + 0.14 * Math.sin(this.time * 61)) : 0;
    this.part("flame").setAttribute("transform", `translate(0 17) scale(${clamp(burn, 0, 1.05).toFixed(3)} ${burn.toFixed(3)})`);
    const t = (this.time - this.smokeAt) / 0.75;
    [...this.part("smoke").children].forEach((puff, i) => {
      const side = i - (PUFFS - 1) / 2;
      const on = t > 0 && t < 1 && !this.quiet;
      puff.setAttribute("cx", (this.smokeX + side * (5 + 17 * Math.sqrt(clamp(t)))).toFixed(2));
      puff.setAttribute("cy", (GROUND - 4 - 12 * clamp(t) * ((i % 3) + 0.4)).toFixed(2));
      puff.setAttribute("r", (on ? (5 + (i % 3) * 2) * (1 - t) + 2 : 0).toFixed(2));
    });
    drawSparkles(this.part("sparks"), this.padX, 26, this.quiet ? 1 : clamp((this.time - this.sparkAt) / 0.5));
    this.part("sparks").style.visibility = this.time < this.sparkAt ? "hidden" : "";
  }
}

export type UploadFile = {
  id: string;
  name: string;
  /** Bytes. */
  size: number;
  /** From 0 to 100. */
  progress: number;
  status: "uploading" | "done" | "failed";
};
export type FileUploadProps = Omit<ComponentProps<"div">, "children" | "ref"> & {
  label: string;
  hint?: ReactNode;
  files: readonly UploadFile[];
  /** The caller uploads the files and reports the progress in `files`. */
  onFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
  onRetry?: (id: string) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  size?: Size;
  labels?: {
    dropHint?: string;
    retry?: string;
    remove?: string;
    uploading?: string;
    done?: string;
    failed?: string;
    formatSize?: (bytes: number) => string;
  };
};

const defaultFormatSize = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

export const FileUpload = React.forwardRef<HTMLDivElement, FileUploadProps>(function FileUpload(
  {
    label,
    hint,
    files,
    onFiles,
    onRemove,
    onRetry,
    accept,
    multiple = true,
    disabled = false,
    size = "default",
    labels,
    className = "",
    style,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    ...props
  },
  forwardedRef,
) {
  const [root, scene] = useScene<HTMLDivElement, UploadScene>(() => new UploadScene());
  const input = React.useRef<HTMLInputElement>(null);
  const outerRef = React.useMemo(() => mergeRefs(forwardedRef), [forwardedRef]);
  const known = React.useRef<ReadonlySet<string>>(new Set(files.map((file) => file.id)));
  const dropped = React.useRef<Point | null>(null);
  const depth = React.useRef(0);
  const [over, setOver] = React.useState(false);
  const id = React.useId();
  // Only the files of the current trip count. A finished file from before does not hold the rocket.
  const moving = files.filter((file) => file.status === "uploading");
  const failed = files.some((file) => file.status === "failed");
  const work: Work = moving.length ? "busy" : failed ? "failed" : files.length ? "done" : "none";
  const part = moving.length ? moving.reduce((sum, file) => sum + file.progress, 0) / moving.length / 100 : work === "done" ? 1 : 0;
  const {
    dropHint = "Drop files here",
    retry: retryLabel = "Try again",
    remove: removeLabel,
    uploading: uploadingLabel = "Uploading",
    done: doneLabel = "uploaded",
    failed: failedLabel = "Upload failed",
    formatSize = defaultFormatSize,
  } = labels ?? {};
  React.useEffect(() => {
    const fresh = files.some((file) => !known.current.has(file.id));
    known.current = new Set(files.map((file) => file.id));
    scene.report(work, part);
    if (fresh) scene.receive(dropped.current);
    dropped.current = null;
  }, [scene, files, work, part]);
  React.useEffect(() => {
    if (!disabled || !over) return;
    depth.current = 0;
    setOver(false);
    scene.drag(null);
  }, [disabled, over, scene]);

  const at = (event: DragEvent) => {
    const box = root.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const holdsFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");
  const say = over
    ? dropHint
    : work === "done"
      ? `${files.length === 1 ? files[0]!.name : `${files.length} files`} ${doneLabel}`
      : work === "failed"
        ? failedLabel
        : work === "busy"
          ? uploadingLabel
          : "";
  return (
    <div {...props} ref={outerRef} className={`tm tm-upload ${className}`} data-size={size} data-disabled={disabled || undefined} style={style}>
      <div
        ref={root} className="tm-drop-zone" data-over={over || undefined} aria-disabled={disabled || undefined}
        onDragEnter={composeHandlers(onDragEnter, (event) => {
          if (!holdsFiles(event)) return;
          event.preventDefault();
          if (disabled) return;
          depth.current++;
          setOver(true);
          scene.drag(at(event));
        })}
        onDragOver={composeHandlers(onDragOver, (event) => {
          if (!holdsFiles(event)) return;
          event.preventDefault();
          if (disabled) return;
          event.dataTransfer.dropEffect = "copy";
          scene.drag(at(event));
        })}
        onDragLeave={composeHandlers(onDragLeave, (event) => {
          if (!holdsFiles(event) || disabled || --depth.current > 0) return;
          depth.current = 0;
          setOver(false);
          scene.drag(null);
        })}
        onDrop={composeHandlers(onDrop, (event) => {
          if (!holdsFiles(event)) return;
          event.preventDefault();
          depth.current = 0;
          setOver(false);
          if (disabled) return;
          const list = [...event.dataTransfer.files];
          if (!list.length) return scene.drag(null);
          dropped.current = at(event);
          onFiles(multiple ? list : list.slice(0, 1));
        })}
      >
        <button type="button" className="tm-drop-button" disabled={disabled} aria-describedby={hint ? id : undefined} onClick={() => input.current?.click()}>{label}</button>
        {hint && <span id={id} className="tm-drop-hint">{hint}</span>}
        <input
          ref={input} type="file" hidden tabIndex={-1} accept={accept} multiple={multiple} disabled={disabled}
          onChange={(event) => {
            const list = [...(event.target.files ?? [])];
            event.target.value = "";
            if (list.length) onFiles(list);
          }}
        />
        <svg className="tm-stage" aria-hidden="true">
          <g data-p="smoke">{Array.from({ length: PUFFS }, (_, i) => <circle key={i} className="tm-smoke" />)}</g>
          <Rocket />
          <Sparkles />
          <InkShape name="ink" />
          <g data-p="parcel"><rect className="tm-paper" x="-9" y="-11" width="18" height="22" rx="3" /><path className="tm-paper-line" d="M-4.5 -5H4.5M-4.5 0H4.5M-4.5 5H1.5" /></g>
          <Basket />
        </svg>
      </div>
      {files.length > 0 && (
        <ul className="tm-files">
          {files.map((file) => (
            <li key={file.id} data-status={file.status}>
              <span className="tm-file-name">{file.name}</span>
              <span className="tm-file-state">{file.status === "done" ? `${formatSize(file.size)}, ${doneLabel}` : file.status === "failed" ? failedLabel : `${Math.round(file.progress)}% of ${formatSize(file.size)}`}</span>
              {file.status === "failed" && onRetry && <button type="button" className="tm-file-retry" disabled={disabled} onClick={() => onRetry(file.id)}>{retryLabel}</button>}
              <button type="button" className="tm-file-remove" disabled={disabled} aria-label={`${file.status === "uploading" ? removeLabel ?? "Cancel" : removeLabel ?? "Remove"} ${file.name}`} onClick={() => onRemove(file.id)}><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2L12 12M12 2L2 12" /></svg></button>
              <span className="tm-file-bar" aria-hidden="true"><span style={{ transform: `scaleX(${file.status === "done" ? 1 : file.progress / 100})` }} /></span>
            </li>
          ))}
        </ul>
      )}
      <span className="tm-sr" role="status" aria-live="polite">{say}</span>
    </div>
  );
});
