import Link from "next/link";
import { Brain, Handshake, ShieldCheck } from "lucide-react";
import { JoinCodeForm } from "@/components/game/JoinCodeForm";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-8 p-6 text-center">
      <div>
        <div className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-cyan">Human + AI Collaboration Challenge</div>
        <h1 className="font-display text-5xl font-black sm:text-7xl"><span className="text-gradient">AI Quest</span> 2026</h1>
        <p className="mt-4 font-display text-lg text-white/80 sm:text-xl">Think Like a Human. Work with AI. Excel Together.</p>
      </div>
      <div className="glass w-full max-w-sm p-5">
        <JoinCodeForm />
      </div>
      <div className="flex gap-6 text-white/50">
        <Brain aria-hidden /><Handshake aria-hidden /><ShieldCheck aria-hidden />
      </div>
      <div className="flex items-center gap-5 text-sm">
        <Link href="/demo" className="btn btn-ghost">Try demo</Link>
        <Link href="/login?next=/admin" className="text-white/50 underline hover:text-white">Facilitator login</Link>
      </div>
    </main>
  );
}
