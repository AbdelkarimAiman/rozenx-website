// Custom WebGL2 hero sculpture (M12.5). No three.js, no dependencies.
// Screen-space SDF shader: geometric monolith wireframe + metallic/glass
// rings + orbiting nodes. All GL access happens inside createHeroRenderer,
// never at module scope, so SSR renders only the static
// photo fallback. Palettes are derived from the styles.css tokens
// (--primary, --accent-foreground, --signal, --hero-veil); runtime CSS-var
// values can replace the built-in token tables via paletteFromTokens().

export type Rgb = readonly [number, number, number];

export interface HeroPalette {
  /** Monolith + ring line work (--primary). */
  primary: Rgb;
  /** Glass ring faces / fresnel edge glow (--accent-foreground). */
  glass: Rgb;
  /** Single accent node (--signal). */
  signal: Rgb;
  /** Sculpture backdrop tint (--hero-veil), used for the soft glow field. */
  surface: Rgb;
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

/** One exponential smoothing step toward target (pure). */
export function smoothPointer(
  current: readonly [number, number],
  target: readonly [number, number],
  factor = 0.08,
): [number, number] {
  const k = clamp01(factor);
  return [
    current[0] + (clamp(target[0], -1, 1) - current[0]) * k,
    current[1] + (clamp(target[1], -1, 1) - current[1]) * k,
  ];
}

/** Standard oklch -> linear sRGB -> gamma-encoded sRGB, clamped to [0,1]. */
export function oklchToRgb(l: number, c: number, hueDeg: number): Rgb {
  const h = (hueDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const encode = (v: number) =>
    clamp01(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  return [
    encode(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3),
    encode(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3),
    encode(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3),
  ];
}

/** Parses "oklch(L C H)" / "oklch(L C H / A)"; returns null when invalid. */
export function parseOklch(value: string | undefined | null): Rgb | null {
  if (!value) return null;
  const match = value.match(/oklch\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s*(?:\/[^)]*)?\)/);
  if (!match) return null;
  const l = Number(match[1]);
  const c = Number(match[2]);
  const h = Number(match[3]);
  if (![l, c, h].every((n) => Number.isFinite(n))) return null;
  return oklchToRgb(l, c, h);
}

/** Token tables transcribed from styles.css :root / .dark (2026-12-11). */
export const LIGHT_PALETTE: HeroPalette = {
  primary: oklchToRgb(0.51366, 0.2515, 282.105),
  glass: oklchToRgb(0.37477, 0.22417, 275.558),
  signal: oklchToRgb(0.87, 0.17, 130),
  surface: oklchToRgb(0.98, 0.006, 285),
};

export const DARK_PALETTE: HeroPalette = {
  primary: oklchToRgb(0.57708, 0.22757, 286.026),
  glass: oklchToRgb(0.69053, 0.1646, 290.632),
  signal: oklchToRgb(0.87, 0.17, 130),
  surface: oklchToRgb(0.15, 0.025, 270),
};

/**
 * Builds a palette from computed CSS variables, falling back per-token to
 * the given palette. Pure; callers supply the var strings.
 */
export function paletteFromTokens(
  vars: Readonly<Partial<Record<string, string>>>,
  fallback: HeroPalette,
): HeroPalette {
  return {
    primary: parseOklch(vars["--primary"]) ?? fallback.primary,
    glass: parseOklch(vars["--accent-foreground"]) ?? fallback.glass,
    signal: parseOklch(vars["--signal"]) ?? fallback.signal,
    surface: parseOklch(vars["--hero-veil"]) ?? fallback.surface,
  };
}

export interface HeroUniforms {
  u_time: number;
  u_resolution: readonly [number, number];
  u_progress: number;
  u_pointer: readonly [number, number];
  /** Flattened [primary, glass, signal] rgb triplets. */
  u_colors: readonly number[];
  u_surface: Rgb;
  /** 1 = LTR, -1 = RTL mirrored layout. */
  u_dir: number;
  u_static: boolean;
}

export interface HoverUniformInput {
  timeMs: number;
  progress: number;
  pointer: readonly [number, number];
  palette: HeroPalette;
  resolution: readonly [number, number];
  mirrored?: boolean;
  staticFrame?: boolean;
}

/** Pure uniform computation shared by the renderer and tests. */
export function computeHeroUniforms(input: HoverUniformInput): HeroUniforms {
  return {
    u_time: Math.max(0, input.timeMs) / 1000,
    u_resolution: [Math.max(1, input.resolution[0]), Math.max(1, input.resolution[1])],
    u_progress: clamp01(input.progress),
    u_pointer: [clamp(input.pointer[0], -1, 1), clamp(input.pointer[1], -1, 1)],
    u_colors: [...input.palette.primary, ...input.palette.glass, ...input.palette.signal],
    u_surface: input.palette.surface,
    u_dir: input.mirrored ? -1 : 1,
    u_static: Boolean(input.staticFrame),
  };
}

const VERT_SRC = `#version 300 es
layout(location = 0) in vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

const FRAG_SRC = `#version 300 es
precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform float u_progress;
uniform vec2 u_pointer;
uniform vec3 u_colors[3];
uniform vec3 u_surface;
uniform float u_dir;
uniform bool u_static;
out vec4 outColor;

vec2 rot(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdEllipse(vec2 p, vec2 r) {
  vec2 q = abs(p);
  float k0 = length(q / r);
  float k1 = length(q / (r * r));
  return k1 == 0.0 ? -min(r.x, r.y) : k0 * (k0 - 1.0) / k1;
}
float lineMask(float d, float w) {
  float aa = fwidth(d) + 0.0015;
  return 1.0 - smoothstep(-w - aa, -w + aa, abs(d) - w);
}
float discMask(vec2 p, float r) {
  float aa = fwidth(length(p)) + 0.002;
  return 1.0 - smoothstep(r - aa, r + aa, length(p));
}

void main() {
  float t = u_static ? 0.85 : u_time;
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  p.x *= u_dir;
  vec2 par = vec2(u_pointer.x * u_dir, u_pointer.y);
  float mobile = 1.0 - smoothstep(0.55, 1.25, aspect);
  vec2 anchor = vec2(mix(0.34, 0.02, mobile), -0.03);
  p -= anchor;

  vec3 primary = u_colors[0];
  vec3 glass = u_colors[1];
  vec3 signal = u_colors[2];

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  vec2 g = abs(fract(vec2(p.x, p.y) * 5.0) - 0.5);
  float grid = smoothstep(0.48, 0.5, max(g.x, g.y)) * 0.035;
  col += u_surface * grid;
  alpha += grid;
  float glow = exp(-dot(p, p) * 4.5) * (0.10 + 0.04 * u_progress);
  col += mix(glass, u_surface, 0.55) * glow;
  alpha += glow;

  float sway = 0.035 * sin(t * 0.45);
  vec2 mp = p - par * vec2(0.018, 0.012);
  float sweep = 0.8 + 0.35 * par.x + 0.15 * sin(t * 0.7 + mp.y * 6.0);
  vec2 slabA = rot(mp, -0.30 + sway);
  float dA = sdBox(slabA, vec2(0.150, 0.260));
  float mA = lineMask(dA, 0.0045) * sweep;
  float mAi = lineMask(sdBox(slabA, vec2(0.128, 0.238)), 0.0025) * 0.55 * sweep;
  vec2 slabB = rot(mp, 0.55 - sway * 0.6);
  float mB = lineMask(sdBox(slabB, vec2(0.210, 0.082)), 0.004) * 0.8 * sweep;
  float fillA = (1.0 - smoothstep(-0.004, 0.004, dA)) * 0.05;
  col += primary * (mA + mAi + mB) + glass * fillA * 3.0;
  alpha += clamp(mA + mAi + mB, 0.0, 1.0) + fillA;
  vec2 corners[4];
  corners[0] = vec2(0.150, 0.260);
  corners[1] = vec2(-0.150, 0.260);
  corners[2] = vec2(0.150, -0.260);
  corners[3] = vec2(-0.150, -0.260);
  for (int i = 0; i < 4; i++) {
    vec2 cp = rot(slabA - corners[i], 0.30 - sway);
    float cm = discMask(cp, 0.010);
    col += mix(primary, glass, 0.4) * cm * 0.9;
    alpha += cm * 0.9;
  }

  vec2 rp = p - par * vec2(0.040, 0.026);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ang = 0.42 * fi - 0.55 + 0.14 * sin(t * (0.22 + 0.07 * fi) + fi * 2.1);
    ang += u_progress * (0.25 + 0.18 * fi);
    vec2 q = rot(rp, ang);
    vec2 radii = vec2(0.50 - 0.055 * fi, 0.175 - 0.018 * fi);
    float d = sdEllipse(q, radii);
    float arc = 0.78 + 0.22 * sin(atan(q.y, q.x) * 3.0 - t * 0.6 + fi * 1.7);
    float ringLine = lineMask(d, 0.0035) * arc;
    float ringFill = (1.0 - smoothstep(-0.003, 0.003, d)) * 0.045;
    vec3 ringCol = mix(glass, primary, 0.35 + 0.2 * fi);
    col += ringCol * ringLine + glass * ringFill * 3.0;
    alpha += clamp(ringLine, 0.0, 1.0) * 0.9 + ringFill;
  }

  vec2 np = p - par * vec2(0.058, 0.038);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float speed = 0.26 + 0.035 * fi;
    float a = t * speed * (i % 2 == 0 ? 1.0 : -0.82) + fi * 1.047;
    vec2 orbit = rot(np, 0.42) - rot(vec2(cos(a) * 0.545, sin(a) * 0.215), 0.42);
    float isSignal = i == 0 ? 1.0 : 0.0;
    float r = mix(0.0115, 0.0175, isSignal);
    float nm = discMask(orbit, r);
    vec3 nodeCol = mix(glass, signal, isSignal);
    col += nodeCol * nm * mix(0.85, 1.0, isSignal);
    alpha += nm * 0.9;
  }

