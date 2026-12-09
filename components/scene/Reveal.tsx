"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Fades and rises into place when scrolled into view (once). Reduced motion: appears instantly (handled by motion). */
export function Reveal({ children, delay = 0, className = "", from = "below" }: { children: ReactNode; delay?: number; className?: string; from?: "below" | "left" | "right" | "above" }) {
  const off = from === "left" ? { x: -40 } : from === "right" ? { x: 40 } : from === "above" ? { y: -24 } : { y: 28 };
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, ...off }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
