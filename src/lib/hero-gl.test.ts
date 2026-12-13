import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  clamp,
  clamp01,
  computeHeroUniforms,
  createHeroRenderer,
  oklchToRgb,
  paletteFromTokens,
  parseOklch,
  smoothPointer,
  LIGHT_PALETTE,
  DARK_PALETTE,
} from "./hero-gl";

describe("hero-gl pure helpers", () => {
  it("clamp/clamp01 bound values and survive NaN", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp01(0.5)).toBe(0.5);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  it("smoothPointer moves toward target without overshoot and clamps target", () => {
    const [x, y] = smoothPointer([0, 0], [1, -1], 0.08);
    expect(x).toBeCloseTo(0.08);
    expect(y).toBeCloseTo(-0.08);
    const [cx] = smoothPointer([0, 0], [99, 0], 1);
    expect(cx).toBe(1);
  });

  it("oklchToRgb maps black/white extremes", () => {
    const black = oklchToRgb(0, 0, 0);
    expect(black[0]).toBeCloseTo(0);
    expect(black[1]).toBeCloseTo(0);
    expect(black[2]).toBeCloseTo(0);
    const white = oklchToRgb(1, 0, 0);
    expect(white[0]).toBeCloseTo(1);
    expect(white[1]).toBeCloseTo(1);
    expect(white[2]).toBeCloseTo(1);
  });

  it("parseOklch parses oklch() with and without alpha, rejects junk", () => {
    expect(parseOklch("oklch(0.51366 0.2515 282.105)")).not.toBeNull();
    expect(parseOklch("oklch(0.98 0.006 285 / 96%)")).not.toBeNull();
    expect(parseOklch("red")).toBeNull();
    expect(parseOklch(undefined)).toBeNull();
    expect(parseOklch("")).toBeNull();
  });

  it("light and dark palettes differ and match their token tables", () => {
    expect(LIGHT_PALETTE.primary).not.toEqual(DARK_PALETTE.primary);
    expect(LIGHT_PALETTE.surface).not.toEqual(DARK_PALETTE.surface);
    expect(LIGHT_PALETTE.signal).toEqual(DARK_PALETTE.signal);
    const rebuilt = paletteFromTokens(
      { "--primary": "oklch(0.51366 0.2515 282.105)" },
      DARK_PALETTE,
    );
    expect(rebuilt.primary).toEqual(LIGHT_PALETTE.primary);
    expect(rebuilt.glass).toEqual(DARK_PALETTE.glass);
  });

  it("computeHeroUniforms clamps progress/pointer and flattens colors", () => {
    const u = computeHeroUniforms({
      timeMs: 2000,
      progress: 1.5,
      pointer: [2, -3],
      palette: LIGHT_PALETTE,
      resolution: [800, 600],
    });
    expect(u.u_time).toBe(2);
    expect(u.u_progress).toBe(1);
    expect(u.u_pointer).toEqual([1, -1]);
    expect(u.u_colors).toHaveLength(9);
    expect(u.u_dir).toBe(1);
    expect(u.u_static).toBe(false);
    const mid = computeHeroUniforms({
      timeMs: 0,
      progress: 0.5,
      pointer: [0, 0],
      palette: DARK_PALETTE,
      resolution: [0, 0],
      mirrored: true,
      staticFrame: true,
    });
    expect(mid.u_progress).toBe(0.5);
    expect(mid.u_resolution).toEqual([1, 1]);
    expect(mid.u_dir).toBe(-1);
    expect(mid.u_static).toBe(true);
  });
});

function makeFakeGl() {
  const calls = {
    deleteBuffer: 0,
    deleteProgram: 0,
    deleteShader: 0,
    drawArrays: 0,
    viewport: [] as number[][],
    uniform3fv: 0,
  };
  const gl = {
    VERTEX_SHADER: 35633,
    FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713,
    LINK_STATUS: 35714,
    ARRAY_BUFFER: 34962,
    STATIC_DRAW: 35044,
    FLOAT: 5126,
    TRIANGLES: 4,
    BLEND: 3042,
    SRC_ALPHA: 770,
    ONE_MINUS_SRC_ALPHA: 771,
    canvas: { width: 300, height: 150 },
    createShader: vi.fn(() => ({})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    getShaderInfoLog: vi.fn(() => ""),
    deleteShader: vi.fn(() => {
      calls.deleteShader += 1;
    }),
    createProgram: vi.fn(() => ({})),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => true),
    getProgramInfoLog: vi.fn(() => ""),
    deleteProgram: vi.fn(() => {
      calls.deleteProgram += 1;
    }),
    createBuffer: vi.fn(() => ({})),
    deleteBuffer: vi.fn(() => {
      calls.deleteBuffer += 1;
    }),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    enable: vi.fn(),
    blendFunc: vi.fn(),
    getUniformLocation: vi.fn((_program: unknown, name: string) => ({ name })),
    useProgram: vi.fn(),
    uniform1f: vi.fn(),
    uniform1i: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    uniform3fv: vi.fn(() => {
      calls.uniform3fv += 1;
    }),
    viewport: vi.fn((x: number, y: number, w: number, h: number) => {
      calls.viewport.push([x, y, w, h]);
    }),
    drawArrays: vi.fn(() => {
      calls.drawArrays += 1;
    }),
    getExtension: vi.fn(() => null),
  };
  return { gl: gl as unknown as WebGL2RenderingContext, calls, raw: gl };
}

