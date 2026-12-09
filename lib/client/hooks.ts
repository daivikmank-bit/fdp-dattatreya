"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

/** Offset between server and device clocks, from /api/time (corrected for round-trip). */
export function useServerOffset() {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const samples: number[] = [];
      for (let i = 0; i < 3; i++) {
        try {
          const t0 = Date.now();
          const { now } = await fetch("/api/time", { cache: "no-store" }).then((r) => r.json());
          const t1 = Date.now();
          samples.push(now - (t0 + t1) / 2);
        } catch {}
      }
      if (!cancelled && samples.length) setOffset(samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)]);
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return offset;
}

/** Re-renders every `ms` and returns server-corrected "now". */
export function useNow(offset: number, ms = 250) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + offset), ms);
    return () => clearInterval(id);
  }, [offset, ms]);
  return now;
}

export type Scope = "event" | "round" | "leaderboard" | "tiebreak";

/**
 * Subscribes to `event:<CODE>` broadcasts and calls onChange(scope).
 * Polls every `pollMs` while the channel is down, plus a slow safety refresh.
 */
export function useEventChannel(code: string | null, onChange: (scope: Scope) => void, opts: { presenceKey?: string; pollMs?: number } = {}) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  }, [onChange]);
  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState(0);

  useEffect(() => {
    if (!code || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = getBrowserClient();
    const ch = supabase.channel(`event:${code}`, { config: { presence: { key: opts.presenceKey ?? "" } } });
    ch.on("broadcast", { event: "changed" }, (msg: { payload?: { scope?: Scope } }) => cb.current(msg.payload?.scope ?? "event"))
      .on("presence", { event: "sync" }, () => {
        const state = ch.presenceState() as Record<string, { role?: string }[]>;
        setOnline(Object.values(state).flat().filter((p) => p.role === "team").length);
      })
      .subscribe(async (status: string) => {
        const ok = status === "SUBSCRIBED";
        setConnected(ok);
        if (ok) {
          if (opts.presenceKey) await ch.track({ role: opts.presenceKey.startsWith("team:") ? "team" : "viewer" });
          cb.current("event"); // catch up after (re)connect
        }
      });
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [code, opts.presenceKey]);

  useEffect(() => {
    if (!code) return;
    const id = setInterval(() => cb.current("event"), connected ? 20_000 : (opts.pollMs ?? 5000));
    const onFocus = () => cb.current("event");
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
    };
  }, [code, connected, opts.pollMs]);

  return { connected, online };
}

export async function api<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(path, {
    ...init,
    cache: "no-store",
    headers: { ...(init?.json !== undefined ? { "Content-Type": "application/json" } : {}), ...init?.headers },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error((data as { error?: string }).error ?? `HTTP ${res.status}`), { status: res.status });
  return data as T;
}

/** Fetches `path` and re-fetches on demand; keeps the last good value during errors. */
export function useLive<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<(Error & { status?: number }) | null>(null);
  const inflight = useRef(false);
  const again = useRef(false);
  const refresh = useCallback(async () => {
    if (!path) return;
    if (inflight.current) {
      again.current = true;
      return;
    }
    inflight.current = true;
    try {
      // Coalesce bursts: if more refreshes were requested meanwhile, fetch once more.
      do {
        again.current = false;
        try {
          setData(await api<T>(path));
          setError(null);
        } catch (e) {
          setError(e as Error);
        }
      } while (again.current);
    } finally {
      inflight.current = false;
    }
  }, [path]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { data, error, refresh, setData };
}
