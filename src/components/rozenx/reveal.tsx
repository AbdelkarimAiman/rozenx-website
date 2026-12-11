import { useEffect, useRef, useState, type ReactNode } from "react";
import { m, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { usePreferences } from "./provider";
import { cn } from "@/lib/utils";

/**
 * Scroll-linked 3D perspective reveal wrapper.
 * Defers OS reduced-motion branching until after mount so SSR and initial
 * client attributes match identically (zero hydration mismatch).
 */
export function Reveal({
  children,
  className,
  delay = 0,
  index = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  index?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { reduced } = usePreferences();
  const osReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const disableMotion = mounted && (reduced || Boolean(osReduced));

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.96", "start 0.68"],
  });

  const staggerOffset = Math.min((index + (delay ? 1 : 0)) * 0.04, 0.2);
  const start = staggerOffset;
  const end = Math.min(0.85 + staggerOffset, 1);

  const opacity = useTransform(scrollYProgress, [start, end], [0.22, 1]);
  const y = useTransform(scrollYProgress, [start, end], [24, 0]);
  const rotateX = useTransform(scrollYProgress, [start, end], [7, 0]);

  return (
    <div ref={ref} style={{ perspective: 1000 }}>
      <m.div
        className={cn(className)}
        style={
          disableMotion
            ? { opacity: 1, y: 0, rotateX: 0 }
            : { opacity, y, rotateX, transformOrigin: "top center" }
        }
      >
        {children}
      </m.div>
    </div>
  );
}
