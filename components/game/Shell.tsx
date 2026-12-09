import Link from "next/link";
import type { ReactNode } from "react";
import { Scene } from "@/components/scene/Scene";

/** Small wordmark link used in page corners. */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-block bg-navy-900/85 px-3 py-1 text-xl uppercase tracking-[0.16em] outline-offset-4">
      <span className="chroma">AI Quest</span> <span className="text-cyan">2026</span>
    </Link>
  );
}

/** Sign-in / join pages: sky and waterline behind a single panel that sinks into view. */
export function SurfacePage({ children, corner = true }: { children: ReactNode; corner?: boolean }) {
  return (
    <>
      <Scene variant="surface" />
      {corner && <div className="relative z-10 p-4"><Wordmark /></div>}
      <main className="relative z-10 flex flex-1 items-start justify-center px-4 pb-10 pt-[max(8vh,1rem)] sm:items-center sm:pt-4">{children}</main>
    </>
  );
}

/**
 * The panel used for modal-like screens: eyebrow + chromatic title + dashed rule, then content.
 * Mirrors the "menu" card: square, navy, cyan eyebrow, hard shadow.
 */
export function Card({ eyebrow, title, children, className = "", hi = false, wide = false }: { eyebrow?: ReactNode; title?: ReactNode; children: ReactNode; className?: string; hi?: boolean; wide?: boolean }) {
  return (
    <section className={`glass relative w-full animate-sink p-6 sm:p-8 ${wide ? "max-w-xl" : "max-w-md"} ${hi ? "panel-hi" : ""} ${className}`}>
      {(eyebrow || title) && (
        <header className="mb-6">
          {eyebrow && <div className="eyebrow text-[0.72rem]">{eyebrow}</div>}
          {title && <h1 className="chroma mt-1 text-4xl uppercase tracking-[0.1em]">{title}</h1>}
          <div className="dashed-rule mt-4" />
        </header>
      )}
      {children}
    </section>
  );
}
