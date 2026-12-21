import { useEffect, useRef, useState, type ReactNode } from "react";
import { m, useInView, useReducedMotion } from "framer-motion";
import { usePreferences } from "./provider";
import { cn } from "@/lib/utils";

/**
 * Scroll-triggered "emerge from the screen" reveal wrapper.
 * Uses Framer Motion's `m` (compatible with `<LazyMotion strict>`),
 * IntersectionObserver via `useInView` (`once: true`), and subtle
 * translateY + scale(0.96 -> 1) + rotateX entrance with staggered delays.
 * Keeps `opacity` readable before trigger so SSR/hydration never flashes
 * invisible content or shifts layout, and disables motion cleanly when
 * reduced motion is requested.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  index = 0,
  depth = "section",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  index?: number;
  depth?: "section" | "card";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { reduced } = usePreferences();
  const osReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const disableMotion = mounted && (reduced || Boolean(osReduced));
  const [hashSnap, setHashSnap] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash) {
      setHashSnap(true);
    }
    const onHashChange = () => setHashSnap(true);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const inView = useInView(ref, { once: true, amount: 0.02, margin: "0px 0px -16px 0px" });
  const snapImmediate = disableMotion || hashSnap;

  const hiddenState =
    depth === "card"
      ? { opacity: 0.9, y: 20, scale: 0.97, rotateX: 3 }
      : { opacity: 0.94, y: 24, scale: 0.99, rotateX: 2 };

  return (
    <div ref={ref} style={{ perspective: 1100 }}>
      <m.div
        className={cn(className)}
        initial={false}
        animate={snapImmediate || inView ? { opacity: 1, y: 0, scale: 1, rotateX: 0 } : hiddenState}
        transition={{
          duration: snapImmediate ? 0 : depth === "card" ? 0.45 : 0.52,
          ease: [0.16, 1, 0.3, 1],
          delay: snapImmediate ? 0 : Math.min(index * 0.055 + delay, 0.28),
        }}
        style={{ transformOrigin: "center bottom" }}
      >
        {children}
      </m.div>
    </div>
  );
}
