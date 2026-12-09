"use client";
import { useEffect, useState } from "react";
import { DepthGauge } from "./Scene";

/** Depth gauge that follows page scroll: the top of the page is 0 m, the bottom is 500 m. */
export function ScrollDepth() {
  const [m, setM] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight;
        setM(max > 0 ? (scrollY / max) * 500 : 0);
      });
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);
  return <DepthGauge value={m} />;
}
