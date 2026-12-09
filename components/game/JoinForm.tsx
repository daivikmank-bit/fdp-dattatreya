"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, KeyRound, UserPlus } from "lucide-react";
import { api } from "@/lib/client/hooks";
import { getBrowserClient } from "@/lib/supabase/client";
import type { PlayState } from "@/lib/client/types";
import { GoogleButton } from "./GoogleButton";
import { Logo } from "./ui";

type Mode = "new" | "rejoin";

export function JoinForm({ code }: { code: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("new");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [shownPin, setShownPin] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      // Already joined on this device? Go straight to the game.
      try {
        const s = await api<PlayState>("/api/play/state");
        if (s.event.code === code) return router.replace(`/play/${code}`);
      } catch {}
      if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
        const { data } = await getBrowserClient().auth.getUser();
        if (data.user?.email) {
          setGoogleEmail(data.user.email);
          // A captain who already registered with Google is restored without the PIN.
          try {
            await api("/api/teams/rejoin", { method: "POST", json: { code, google: true } });
            return router.replace(`/play/${code}`);
          } catch {}
        }
      }
      setChecking(false);
    })();
  }, [code, router]);

  const register = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ pin: string | null }>("/api/teams/register", { method: "POST", json: { code, name, useGoogle: !!googleEmail } });
      if (r.pin) setShownPin(r.pin);
      else router.replace(`/play/${code}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rejoin = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/teams/rejoin", { method: "POST", json: { code, name, pin } });
      router.replace(`/play/${code}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (checking) return <main className="grid flex-1 place-items-center text-white/50">Loading…</main>;

  if (shownPin) {
    return (
      <main className="grid flex-1 place-items-center p-6">
        <div className="glass w-full max-w-sm space-y-4 p-6 text-center">
          <div className="text-sm uppercase tracking-widest text-white/60">Team PIN for {name}</div>
          <div className="font-display text-7xl font-black tracking-[0.2em] text-cyan" aria-label={`PIN ${shownPin.split("").join(" ")}`}>{shownPin}</div>
          <p className="flex items-center justify-center gap-2 text-amber"><Camera size={18} /> Screenshot this!</p>
          <p className="text-sm text-white/70">Teammates join on their phones with the team name + this PIN. It is shown only once.</p>
          <button className="btn btn-primary w-full" onClick={() => router.replace(`/play/${code}`)}>Let&apos;s go</button>
        </div>
      </main>
    );
  }

  return (
    <main className="grid flex-1 place-items-center p-6">
      <div className="glass w-full max-w-sm space-y-5 p-6">
        <div className="text-center">
          <Logo small />
          <div className="mt-1 text-sm text-white/60">Event <strong className="text-cyan">{code}</strong></div>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1" role="tablist">
          {(["new", "rejoin"] as Mode[]).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setErr(null); }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${mode === m ? "bg-cyan text-navy-950" : "text-white/70"}`}>
              {m === "new" ? "New team" : "Rejoin team"}
            </button>
          ))}
        </div>

        <label className="block">
          <span className="mb-1 block text-sm text-white/70">Team name</span>
          <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Neural Ninjas" autoComplete="off" />
        </label>

        {mode === "new" ? (
          <>
            {googleEmail ? (
              <p className="text-xs text-white/60">Captain: {googleEmail}. Sign in again on any device to rejoin.</p>
            ) : (
              process.env.NEXT_PUBLIC_SUPABASE_URL && (
                <div className="space-y-2">
                  <GoogleButton next={`/join/${code}`} label="Continue with Google (captain)" />
                  <div className="text-center text-xs text-white/40">or join with just a team name: you&apos;ll get a PIN</div>
                </div>
              )
            )}
            <button className="btn btn-primary w-full" disabled={busy || name.trim().length < 3} onClick={register}>
              <UserPlus size={18} /> Create team
            </button>
          </>
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-sm text-white/70">4-digit PIN</span>
              <input className="input text-center font-display text-2xl tracking-[0.5em]" inputMode="numeric" maxLength={4}
                value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} autoComplete="off" />
            </label>
            <button className="btn btn-primary w-full" disabled={busy || name.trim().length < 3 || pin.length !== 4} onClick={rejoin}>
              <KeyRound size={18} /> Rejoin
            </button>
          </>
        )}
        {err && <p role="alert" className="text-center text-sm text-danger">{err}</p>}
      </div>
    </main>
  );
}