describe("createHeroRenderer with fake GL", () => {
  it("creates, resizes with DPR capped at 2, draws, pauses, destroys idempotently", () => {
    const { gl, calls, raw } = makeFakeGl();
    const renderer = createHeroRenderer(gl);
    expect(renderer).not.toBeNull();
    if (!renderer) return;

    const applied = renderer.resize(400, 300, 3);
    expect(applied.dpr).toBe(2);
    expect(applied.width).toBe(800);
    expect(applied.height).toBe(600);
    expect(calls.viewport).toContainEqual([0, 0, 800, 600]);

    renderer.setProgress(0.5);
    expect(renderer.getProgress()).toBe(0.5);
    renderer.setPointerTarget(1, 1);
    expect(renderer.renderFrame(16)).toBe(true);
    expect(calls.drawArrays).toBe(1);
    expect(renderer.renderStaticFrame()).toBe(true);
    expect(calls.drawArrays).toBe(2);

    const uStatic1i = raw.uniform1i.mock.calls.filter(
      (c) => (c[0] as { name?: string } | null)?.name === "u_static",
    );
    expect(uStatic1i.map((c) => c[1])).toEqual([0, 1]);
    const uStatic1f = raw.uniform1f.mock.calls.filter(
      (c) => (c[0] as { name?: string } | null)?.name === "u_static",
    );
    expect(uStatic1f).toHaveLength(0);

    renderer.setPaused(true);
    expect(renderer.renderFrame(32)).toBe(false);
    expect(calls.drawArrays).toBe(2);
    renderer.setPaused(false);

    renderer.destroy();
    expect(renderer.isDestroyed()).toBe(true);
    expect(calls.deleteBuffer).toBe(1);
    expect(calls.deleteProgram).toBe(1);
    renderer.destroy();
    expect(calls.deleteBuffer).toBe(1);
    expect(calls.deleteProgram).toBe(1);
    expect(renderer.renderFrame(48)).toBe(false);
  });

  it("returns null when shader compilation fails", () => {
    const { gl, raw } = makeFakeGl();
    raw.getShaderParameter.mockReturnValue(false);
    expect(createHeroRenderer(gl)).toBeNull();
  });

  it("returns null when program linking fails", () => {
    const { gl, raw } = makeFakeGl();
    raw.getShaderParameter.mockReturnValue(true);
    raw.getProgramParameter.mockReturnValue(false);
    expect(createHeroRenderer(gl)).toBeNull();
  });
});

describe("hero-gl shader source contracts", () => {
  const src = readFileSync(path.join(process.cwd(), "src/lib/hero-gl.ts"), "utf8");

  it("uploads the bool uniform with uniform1i, never uniform1f", () => {
    expect(src).toContain("uniform1i(");
    expect(src).not.toContain('uniform1f(locations["u_static"]');
    expect(src).toContain("uniform bool u_static;");
  });

  it("never uses reversed smoothstep edges (undefined in GLSL)", () => {
    expect(src).not.toMatch(/smoothstep\(\s*1\.25\s*,\s*0\.55/);
    expect(src).not.toMatch(/smoothstep\(\s*0\.004\s*,\s*-0\.004/);
    expect(src).not.toMatch(/smoothstep\(\s*0\.003\s*,\s*-0\.003/);
    expect(src).toContain("1.0 - smoothstep(0.55, 1.25, aspect)");
    expect(src).toContain("1.0 - smoothstep(-0.004, 0.004, dA)");
    expect(src).toContain("1.0 - smoothstep(-0.003, 0.003, d)");
  });

  it("has no dead supportsWebGL2 probe (leaked an undisposed context)", () => {
    expect(src).not.toContain("supportsWebGL2");
  });

  it("mirrors pointer parallax with the same u_dir as the scene (RTL)", () => {
    expect(src).toContain("u_pointer.x * u_dir");
  });
});