  alpha = clamp(alpha, 0.0, 1.0);
  col = alpha > 0.001 ? col / alpha : col;
  outColor = vec4(col, alpha);
}
`;

export interface HeroRendererOptions {
  palette?: HeroPalette;
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) !== true) {
    const log = gl.getShaderInfoLog(shader);
    if (log) console.warn(`[hero-gl] shader compile failed: ${log}`);
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export interface HeroRenderer {
  /** Resizes the drawing buffer; DPR is capped at 2. Returns applied size. */
  resize(
    width: number,
    height: number,
    devicePixelRatio: number,
  ): { width: number; height: number; dpr: number };
  setProgress(progress: number): void;
  setPointerTarget(x: number, y: number): void;
  getPointer(): readonly [number, number];
  getProgress(): number;
  setPalette(palette: HeroPalette): void;
  setMirrored(mirrored: boolean): void;
  /** When paused, renderFrame/renderStaticFrame draw nothing. */
  setPaused(paused: boolean): void;
  isPaused(): boolean;
  /** Draws one frame; pointer smoothing advances toward the target. */
  renderFrame(timeMs: number): boolean;
  /** Draws a single static pose (u_static int uniform), reduced-motion/fallback. */
  renderStaticFrame(): boolean;
  isDestroyed(): boolean;
  /** Idempotent full teardown: buffer, program, shaders, context loss. */
  destroy(): void;
}

/**
 * Creates the renderer over an already-acquired WebGL2 context.
 * Returns null when program setup fails so callers fall back to the
 * static photo hero; never throws for GL failures.
 */
export function createHeroRenderer(
  gl: WebGL2RenderingContext,
  opts: HeroRendererOptions = {},
): HeroRenderer | null {
  let destroyed = false;
  let palette: HeroPalette = opts.palette ?? LIGHT_PALETTE;
  let mirrored = false;
  let progress = 0;
  let target: [number, number] = [0, 0];
  let pointer: [number, number] = [0, 0];
  let width = 1;
  let height = 1;
  let paused = false;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = vs ? compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC) : null;
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
    const log = gl.getProgramInfoLog(program);
    if (log) console.warn(`[hero-gl] program link failed: ${log}`);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const locations: Record<string, WebGLUniformLocation | null> = {};
  for (const name of [
    "u_time",
    "u_resolution",
    "u_progress",
    "u_pointer",
    "u_colors[0]",
    "u_surface",
    "u_dir",
    "u_static",
  ]) {
    locations[name] = gl.getUniformLocation(program, name);
  }

  function draw(timeMs: number, staticFrame: boolean): boolean {
    if (destroyed || paused) return false;
    pointer = smoothPointer(pointer, target);
    const u = computeHeroUniforms({
      timeMs,
      progress,
      pointer,
      palette,
      resolution: [width, height],
      mirrored,
      staticFrame,
    });
    gl.useProgram(program);
    gl.uniform1f(locations["u_time"] ?? null, u.u_time);
    gl.uniform2f(locations["u_resolution"] ?? null, u.u_resolution[0], u.u_resolution[1]);
    gl.uniform1f(locations["u_progress"] ?? null, u.u_progress);
    gl.uniform2f(locations["u_pointer"] ?? null, u.u_pointer[0], u.u_pointer[1]);
    gl.uniform3fv(locations["u_colors[0]"] ?? null, u.u_colors);
    gl.uniform3f(locations["u_surface"] ?? null, ...u.u_surface);
    gl.uniform1f(locations["u_dir"] ?? null, u.u_dir);
    gl.uniform1i(locations["u_static"] ?? null, u.u_static ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  return {
    resize(w, h, dpr) {
      const appliedDpr = Number.isFinite(dpr) && dpr > 0 ? Math.min(dpr, 2) : 1;
      width = Math.max(1, Math.round(w * appliedDpr));
      height = Math.max(1, Math.round(h * appliedDpr));
      const canvas = gl.canvas as HTMLCanvasElement | undefined;
      if (canvas && canvas.width !== width) canvas.width = width;
      if (canvas && canvas.height !== height) canvas.height = height;
      if (!destroyed) gl.viewport(0, 0, width, height);
      return { width, height, dpr: appliedDpr };
    },
    setProgress(p) {
      progress = clamp01(p);
    },
    setPointerTarget(x, y) {
      target = [clamp(x, -1, 1), clamp(y, -1, 1)];
    },
    getPointer() {
      return pointer;
    },
    getProgress() {
      return progress;
    },
    setPalette(p) {
      palette = p;
    },
    setMirrored(m) {
      mirrored = m;
    },
    setPaused(p) {
      paused = p;
    },
    isPaused() {
      return paused;
    },
    renderFrame(timeMs) {
      return draw(timeMs, false);
    },
    renderStaticFrame() {
      return draw(850, true);
    },
    isDestroyed() {
      return destroyed;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      try {
        gl.deleteBuffer(buffer);
      } catch {
        /* best-effort teardown */
      }
      try {
        gl.deleteProgram(program);
      } catch {
        /* best-effort teardown */
      }
      // Deliberately no WEBGL_lose_context here (accepted by sec for M12.5):
      // React StrictMode remounts the same canvas element in dev, and a lost
      // context cannot be reused without the forbidden re-init/crash-loop
      // path. Deleting buffer+program and dropping the canvas node releases
      // the GPU objects; the live context count stays bounded by live
      // canvases (=1).
    },
  };
}
