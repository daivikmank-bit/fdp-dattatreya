import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { Scene } from "@/components/scene/Scene";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const email = await requireAdmin();
  return (
    <div className="relative flex min-h-dvh flex-col">
      <Scene variant="abyss" />
      <header className="sticky top-0 z-40 border-b-2 border-line bg-navy-950/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
          <Link href="/admin" className="text-2xl uppercase tracking-[0.14em]"><span className="chroma">AI Quest</span> <span className="text-cyan">2026</span></Link>
          <span className="bg-coral px-2 text-sm uppercase tracking-[0.24em] text-navy-950">Control room</span>
          <nav className="flex items-center gap-1 text-base uppercase tracking-[0.2em]" aria-label="Admin">
            <Link href="/admin" className="border-2 border-transparent px-2 py-0.5 text-mute hover:border-line-hi hover:text-ink">Events</Link>
            <Link href="/" className="border-2 border-transparent px-2 py-0.5 text-mute hover:border-line-hi hover:text-ink">Site</Link>
          </nav>
          <span className="ml-auto hidden items-center gap-2 text-base text-mute sm:flex"><span className="size-2 bg-success shadow-[0_0_8px_#6cf0a4]" aria-hidden />{email}</span>
          <form action="/auth/signout" method="post"><button className="icon-btn w-auto px-3 text-sm uppercase tracking-[0.2em]">Sign out</button></form>
        </div>
      </header>
      <div className="relative z-10 flex-1 p-4 sm:p-6">{children}</div>
    </div>
  );
}
