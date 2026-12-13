import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { motionValue } from "framer-motion";

const state = vi.hoisted(() => ({
  reduced: false,
  locale: "en" as "en" | "ar",
  osReduced: false,
}));

vi.mock("@/components/rozenx/provider", () => ({
  usePreferences: () => ({
    locale: state.locale,
    reduced: state.reduced,
    theme: "system",
    setTheme: () => {},
    setLocale: () => {},
    setReduced: () => {},
  }),
}));

vi.mock("framer-motion", async (importOriginal) => {
  const original = await importOriginal<typeof import("framer-motion")>();
  return { ...original, useReducedMotion: () => state.osReduced };
});

vi.mock("@tanstack/react-router", async () => {
  const React = await import("react");
  const Link = ({
    children,
    className,
    style,
  }: {
    children?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
  }) => React.createElement("a", { className, style, href: "#" }, children);
  return { Link };
});

import { HeroBackground } from "@/components/rozenx/hero-background";
import HeroBackgroundCanvas from "@/components/rozenx/hero-background-canvas";
import { OfferingCard } from "@/components/rozenx/public-home";
import { services } from "@/lib/site-content";
import { DARK_PALETTE, LIGHT_PALETTE } from "@/lib/hero-gl";

function makeFakeGl() {
  const calls = { deleteBuffer: 0, deleteProgram: 0, drawArrays: 0 };
  const raw = {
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
    canvas: null as unknown,
    createShader: vi.fn(() => ({})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    getShaderInfoLog: vi.fn(() => ""),
    deleteShader: vi.fn(),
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
    uniform3fv: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(() => {
      calls.drawArrays += 1;
    }),
    getExtension: vi.fn(() => null),
  };
  return { gl: raw as unknown as WebGL2RenderingContext, raw, calls };
}

type ObserverCallback = (entries: unknown[], observer: unknown) => void;

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  callback: ObserverCallback;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(callback: ObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.instances.push(this);
  }
  trigger(width: number, height: number) {
    this.callback([{ contentRect: { width, height } }], this);
  }
}

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  callback: ObserverCallback;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(callback: ObserverCallback) {
    this.callback = callback;
    FakeIntersectionObserver.instances.push(this);
  }
  trigger(isIntersecting: boolean) {
    this.callback([{ isIntersecting }], this);
  }
}

let rafQueue = new Map<number, (time: number) => void>();
let rafSeq = 0;
let fake = makeFakeGl();
let savedMatchMedia: typeof window.matchMedia | null = null;
let hiddenValue = false;

function pump(time: number) {
  const callbacks = [...rafQueue.values()];
  rafQueue.clear();
  act(() => {
    callbacks.forEach((cb) => cb(time));
  });
}

function uniformValue(name: string): unknown {
  let found: unknown = undefined;
  for (const call of fake.raw.uniform1f.mock.calls) {
    const loc = call[0] as { name?: string } | null;
    if (loc && loc.name === name) found = call[1];
  }
  return found;
}

function lastUniform3fv(): unknown {
  const calls = fake.raw.uniform3fv.mock.calls;
  if (calls.length === 0) return undefined;
  return calls[calls.length - 1]?.[1];
}

beforeEach(() => {
  state.reduced = false;
  state.locale = "en";
  state.osReduced = false;
  hiddenValue = false;
  document.documentElement.classList.remove("dark");
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hiddenValue,
  });
  rafQueue = new Map();
  rafSeq = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => {
    const id = ++rafSeq;
    rafQueue.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    rafQueue.delete(id);
  });
  FakeResizeObserver.instances = [];
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  fake = makeFakeGl();
  savedMatchMedia = window.matchMedia;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (savedMatchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: savedMatchMedia,
    });
  }
  document.documentElement.classList.remove("dark");
});

function stubWebGl2() {
  return vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
    type: string,
  ) {
    if (type !== "webgl2") return null;
    fake.raw.canvas = this;
    return fake.gl;
  } as never);
}

type MediaQueryState = { matches: boolean; listeners: Array<() => void> };
const mediaQueries = new Map<string, MediaQueryState>();

