import Link from "next/link";
import { GoogleButton } from "@/components/game/GoogleButton";
import { Card, SurfacePage } from "@/components/game/Shell";
import { Bot } from "@/components/game/ui";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/admin";
  return (
    <SurfacePage>
      <Card eyebrow="AI Quest · Facilitator" title="Sign in" hi>
        <div className="mb-6 flex items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center border-2 border-line-hi bg-navy-950/60"><Bot scale={4} className="animate-bob" /></div>
          <p className="text-lg leading-snug text-mute">The control room runs the timer, the projector and the scores. Sign in with the Google account on the facilitator list.</p>
        </div>
        {sp.error && (
          <p role="alert" className="mb-4 border-2 border-danger/60 bg-danger/10 px-3 py-2 text-danger">Sign-in failed. Please try again.</p>
        )}
        <GoogleButton next={next} />
        <div className="mt-6 flex items-center justify-between text-sm uppercase tracking-[0.2em] text-mute">
          <Link href="/" className="hover:text-cyan">← Back to the surface</Link>
          <span>Secure · Google</span>
        </div>
      </Card>
    </SurfacePage>
  );
}
