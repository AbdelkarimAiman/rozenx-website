import { useEffect, useRef, useState, type ReactNode } from "react";
import { m, useInView, useReducedMotion } from "framer-motion";
import { usePreferences } from "./provider";
import { cn } from "@/lib/utils";

/**
 * 3D perspective entrance wrapper.
 * Triggers once as soon as the element enters the viewport so visible sections
 * always sit crisp at opacity: 1 without scroll-linked dimming.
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
  const inView = useInView(ref, { once: true, amount: 0.05 });

  return (
    <div ref={ref} style={{ perspective: 1000 }}>
      <m.div
        className={cn(className)}
        initial={false}
        animate={
          disableMotion || inView
            ? { opacity: 1, y: 0, rotateX: 0 }
            : { opacity: 0.92, y: 18, rotateX: 6 }
        }
        transition={{
          duration: disableMotion ? 0 : 0.45,
          ease: [0.22, 1, 0.36, 1],
          delay: disableMotion ? 0 : Math.min(index * 0.05 + delay, 0.25),
        }}
        style={{ transformOrigin: "top center" }}
      >
        {children}
      </m.div>
    </div>
  );
}
