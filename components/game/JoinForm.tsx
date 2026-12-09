"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, KeyRound, UserPlus } from "lucide-react";
import { api } from "@/lib/client/hooks";
import { getBrowserClient } from "@/lib/supabase/client";
import type { PlayState } from "@/lib/client/types";
import { GoogleButton } from "./GoogleButton";
import { Loader } from "./ui";
import { Card, SurfacePage } from "./Shell";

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

  if (checking) return <SurfacePage><div className="glass p-8"><Loader label="Checking in" /></div></SurfacePage>;

  if (shownPin) {
    return (
      <SurfacePage>
        <Card eyebrow={`Team PIN · ${name}`} title="Keep this safe" hi>
          <div className="flex justify-center gap-2" aria-label={`PIN ${shownPin.split("").join(" ")}`} role="img">
            {shownPin.split("").map((d, i) => (
              <span key={i} className="grid h-24 w-16 animate-sink place-items-center border-2 border-cyan bg-navy-950/70 text-7xl text-cyan shadow-[0_0_18px_rgba(77,227,255,0.25)]" style={{ animationDelay: `${i * 90}ms` }}>{d}</span>
            ))}
          </div>
          <p className="mt-6 flex items-center justify-center gap-2 text-xl uppercase tracking-[0.18em] text-amber"><Camera size={20} /> Screenshot this</p>
          <p className="mt-2 text-center text-lg text-mute">Teammates join on their phones with the team name and this PIN. It is shown only once.</p>
          <button className="btn btn-primary mt-6 w-full text-xl" onClick={() => router.replace(`/play/${code}`)}>▼ Let&apos;s dive</button>
        </Card>
      </SurfacePage>
    );
  }

  return (
    <SurfacePage>
      <Card eyebrow={<>Event <span className="text-ink">{code}</span></>} title={mode === "new" ? "Join the dive" : "Rejoin team"} hi>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Join mode">
            {(["new", "rejoin"] as Mode[]).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setErr(null); }}
                className={`min-h-[46px] border-2 text-lg uppercase tracking-[0.18em] transition-colors ${mode === m ? "border-coral bg-coral/10 text-coral" : "border-line text-mute hover:border-cyan hover:text-ink"}`}>
                {m === "new" ? "New team" : "Rejoin"}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="eyebrow mb-2 block text-[0.72rem]">Team name</span>
            <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Neural Ninjas" autoComplete="off" />
            <span className="mt-1 block text-right text-sm text-mute">{name.trim().length < 3 ? "at least 3 characters" : `${name.length}/24`}</span>
          </label>

          {mode === "new" ? (
            <>
              {googleEmail ? (
                <p className="border-l-4 border-cyan pl-3 text-base text-mute">Captain: <span className="text-ink">{googleEmail}</span>. Sign in again on any device to rejoin.</p>
              ) : (
                process.env.NEXT_PUBLIC_SUPABASE_URL && (
                  <div className="space-y-3">
                    <GoogleButton next={`/join/${code}`} label="Continue with Google (captain)" />
                    <div className="flex items-center gap-3 text-sm uppercase tracking-[0.2em] text-mute"><span className="dashed-rule flex-1" />or join with a PIN<span className="dashed-rule flex-1" /></div>
                  </div>
                )
              )}
              <button className="btn btn-primary w-full text-xl" disabled={busy || name.trim().length < 3} onClick={register}>
                <UserPlus size={20} /> {busy ? "Creating…" : "Create team"}
              </button>
            </>
          ) : (
            <>
              <label className="block">
                <span className="eyebrow mb-2 block text-[0.72rem]">4-digit PIN</span>
                <input className="input h-16 text-center text-4xl tracking-[0.8em]" inputMode="numeric" maxLength={4}
                  value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} autoComplete="off" placeholder="····" />
              </label>
              <button className="btn btn-primary w-full text-xl" disabled={busy || name.trim().length < 3 || pin.length !== 4} onClick={rejoin}>
                <KeyRound size={20} /> {busy ? "Checking…" : "Rejoin"}
              </button>
            </>
          )}
          {err && <p role="alert" className="animate-[shake_0.4s] border-2 border-danger/60 bg-danger/10 px-3 py-2 text-center text-danger">{err}</p>}
        </div>
      </Card>
    </SurfacePage>
  );
}
