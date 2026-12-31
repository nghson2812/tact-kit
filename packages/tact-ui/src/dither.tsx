import * as React from "react";
import { cn } from "./cn";
import { usePrefersReducedMotion } from "./reduced-motion";

export type DitherPattern = "waves" | "contour" | "horizon" | "veil";

export interface DitherProps extends React.HTMLAttributes<HTMLDivElement> {
  pattern?: DitherPattern;
  colors?: [string, string];
  pixelSize?: number;
  speed?: number;
  interactive?: boolean;
}

type RgbTuple = [number, number, number];

const DEFAULT_BG: RgbTuple = [0.957, 0.961, 0.965];
const DEFAULT_FG: RgbTuple = [0.0, 0.4, 0.557];

const PATTERN_INDEX: Record<DitherPattern, number> = {
  waves: 0,
  contour: 1,
  horizon: 2,
  veil: 3,
};

const VERTEX_SHADER_SRC = `#version 300 es
in vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_pixelSize;
uniform int u_pattern;
uniform vec3 u_colorBg;
uniform vec3 u_colorFg;
uniform vec2 u_pointer;
uniform float u_interactive;

out vec4 fragColor;

float bayer4x4(ivec2 cell) {
  int index = (cell.y & 3) * 4 + (cell.x & 3);
  if (index == 0) return 0.0 / 16.0;
  if (index == 1) return 8.0 / 16.0;
  if (index == 2) return 2.0 / 16.0;
  if (index == 3) return 10.0 / 16.0;
  if (index == 4) return 12.0 / 16.0;
  if (index == 5) return 4.0 / 16.0;
  if (index == 6) return 14.0 / 16.0;
  if (index == 7) return 6.0 / 16.0;
  if (index == 8) return 3.0 / 16.0;
  if (index == 9) return 11.0 / 16.0;
  if (index == 10) return 1.0 / 16.0;
  if (index == 11) return 9.0 / 16.0;
  if (index == 12) return 15.0 / 16.0;
  if (index == 13) return 7.0 / 16.0;
  if (index == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

float patternValue(vec2 uv, float t, int pattern) {
  if (pattern == 0) {
    float w1 = sin(uv.x * 6.0 + t * 1.2) * cos(uv.y * 4.0 - t * 0.8);
    float w2 = sin((uv.x + uv.y) * 5.0 - t * 0.9);
    return 0.42 + 0.28 * (w1 * 0.6 + w2 * 0.4);
  }
  if (pattern == 2) {
    float wave = 0.08 * sin(uv.x * 5.0 + t * 0.9) + 0.04 * cos(uv.x * 11.0 - t * 0.6);
    float band = 1.0 - smoothstep(0.15, 0.85, uv.y + wave);
    return clamp(band * 0.78, 0.0, 1.0);
  }
  if (pattern == 3) {
    float v1 = sin(uv.x * 3.5 - uv.y * 4.5 + t * 0.7);
    float v2 = cos(uv.x * 7.0 + uv.y * 2.5 - t * 0.5);
    return 0.4 + 0.3 * (v1 * 0.55 + v2 * 0.45);
  }
  // contour (default)
  vec2 p = uv * 2.0 - 1.0;
  float field = sin(p.x * 3.1 + t * 0.6) * cos(p.y * 2.7 - t * 0.5)
              + 0.5 * sin(length(p) * 5.5 - t * 0.8);
  float bands = abs(fract(field * 1.4) - 0.5) * 2.0;
  return clamp(0.15 + 0.65 * (1.0 - bands), 0.0, 1.0);
}

void main() {
  float px = max(1.0, u_pixelSize);
  vec2 snapped = floor(gl_FragCoord.xy / px) * px + 0.5 * px;
  vec2 uv = snapped / max(u_resolution, vec2(1.0));

  float value = patternValue(uv, u_time, u_pattern);
  if (u_interactive > 0.5) {
    vec2 diff = uv - u_pointer;
    diff.x *= u_resolution.x / max(u_resolution.y, 1.0);
    value += 0.28 * exp(-dot(diff, diff) * 14.0);
  }

  ivec2 cell = ivec2(floor(gl_FragCoord.xy / px));
  float threshold = bayer4x4(cell);
  float dotMask = step(threshold, clamp(value, 0.0, 1.0));

  fragColor = vec4(mix(u_colorBg, u_colorFg, dotMask), 1.0);
}
`;

function parseCssColor(raw: string): RgbTuple | null {
  const value = raw.trim();
  if (!value) return null;

  if (value.startsWith("#")) {
    const hex = value.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if ([r, g, b].every(Number.isFinite)) return [r / 255, g / 255, b / 255];
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if ([r, g, b].every(Number.isFinite)) return [r / 255, g / 255, b / 255];
    }
    return null;
  }

  const rgbMatch = value.match(
    /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i,
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if ([r, g, b].every(Number.isFinite)) {
      return [r / 255, g / 255, b / 255];
    }
  }

  return null;
}