function stubMatchMedia(initial: Record<string, boolean>) {
  mediaQueries.clear();
  for (const [query, matches] of Object.entries(initial)) {
    mediaQueries.set(query, { matches, listeners: [] });
  }
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => {
      let entry = mediaQueries.get(query);
      if (!entry) {
        entry = { matches: false, listeners: [] };
        mediaQueries.set(query, entry);
      }
      return {
        get matches() {
          return entry.matches;
        },
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: (_type: string, cb: () => void) => {
          entry.listeners.push(cb);
        },
        removeEventListener: (_type: string, cb: () => void) => {
          entry.listeners = entry.listeners.filter((l) => l !== cb);
        },
        dispatchEvent: () => false,
      };
    },
  });
}

function setMediaMatches(query: string, matches: boolean) {
  const entry = mediaQueries.get(query);
  if (!entry) throw new Error(`unstubbed media query: ${query}`);
  entry.matches = matches;
  act(() => {
    entry.listeners.forEach((cb) => cb());
  });
}

function stubCardRect() {
  return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    right: 400,
    bottom: 300,
    width: 400,
    height: 300,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect);
}

function stubFinePointer() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: query.includes("pointer: fine"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe("HeroBackground wrapper", () => {
  it("renders nothing and never creates a context when in-app reduced motion is on", () => {
    state.reduced = true;
    const spy = stubWebGl2();
    const { container } = render(<HeroBackground />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("renders nothing when OS reduced motion is preferred", () => {
    state.osReduced = true;
    const spy = stubWebGl2();
    const { container } = render(<HeroBackground />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("mounts the lazy canvas when motion is allowed", async () => {
    stubWebGl2();
    const { container } = render(<HeroBackground />);
    await vi.waitFor(() => {
      expect(container.querySelector("canvas.hero-gl-canvas")).not.toBeNull();
    });
  });

  it("does not mount the canvas at <=767px (mobile veil would bury it)", async () => {
    const spy = stubWebGl2();
    stubMatchMedia({ "(max-width: 767px)": true, "(pointer: fine)": true });
    const { container } = render(<HeroBackground />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelector("canvas")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("unmounts the canvas when the viewport crosses into mobile, destroying the renderer", async () => {
    stubWebGl2();
    stubMatchMedia({ "(max-width: 767px)": false, "(pointer: fine)": true });
    const { container } = render(<HeroBackground />);
    await vi.waitFor(() => {
      expect(container.querySelector("canvas")).not.toBeNull();
    });
    pump(16);
    setMediaMatches("(max-width: 767px)", true);
    await vi.waitFor(() => {
      expect(container.querySelector("canvas")).toBeNull();
    });
    expect(fake.calls.deleteBuffer).toBe(1);
    expect(fake.calls.deleteProgram).toBe(1);
  });

  it("unmounts canvas, cancels RAF and destroys renderer when in-app reduced flips on after mount", async () => {
    stubWebGl2();
    const { container, rerender } = render(<HeroBackground />);
    await vi.waitFor(() => {
      expect(container.querySelector("canvas")).not.toBeNull();
    });
    pump(16);
    const drawn = fake.calls.drawArrays;
    expect(drawn).toBeGreaterThan(0);
    expect(rafQueue.size).toBeGreaterThan(0);
    act(() => {
      state.reduced = true;
      rerender(<HeroBackground />);
    });
    expect(container.querySelector("canvas")).toBeNull();
    expect(fake.calls.deleteBuffer).toBe(1);
    expect(fake.calls.deleteProgram).toBe(1);
    expect(rafQueue.size).toBe(0);
    pump(32);
    expect(fake.calls.drawArrays).toBe(drawn);
  });

  it("unmounts canvas, cancels RAF and destroys renderer when OS reduced flips on after mount", async () => {
    stubWebGl2();
    const { container, rerender } = render(<HeroBackground />);
    await vi.waitFor(() => {
      expect(container.querySelector("canvas")).not.toBeNull();
    });
    pump(16);
    const drawn = fake.calls.drawArrays;
    expect(drawn).toBeGreaterThan(0);
    act(() => {
      state.osReduced = true;
      rerender(<HeroBackground />);
    });
    expect(container.querySelector("canvas")).toBeNull();
    expect(fake.calls.deleteBuffer).toBe(1);
    expect(fake.calls.deleteProgram).toBe(1);
    expect(rafQueue.size).toBe(0);
    pump(32);
    expect(fake.calls.drawArrays).toBe(drawn);
  });

  it("mirrors the sculpture for Arabic locale (u_dir = -1)", async () => {
    state.locale = "ar";
    stubWebGl2();
    const { container } = render(<HeroBackground />);
    await vi.waitFor(() => {
      expect(container.querySelector("canvas")).not.toBeNull();
    });
    pump(16);
    expect(uniformValue("u_dir")).toBe(-1);
  });

  it("uses the light palette by default and switches to dark on .dark", async () => {
    stubWebGl2();
    const { container } = render(<HeroBackground />);
    await vi.waitFor(() => {
      expect(container.querySelector("canvas")).not.toBeNull();
    });
    pump(16);
    expect(lastUniform3fv()).toEqual([
      ...LIGHT_PALETTE.primary,
      ...LIGHT_PALETTE.glass,
      ...LIGHT_PALETTE.signal,
    ]);
    await act(async () => {
      document.documentElement.classList.add("dark");
    });
    pump(32);
    expect(lastUniform3fv()).toEqual([
      ...DARK_PALETTE.primary,
      ...DARK_PALETTE.glass,
      ...DARK_PALETTE.signal,
    ]);
  });
});

describe("HeroBackgroundCanvas", () => {
  it("renders an aria-hidden, non-focusable canvas and marks it ready after first frame", () => {
    stubWebGl2();
    const { container } = render(<HeroBackgroundCanvas />);
    const canvas = container.querySelector("canvas.hero-gl-canvas");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(canvas?.hasAttribute("tabindex")).toBe(false);
    pump(16);
    expect(container.querySelector("canvas.is-ready")).not.toBeNull();
    expect(fake.calls.drawArrays).toBeGreaterThan(0);
  });

  it("falls back to nothing when WebGL2 is unavailable", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => null) as never);
    const { container } = render(<HeroBackgroundCanvas />);
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("falls back to nothing when getContext throws", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => {
      throw new Error("context denied");
    }) as never);
    const { container } = render(<HeroBackgroundCanvas />);
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("renders nothing and creates no context under reduced motion", () => {
    state.osReduced = true;
    const spy = stubWebGl2();
    const { container } = render(<HeroBackgroundCanvas />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("caps the backing store at DPR 2 even when devicePixelRatio is 3", () => {
    stubWebGl2();
    Object.defineProperty(window, "devicePixelRatio", {
      configurable: true,
      get: () => 3,
    });
    const { container } = render(<HeroBackgroundCanvas />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas).not.toBeNull();
    FakeResizeObserver.instances[0]?.trigger(800, 600);
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(1200);
    Object.defineProperty(window, "devicePixelRatio", {
      configurable: true,
      get: () => 1,
    });
  });

  it("pauses off-screen via IntersectionObserver and resumes on re-entry", () => {
    stubWebGl2();
    render(<HeroBackgroundCanvas />);
    pump(16);
    const drawn = fake.calls.drawArrays;
    expect(drawn).toBeGreaterThan(0);
    act(() => {
      FakeIntersectionObserver.instances[0]?.trigger(false);
    });
    pump(32);
    expect(fake.calls.drawArrays).toBe(drawn);
    act(() => {
      FakeIntersectionObserver.instances[0]?.trigger(true);
    });
    pump(48);
    expect(fake.calls.drawArrays).toBeGreaterThan(drawn);
  });

  it("pauses while the document is hidden and resumes when visible", () => {
    stubWebGl2();
    render(<HeroBackgroundCanvas />);
    pump(16);
    const drawn = fake.calls.drawArrays;
    hiddenValue = true;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    pump(32);
    expect(fake.calls.drawArrays).toBe(drawn);
    hiddenValue = false;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    pump(48);
    expect(fake.calls.drawArrays).toBeGreaterThan(drawn);
  });

  it("goes permanently static on webglcontextlost without re-creating a context", () => {
    const spy = stubWebGl2();
    const { container } = render(<HeroBackgroundCanvas />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    expect(canvas).not.toBeNull();
    const calls = () => spy.mock.calls.filter((c) => c[0] === "webgl2").length;
    expect(calls()).toBe(1);
    act(() => {
      canvas.dispatchEvent(new Event("webglcontextlost"));
    });
    expect(container.querySelector("canvas")).toBeNull();
    expect(fake.calls.deleteBuffer).toBe(1);
    expect(fake.calls.deleteProgram).toBe(1);
    pump(64);
    expect(calls()).toBe(1);
  });

  it("applies pointer parallax for fine pointers", () => {
    stubWebGl2();
    stubFinePointer();
    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      right: 800,
      bottom: 600,
      width: 800,
      height: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
    render(<HeroBackgroundCanvas />);
    const move = new Event("pointermove");
    Object.assign(move, { clientX: 800, clientY: 0 });
    act(() => {
      window.dispatchEvent(move);
    });
    pump(16);
    let pointerCall: unknown[] | undefined;
    for (const call of fake.raw.uniform2f.mock.calls) {
      const loc = call[0] as { name?: string } | null;
      if (loc && loc.name === "u_pointer") pointerCall = call;
    }
    expect(pointerCall).toBeDefined();
    expect(Number(pointerCall?.[1])).toBeGreaterThan(0);
  });

  it("forwards MotionValue progress to the u_progress uniform", () => {
    stubWebGl2();
    const progress = motionValue(0.25);
    render(<HeroBackgroundCanvas progress={progress} />);
    pump(16);
    expect(uniformValue("u_progress")).toBe(0.25);
    act(() => {
      progress.set(0.75);
    });
    pump(32);
    expect(uniformValue("u_progress")).toBe(0.75);
  });

  it("cleans up observers, rAF and GL objects on unmount", () => {
    stubWebGl2();
    const { unmount } = render(<HeroBackgroundCanvas />);
    pump(16);
    expect(fake.calls.drawArrays).toBeGreaterThan(0);
    unmount();
    expect(FakeResizeObserver.instances[0]?.disconnect).toHaveBeenCalled();
    expect(FakeIntersectionObserver.instances[0]?.disconnect).toHaveBeenCalled();
    expect(fake.calls.deleteProgram).toBe(1);
    expect(fake.calls.deleteBuffer).toBe(1);
    pump(80);
    expect(rafQueue.size).toBe(0);
  });

  it("keeps the canvas decorative alongside a clickable CTA", () => {
    stubWebGl2();
    const { container } = render(
      <div>
        <HeroBackgroundCanvas />
        <button type="button">CTA</button>
      </div>,
    );
    expect(container.querySelector("canvas")?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(container.querySelector("button") as HTMLElement);
  });
});

describe("OfferingCard tilt gating", () => {
  const row = services[0] as (typeof services)[number];

  it("tilts, spots, and lifts children for fine pointers", () => {
    stubMatchMedia({ "(pointer: coarse)": false });
    stubCardRect();
    const { container } = render(<OfferingCard row={row} kind="service" index={0} />);
    const article = container.querySelector("article.offering-card") as HTMLElement;
    expect(article).not.toBeNull();
    const move = new Event("pointermove", { bubbles: true });
    Object.assign(move, { clientX: 300, clientY: 75 });
    act(() => {
      article.dispatchEvent(move);
    });
    expect(article.className).toContain("is-tilting");
    expect(article.style.getPropertyValue("--spotlight-x")).toBe("75%");
    expect(article.style.getPropertyValue("--spotlight-y")).toBe("25%");
    const icon = article.querySelector(".offering-icon") as HTMLElement;
    expect(icon.style.transform).toContain("translateZ(28px)");
    const title = article.querySelector("h3") as HTMLElement;
    expect(title.style.transform).toContain("translateZ(18px)");
  });

  it("never tilts for coarse pointers (no state, vars, class, or child lift)", () => {
    stubMatchMedia({ "(pointer: coarse)": true });
    stubCardRect();
    const { container } = render(<OfferingCard row={row} kind="service" index={0} />);
    const article = container.querySelector("article.offering-card") as HTMLElement;
    const move = new Event("pointermove", { bubbles: true });
    Object.assign(move, { clientX: 300, clientY: 75 });
    act(() => {
      article.dispatchEvent(move);
    });
    expect(article.className).not.toContain("is-tilting");
    expect(article.style.getPropertyValue("--spotlight-x")).toBe("");
    expect(article.style.getPropertyValue("--spotlight-y")).toBe("");
    const icon = article.querySelector(".offering-icon") as HTMLElement;
    expect(icon.style.transform).toBe("");
    const title = article.querySelector("h3") as HTMLElement;
    expect(title.style.transform).toBe("");
  });

  it("never tilts when reduced motion is on", () => {
    state.reduced = true;
    stubMatchMedia({ "(pointer: coarse)": false });
    stubCardRect();
    const { container } = render(<OfferingCard row={row} kind="service" index={0} />);
    const article = container.querySelector("article.offering-card") as HTMLElement;
    const move = new Event("pointermove", { bubbles: true });
    Object.assign(move, { clientX: 300, clientY: 75 });
    act(() => {
      article.dispatchEvent(move);
    });
    expect(article.className).not.toContain("is-tilting");
    expect(article.style.getPropertyValue("--spotlight-x")).toBe("");
  });

  it("resets tilt on pointercancel", () => {
    stubMatchMedia({ "(pointer: coarse)": false });
    stubCardRect();
    const { container } = render(<OfferingCard row={row} kind="service" index={0} />);
    const article = container.querySelector("article.offering-card") as HTMLElement;
    const move = new Event("pointermove", { bubbles: true });
    Object.assign(move, { clientX: 300, clientY: 75 });
    act(() => {
      article.dispatchEvent(move);
    });
    expect(article.className).toContain("is-tilting");
    act(() => {
      article.dispatchEvent(new Event("pointercancel", { bubbles: true }));
    });
    expect(article.className).not.toContain("is-tilting");
  });
});

describe("M12.5 static contracts", () => {
  const read = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");

  it("preserves all 8 section ids", () => {
    const home = read("src/components/rozenx/public-home.tsx");
    for (const id of ["hero", "services", "solutions", "process", "portfolio", "faq", "contact"]) {
      expect(home).toContain(`id="${id}"`);
    }
    expect(read("src/components/rozenx/shell.tsx")).toContain('id="footer"');
  });

  it("keeps photo first, canvas layer before veil, content last; photo high priority", () => {
    const home = read("src/components/rozenx/public-home.tsx");
    const photo = home.indexOf("hero-photo");
    const canvasMount = home.indexOf("<HeroBackground");
    const veil = home.indexOf("hero-photo-overlay");
    const inner = home.indexOf("public-hero-inner");
    expect(photo).toBeGreaterThan(-1);
    expect(canvasMount).toBeGreaterThan(photo);
    expect(veil).toBeGreaterThan(canvasMount);
    expect(inner).toBeGreaterThan(veil);
    expect(home).toContain('fetchPriority="high"');
  });

  it("animates opacity only on the decorative layer, never on hero text", () => {
    const home = read("src/components/rozenx/public-home.tsx");
    expect(home).toContain("heroDecorOpacity");
    expect(home).toContain("hero-decor-layer");
    expect(home).not.toMatch(/public-hero-inner[\s\S]{0,120}opacity/);
  });

  it("keeps solution-builder lazy in loading behaviour", () => {
    const home = read("src/components/rozenx/public-home.tsx");
    expect(home).toContain('lazy(() => import("./solution-builder"))');
    expect(home).toContain("SolutionBuilderBoundary");
  });

  it("keeps LazyMotion strict as the sole motion root", () => {
    const provider = read("src/components/rozenx/provider.tsx");
    expect(provider).toContain("LazyMotion");
    expect(provider).toContain("domAnimation");
    expect(provider).toContain("strict");
  });

  it("uses m.* only (no motion component import) in hero files and public-home", () => {
    for (const rel of [
      "src/components/rozenx/public-home.tsx",
      "src/components/rozenx/hero-background.tsx",
      "src/components/rozenx/hero-background-canvas.tsx",
    ]) {
      const src = read(rel);
      expect(src).not.toMatch(/<motion\./);
      expect(src).not.toMatch(/import\s*\{[^}]*\bmotion\b[^}]*\}\s*from\s*"framer-motion"/);
    }
  });

  it("loads the canvas only via lazy import and never imports three", () => {
    const wrapper = read("src/components/rozenx/hero-background.tsx");
    expect(wrapper).toContain('lazy(() => import("./hero-background-canvas"))');
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["three"]).toBeUndefined();
    for (const rel of [
      "src/lib/hero-gl.ts",
      "src/components/rozenx/hero-background.tsx",
      "src/components/rozenx/hero-background-canvas.tsx",
    ]) {
      expect(read(rel)).not.toMatch(/from\s*"three/);
      expect(read(rel)).not.toContain("eval(");
    }
  });

  it("styles the canvas pointer-events-none and RTL layer", () => {
    const css = read("src/styles.css");
    expect(css).toContain(".hero-gl-canvas");
    expect(css).toContain(".hero-decor-layer");
    expect(css).toMatch(/\.hero-gl-canvas\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/\.hero-decor-layer\s*\{[^}]*pointer-events:\s*none/);
    // Shader u_dir is the sole RTL mirror owner for the canvas layer; CSS
    // must not mirror .hero-decor-layer (photo/veil keep their own rules).
    expect(css).not.toMatch(/html\[dir="rtl"\]\s*\.hero-decor-layer/);
    expect(css).toContain('html[dir="rtl"] .hero-photo');
    expect(css).toContain('html[dir="rtl"] .hero-photo-overlay');
  });

  it("stacks photo < decor/canvas < veil < content explicitly", () => {
    const css = read("src/styles.css");
    const zOf = (selector: string) => {
      const match = css.match(
        new RegExp(`${selector.replace(".", "\\.")}\\s*\\{[^}]*z-index:\\s*(-?\\d+)`),
      );
      return match ? Number(match[1]) : null;
    };
    const photo = zOf(".hero-photo");
    const decor = zOf(".hero-decor-layer");
    const veil = zOf(".hero-photo-overlay");
    const content = zOf(".public-hero-inner");
    expect(photo).not.toBeNull();
    expect(decor).not.toBeNull();
    expect(veil).not.toBeNull();
    expect(content).not.toBeNull();
    expect((photo as number) < (decor as number)).toBe(true);
    expect((decor as number) < (veil as number)).toBe(true);
    expect((veil as number) < (content as number)).toBe(true);
  });

  it("gates the offering-card hover spotlight to fine hover pointers and suppresses it under reduced motion (F1)", () => {
    const css = read("src/styles.css");
    // JS-gated tilt spotlight remains ungated in CSS (JS never adds the class
    // for coarse pointers or reduced motion).
    expect(css).toMatch(/\.offering-card\.is-tilting::before\s*\{\s*opacity:\s*1/);
    // Hover spotlight only under (hover: hover) and (pointer: fine).
    expect(css).toMatch(
      /@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)\s*\{[^}]*\.offering-card:hover::before\s*\{\s*opacity:\s*1/,
    );
    // No ungated top-level hover spotlight rule.
    expect(css).not.toMatch(/^\.offering-card:hover::before\s*\{[^}]*opacity:\s*1/m);
    // Reduced-motion suppression (in-app attribute and OS preference).
    expect(css).toMatch(
      /html\[data-reduced-motion="true"\]\s*\.offering-card:hover::before\s*\{\s*opacity:\s*0/,
    );
    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\.offering-card:hover::before\s*\{\s*opacity:\s*0/,
    );
  });

  it("gates the tilt handler and child transforms when motion is disabled", () => {
    const src = read("src/components/rozenx/public-home.tsx");
    expect(src).toContain("if (disableMotion) return;");
    expect(src).toContain("onPointerCancel={resetTilt}");
    expect(src).toContain('disableMotion ? undefined : { transform: "translateZ(28px)" }');
    expect(src).toContain('disableMotion ? undefined : { transform: "translateZ(18px)" }');
    expect(src).toContain('disableMotion ? undefined : { transform: "translateZ(12px)" }');
  });
});

describe("lazy chunk failure", () => {
  it("falls back to nothing with no error text when the chunk fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.resetModules();
    vi.doMock("@/components/rozenx/hero-background-canvas", () => {
      throw new Error("chunk load failed");
    });
    const fresh = await import("@/components/rozenx/hero-background");
    const { container } = render(<fresh.HeroBackground />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.textContent).not.toContain("Failed");
    expect(container.textContent).not.toContain("chunk load failed");
    errorSpy.mockRestore();
    vi.doUnmock("@/components/rozenx/hero-background-canvas");
    vi.resetModules();
  });
});
