import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { Logo } from "@/components/game/ui";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const email = await requireAdmin();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-4 border-b border-white/10 bg-navy-950/70 px-5 py-3 backdrop-blur">
        <Link href="/admin"><Logo small /></Link>
        <span className="text-sm text-white/50">Control room</span>
        <span className="ml-auto text-sm text-white/60">{email}</span>
        <form action="/auth/signout" method="post"><button className="text-sm text-white/50 underline">Sign out</button></form>
      </header>
      <div className="flex-1 p-5">{children}</div>
    </div>
  );
}
