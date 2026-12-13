import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { useReducedMotion, type MotionValue } from "framer-motion";
import { usePreferences } from "./provider";

const HeroBackgroundCanvas = lazy(() => import("./hero-background-canvas"));

/**
 * Mirrors SolutionBuilderBoundary: any lazy-chunk failure (404 after deploy,
 * offline, blocked) silently falls back to the static photo hero that is
 * already rendered underneath. No error text, no retry loop.
 */
class HeroBackgroundBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

/**
 * Static import glue for the lazily loaded WebGL hero layer.
 * Reduced motion (in-app toggle or OS preference) renders nothing, so the
 * canvas chunk is never imported for those users. Viewports <=767px also
 * render nothing: the mobile veil is near-opaque, so mounting the WebGL
 * canvas there would spend battery on an invisible layer (static photo
 * poster instead). `mirrored` flips the sculpture anchor/rotation for RTL
 * (dir=rtl) without touching the DOM; the shader is the sole mirror owner.
 */
export function HeroBackground({ progress }: { progress?: MotionValue<number> | undefined }) {
  const { locale, reduced } = usePreferences();
  const osReduced = useReducedMotion();
  const [mobile, setMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 767px)").matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  if (reduced || osReduced || mobile) return null;
  return (
    <HeroBackgroundBoundary>
      <Suspense fallback={null}>
        <HeroBackgroundCanvas progress={progress} mirrored={locale === "ar"} />
      </Suspense>
    </HeroBackgroundBoundary>
  );
}
