import { useEffect, useRef, useState } from "react";
import { useReducedMotion, type MotionValue } from "framer-motion";
import {
  createHeroRenderer,
  paletteFromTokens,
  LIGHT_PALETTE,
  DARK_PALETTE,
  type HeroRenderer,
} from "@/lib/hero-gl";

function readPalette(): ReturnType<typeof paletteFromTokens> {
  const dark =
    typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  const fallback = dark ? DARK_PALETTE : LIGHT_PALETTE;
  if (typeof window === "undefined" || typeof getComputedStyle !== "function") {
    return fallback;
  }
  try {
    const styles = getComputedStyle(document.documentElement);
    return paletteFromTokens(
      {
        "--primary": styles.getPropertyValue("--primary").trim(),
        "--accent-foreground": styles.getPropertyValue("--accent-foreground").trim(),
        "--signal": styles.getPropertyValue("--signal").trim(),
        "--hero-veil": styles.getPropertyValue("--hero-veil").trim(),
      },
      fallback,
    );
  } catch {
    return fallback;
  }
}

/**
 * Decorative WebGL2 hero layer (lazy chunk target, default export).
 * Every failure path renders nothing so the static photo + veil hero
 * underneath stays fully visible and usable: no WebGL2, context creation
 * throwing, shader failure, context loss, or reduced motion.
 */
export default function HeroBackgroundCanvas({
  progress,
  mirrored = false,
}: {
  progress?: MotionValue<number> | undefined;
  mirrored?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<HeroRenderer | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const osReduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || osReduced) return;

    let renderer: HeroRenderer | null = null;
    try {
      // WebGL2-only: Safari <15 and other WebGL2-incapable browsers take the static photo poster fallback
      const gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        depth: false,
        stencil: false,
        powerPreference: "low-power",
      }) as WebGL2RenderingContext | null;
      if (!gl) {
        setFailed(true);
        return;
      }
      renderer = createHeroRenderer(gl, { palette: readPalette() });
    } catch {
      setFailed(true);
      return;
    }
    if (!renderer) {
      setFailed(true);
      return;
    }
    rendererRef.current = renderer;
    renderer.setMirrored(mirrored);
    if (progress) renderer.setProgress(progress.get());

    let rafId: number | null = null;
    let destroyed = false;
    let inView = true;
    let contextLost = false;
    let drewFirstFrame = false;

    const isPaused = () => destroyed || contextLost || !inView || document.hidden;

    const applySize = (w: number, h: number) => {
      if (w > 0 && h > 0) {
        renderer?.resize(w, h, window.devicePixelRatio || 1);
      }
    };

    const resizeNow = () => {
      const rect = canvas.getBoundingClientRect();
      applySize(rect.width, rect.height);
    };

    const tick = (timeMs: number) => {
      rafId = null;
      if (isPaused()) return;
      renderer?.renderFrame(timeMs);
      if (!drewFirstFrame) {
        drewFirstFrame = true;
        setReady(true);
      }
      if (!isPaused()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (rafId === null && !isPaused()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const syncPause = () => {
      renderer?.setPaused(isPaused());
      if (isPaused()) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        ensureLoop();
      }
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      renderer?.setPaused(true);
      // Release GL resources on context loss too. destroy() is idempotent,
      // so the unmount cleanup calling it again is a safe no-op. The static
      // fallback below is permanent for this mount: no retry, no re-init.
      renderer?.destroy();
      if (rendererRef.current === renderer) rendererRef.current = null;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      // Stay on the static photo for the page lifetime; never retry.
      setFailed(true);
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          const rect = entry.contentRect;
          applySize(rect.width, rect.height);
        }
      });
      resizeObserver.observe(canvas);
    }
    resizeNow();

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            inView = entry.isIntersecting;
            syncPause();
          }
        },
        { threshold: 0 },
      );
      intersectionObserver.observe(canvas);
    }

    const onVisibility = () => syncPause();
    document.addEventListener("visibilitychange", onVisibility);

    const finePointer =
      typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches;
    const onPointerMove = (event: PointerEvent) => {
      if (!finePointer || contextLost) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      renderer?.setPointerTarget(x, -y);
    };
    if (finePointer) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    // Theme changes re-read CSS vars without remounting the GL context.
    let themeObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined") {
      themeObserver = new MutationObserver(() => {
        renderer?.setPalette(readPalette());
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      });
    }

    syncPause();

    return () => {
      destroyed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      canvas.removeEventListener("webglcontextlost", onContextLost);
      document.removeEventListener("visibilitychange", onVisibility);
      if (finePointer) {
        window.removeEventListener("pointermove", onPointerMove);
      }
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      themeObserver?.disconnect();
      renderer?.destroy();
      if (rendererRef.current === renderer) rendererRef.current = null;
      renderer = null;
    };
    // progress/mirrored are handled by the dedicated effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [osReduced]);

  useEffect(() => {
    rendererRef.current?.setMirrored(mirrored);
  }, [mirrored]);

  useEffect(() => {
    if (!progress) return;
    const renderer = rendererRef.current;
    renderer?.setProgress(progress.get());
    const unsubscribe = progress.on("change", (value: number) => {
      rendererRef.current?.setProgress(value);
    });
    return unsubscribe;
  }, [progress]);

  if (osReduced || failed) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`hero-gl-canvas${ready ? " is-ready" : ""}`}
    />
  );
}
