import { GoogleButton } from "@/components/game/GoogleButton";
import { Logo } from "@/components/game/ui";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/admin";
  return (
    <main className="grid flex-1 place-items-center p-6">
      <div className="glass w-full max-w-sm space-y-5 p-6 text-center">
        <Logo />
        <p className="text-white/70">Sign in to continue</p>
        {sp.error && <p className="text-sm text-danger">Sign-in failed. Please try again.</p>}
        <GoogleButton next={next} />
      </div>
    </main>
  );
}
