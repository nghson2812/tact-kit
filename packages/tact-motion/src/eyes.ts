/**
 * Parametric SVG eye contour generator.
 * One closed path smoothly morphs between open, blinking, widened, squeezed,
 * slanted, asleep-arc, and happy eyes without sprite sheets or keyframes.
 */
import { clamp, mix, smoothstep } from "./springs.ts";

const SAMPLES = 22;

function f(value: number): string {
  return value.toFixed(2);
}

function smoothMax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
}

export interface EyeParams {
  cx: number;
  cy: number;
  /** 0 = closed line, 1 = open. */
  open: number;
  /** 0 = neutral, 1 = surprised/wide. */
  widen: number;
  /** 0 = normal, 1 = squeezed shut (chevron). */
  squeeze: number;
  /** -1 = left eye, +1 = right eye (mirrors chevron and slant). */
  side: -1 | 1;
  /** Uniform scale multiplier. */
  scale: number;
  /** Tilt of upper lid (+ = focused/angry, - = shy/worried). */
  slant: number;
  /** Closed-line curve (+ = calm sleep smile, - = frown). */
  curve: number;
  /** 0 = neutral, 1 = happy crescent arc. */
  happy: number;
}

function buildHappyPath(cx: number, cy: number, scale: number, happy: number, widen: number): string {
  const hw = mix(6.8 + widen * 1.1, 10.8, happy);
  const hh = mix(14.5 + widen * 4.5, 10.5, happy);
  const rr = Math.min(hw, hh);
  const straight = hh - rr;
  const pts: string[] = [];

  for (let i = 0; i <= 18; i++) {
    const a = Math.PI * (1 - i / 18);
    pts.push(`${f(cx + hw * Math.cos(a) * scale)} ${f(cy + (-straight - rr * Math.sin(a)) * scale)}`);
  }
  for (let i = 0; i <= 18; i++) {
    const a = (Math.PI * i) / 18;
    const x = Math.cos(a);
    const bottomY = mix(straight + rr * Math.sin(a), 3.0 - 6.0 * (1 - x * x), happy);
    pts.push(`${f(cx + hw * x * scale)} ${f(cy + bottomY * scale)}`);
  }
  return `M${pts.join("L")}Z`;
}

/**
 * Generates an SVG `d` path string centered at `(cx, cy)` inside a standard
 * `100 × 100` dot coordinate space (radius ~42).
 */
export function buildEyePath(params: EyeParams): string {
  const open = clamp(params.open, 0, 1.05);
  const widen = clamp(params.widen, 0, 1.2);
  const squeeze = clamp(params.squeeze, 0, 1);
  const happy = clamp(params.happy, 0, 1.1);
  const scale = Math.max(0, params.scale);

  if (happy > 0.03) {
    return buildHappyPath(params.cx, params.cy - happy * 1.6, scale, happy, widen * (1 - clamp(happy)));
  }

  const hw = mix(6.8, 8.2, widen);
  const hh = mix(14.5, 19.2, widen);
  const straight = hh - hw;
  const lid = -hh + 2 * hh * (1 - clamp(open)) - 7.5 * smoothstep(0.84, 1, open) * (1 - clamp(Math.abs(params.slant) * 5));
  const openBlend = smoothstep(0.02, 0.34, open);
  const pts: string[] = [];

  const push = (cosA: number, y0: number) => {
    const baseX = hw * cosA;
    const capY = straight + hw * Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const lidY = lid - 1 + params.slant * baseX * params.side + Math.abs(params.slant) * hw * 0.9;
    const openY = Math.min(capY, smoothMax(lidY, y0, 4.4 * clamp(1.6 - open + Math.abs(params.slant) * 2)));
    const closedY = 1.6 + params.curve * (2.8 - 5.6 * cosA * cosA);
    let x = mix(10.6 * cosA, baseX, openBlend);
    let y = mix(closedY, openY, openBlend);
    const v = clamp(y0 / hh, -1, 1);
    x = mix(x, params.side * (5.8 - 11.6 * Math.abs(v)), squeeze);
    y = mix(y, 8.8 * v, squeeze);
    pts.push(`${f(params.cx + x * scale)} ${f(params.cy + y * scale)}`);
  };

  for (let i = 0; i <= SAMPLES; i++) {
    const a = Math.PI * (1 - i / SAMPLES);
    push(Math.cos(a), -straight - hw * Math.sin(a));
  }
  for (const u of [-0.5, 0, 0.5]) push(1, straight * u);
  for (let i = 0; i <= SAMPLES; i++) {
    const a = (Math.PI * i) / SAMPLES;
    push(Math.cos(a), straight + hw * Math.sin(a));
  }
  for (const u of [0.5, 0, -0.5]) push(-1, straight * u);

  return `M${pts.join("L")}Z`;
}
