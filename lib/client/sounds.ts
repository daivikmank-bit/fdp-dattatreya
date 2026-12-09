"use client";
// Tiny synthesised sound effects (no audio files to download). Browsers block audio
// until the first tap, so call unlockAudio() from a click handler.
import { useSyncExternalStore } from "react";

type Sound = "correct" | "wrong" | "tick" | "gavel" | "roundStart" | "win";
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();
const KEY = "aq_muted";

export function isMuted() {
  return typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
}
export function setMuted(m: boolean) {
  localStorage.setItem(KEY, m ? "1" : "0");
  listeners.forEach((l) => l());
}
export function useMuted() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    isMuted,
    () => false,
  );
}
export function unlockAudio() {
  if (!ctx && typeof window !== "undefined") ctx = new AudioContext();
  void ctx?.resume();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.18, slideTo?: number) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function play(s: Sound) {
  if (isMuted() || !ctx || ctx.state !== "running") return;
  switch (s) {
    case "correct": tone(660, 0, 0.12, "triangle"); tone(990, 0.1, 0.18, "triangle"); break;
    case "wrong": tone(220, 0, 0.25, "sawtooth", 0.08, 140); break;
    case "tick": tone(1200, 0, 0.04, "square", 0.05); break;
    case "gavel": tone(120, 0, 0.18, "square", 0.25, 60); tone(80, 0.02, 0.3, "sine", 0.3, 40); break;
    case "roundStart": [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.15, "triangle")); break;
    case "win": [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.2, "triangle", 0.2)); break;
  }
}