function resolveColors(colors?: [string, string]): [RgbTuple, RgbTuple] {
  if (colors) {
    return [
      parseCssColor(colors[0]) ?? DEFAULT_BG,
      parseCssColor(colors[1]) ?? DEFAULT_FG,
    ];
  }
  if (typeof window === "undefined" || typeof getComputedStyle !== "function") {
    return [DEFAULT_BG, DEFAULT_FG];
  }
  const styles = getComputedStyle(document.documentElement);
  const bg = parseCssColor(styles.getPropertyValue("--background")) ?? DEFAULT_BG;
  const fg = parseCssColor(styles.getPropertyValue("--brand")) ?? DEFAULT_FG;
  return [bg, fg];
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * WebGL2 4x4 Bayer-ordered dithering backdrop.
 * Falls back to a static CSS dot pattern when reduced motion is enabled or WebGL2 is unavailable.
 */
export function Dither({
  pattern = "contour",
  colors,
  pixelSize = 3,
  speed = 0.4,
  interactive = false,
  className,
  style,
  ...props
}: DitherProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [webglUnsupported, setWebglUnsupported] = React.useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (prefersReducedMotion || webglUnsupported) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        powerPreference: "low-power",
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      setWebglUnsupported(true);
      return;
    }

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fragmentShader = compileShader(
      gl,
      gl.FRAGMENT_SHADER,
      FRAGMENT_SHADER_SRC,
    );
    if (!vertexShader || !fragmentShader) {
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
      setWebglUnsupported(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      setWebglUnsupported(true);
      return;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      setWebglUnsupported(true);
      return;
    }

    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLocation = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLocation);
    gl.vertexAttribPointer(posLocation, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uPixelSize = gl.getUniformLocation(program, "u_pixelSize");
    const uPattern = gl.getUniformLocation(program, "u_pattern");
    const uColorBg = gl.getUniformLocation(program, "u_colorBg");
    const uColorFg = gl.getUniformLocation(program, "u_colorFg");
    const uPointer = gl.getUniformLocation(program, "u_pointer");
    const uInteractive = gl.getUniformLocation(program, "u_interactive");

    let [colorBg, colorFg] = resolveColors(colors);
    const refreshColors = () => {
      [colorBg, colorFg] = resolveColors(colors);
    };

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(rect.width * dpr));
      const height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl?.viewport(0, 0, canvas.width, canvas.height);
    };

    syncSize();
    const resizeObserver =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => syncSize())
        : null;
    resizeObserver?.observe(canvas);

    const themeObserver =
      typeof MutationObserver === "function" && !colors
        ? new MutationObserver(refreshColors)
        : null;
    themeObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });

    const colorSchemeQuery =
      typeof window.matchMedia === "function" && !colors
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    colorSchemeQuery?.addEventListener("change", refreshColors);

    let pointerX = 0.5;
    let pointerY = 0.5;
    let pointerActive = false;

    const handlePointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerX = (event.clientX - rect.left) / rect.width;
      pointerY = 1 - (event.clientY - rect.top) / rect.height;
      pointerActive =
        pointerX >= 0 && pointerX <= 1 && pointerY >= 0 && pointerY <= 1;
    };

    const handlePointerLeave = () => {
      pointerActive = false;
    };

    if (interactive) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      window.addEventListener("pointerleave", handlePointerLeave);
    }

    let rafId = 0;
    let disposed = false;
    const startTime = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const renderFrame = (now: number) => {
      if (disposed || document.hidden || !gl) {
        rafId = 0;
        return;
      }

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, ((now - startTime) / 1000) * speed);
      gl.uniform1f(uPixelSize, Math.max(1, pixelSize) * dpr);
      gl.uniform1i(uPattern, PATTERN_INDEX[pattern]);
      gl.uniform3f(uColorBg, colorBg[0], colorBg[1], colorBg[2]);
      gl.uniform3f(uColorFg, colorFg[0], colorFg[1], colorFg[2]);
      gl.uniform2f(uPointer, pointerX, pointerY);
      gl.uniform1f(uInteractive, interactive && pointerActive ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      rafId = requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && !rafId) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (!document.hidden) {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      resizeObserver?.disconnect();
      themeObserver?.disconnect();
      colorSchemeQuery?.removeEventListener("change", refreshColors);
      if (interactive) {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerleave", handlePointerLeave);
      }
      gl?.deleteBuffer(buffer);
      gl?.deleteVertexArray(vao);
      gl?.deleteProgram(program);
      gl?.deleteShader(vertexShader);
      gl?.deleteShader(fragmentShader);
    };
  }, [prefersReducedMotion, webglUnsupported, pattern, colors, pixelSize, speed, interactive]);

  if (prefersReducedMotion || webglUnsupported) {
    const dotSpacing = Math.max(6, pixelSize * 3);
    return (
      <div
        aria-hidden="true"
        data-dither-fallback="true"
        className={cn("pointer-events-none relative overflow-hidden", className)}
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, var(--brand) 1px, transparent 0)",
          backgroundSize: `${dotSpacing}px ${dotSpacing}px`,
          ...style,
        }}
        {...props}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none relative overflow-hidden", className)}
      style={style}
      {...props}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
