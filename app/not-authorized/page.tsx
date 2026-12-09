import Link from "next/link";
import { Card, Wordmark } from "@/components/game/Shell";
import { Scene } from "@/components/scene/Scene";

export default function NotAuthorized() {
  return (
    <>
      <Scene variant="abyss" />
      <div className="relative z-10 p-4"><Wordmark /></div>
      <main className="relative z-10 grid flex-1 place-items-center p-4">
        <Card eyebrow="Access denied" title="Not authorised">
          <div className="mb-5 border-l-4 border-coral pl-4">
            <p className="text-lg text-mute">This Google account can&apos;t open the facilitator control room. Only accounts on the facilitator list can.</p>
          </div>
          <form action="/auth/signout" method="post"><button className="btn btn-primary w-full">Sign out · try another account</button></form>
          <Link href="/" className="mt-5 block text-center text-sm uppercase tracking-[0.2em] text-mute hover:text-cyan">← Back to the surface</Link>
        </Card>
      </main>
    </>
  );
}
