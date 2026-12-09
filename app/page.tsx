import Link from "next/link";
import { ROUNDS, type RoundNo } from "@/lib/content/types";
import { JoinCodeForm } from "@/components/game/JoinCodeForm";
import { Crt, Sky, Water, Waterline, WATER } from "@/components/scene/Scene";
import { ScrollDepth } from "@/components/scene/ScrollDepth";
import { Reveal } from "@/components/scene/Reveal";
import { BOT, BOT_PAL, Icon, KELP, Pixel } from "@/components/scene/pixel";

const ROUND_ICON: Record<RoundNo, string> = { 1: "eye", 2: "pen", 3: "bug", 4: "hands", 5: "scale" };
const ROUND_BLURB: Record<RoundNo, string> = {
  1: "Texts and images, side by side. Made by a person, by a model, or impossible to tell? Trust your eye, then say how sure you are.",
  2: "Ninety seconds to write one prompt for a real teaching task. Context, role, task, constraints, format: the sharper the brief, the deeper you go.",
  3: "Every AI answer hides one confident, wrong sentence. Find it, then name why it is wrong.",
  4: "Three academic scenarios, three ways to work. Human alone, AI alone, or both together: choose, justify and flag the risks.",
  5: "You are the Academic Ethics Committee. Rule on each motion and stand behind your reasoning.",
};
const PILLARS = [
  { icon: "eye", title: "Think like a human", text: "Judgment, context and doubt are the skills a model cannot borrow from you." },
  { icon: "hands", title: "Work with AI", text: "Prompt it well, check it hard, and know when to take the wheel back." },
  { icon: "trophy", title: "Excel together", text: "Teams of colleagues, one leaderboard, one projector, and a podium at the end." },
];
const STEPS = [
  ["Scan the code", "The projector shows a QR code and a six-character event code."],
  ["Name your team", "One captain signs in with Google, or everyone joins with a team PIN."],
  ["Dive five rounds", "Each round has its own timer. Scores update live on the big screen."],
  ["Surface on the podium", "Winners, badges and a takeaway from every round."],
];

export default function Home() {
  return (
    <div className="relative flex-1 overflow-x-clip">
      <Crt />
      <ScrollDepth />

      {/* ============================================================ HERO: sky */}
      <section className="relative">
        <div className="absolute inset-0"><Sky /></div>
        <header className="relative z-10 mx-auto flex max-w-6xl items-center gap-3 px-5 pt-5">
          <Link href="/" className="whitespace-nowrap bg-navy-900/85 px-2 py-1 text-lg uppercase tracking-[0.12em] sm:px-3 sm:text-xl sm:tracking-[0.16em]"><span className="chroma">AI Quest</span> <span className="text-cyan">2026</span></Link>
          <nav className="ml-auto flex items-center gap-2" aria-label="Main">
            <Link href="/demo" className="icon-btn w-auto px-2 text-sm uppercase tracking-[0.12em] sm:px-3 sm:text-base sm:tracking-[0.18em]">Demo</Link>
            <Link href="/login?next=/admin" className="icon-btn w-auto px-2 text-sm uppercase tracking-[0.12em] sm:px-3 sm:text-base sm:tracking-[0.18em]">Facilitator</Link>
          </nav>
        </header>
        <div className="relative z-10 mx-auto max-w-5xl px-5 pb-28 pt-10 text-center sm:pb-40 sm:pt-16">
          <div className="animate-sink text-sm uppercase tracking-[0.42em] text-[#0d2a4a] sm:text-base">Human + AI Collaboration Challenge</div>
          <h1 className="mt-4 animate-sink text-[4.6rem] uppercase leading-[0.85] tracking-[0.06em] text-white sm:text-[9rem] lg:text-[11rem]"
            style={{ textShadow: "-5px 0 0 #ff5d8f, 5px 0 0 #4de3ff, 0 8px 0 rgba(13,42,74,0.25)", animationDelay: "80ms" }}>
            <span className="animate-flicker inline-block">AI Quest</span>
          </h1>
          <div className="mt-3 animate-sink text-2xl uppercase tracking-[0.4em] text-[#0b6f8f] sm:text-4xl sm:tracking-[0.7em]" style={{ animationDelay: "160ms" }}>
            The 2026 dive
          </div>
          <p className="mx-auto mt-5 max-w-xl animate-sink text-lg tracking-[0.12em] text-[#18406a] sm:text-xl" style={{ animationDelay: "240ms" }}>
            5 rounds · 1 projector · think like a human, work with AI, excel together
          </p>
        </div>
        <div className="relative z-20"><Waterline subLeft="min(72%, calc(100% - 170px))" /></div>
      </section>

      {/* ============================================================ HERO: below the waterline */}
      <section id="join" className="relative scroll-mt-4" style={{ background: `linear-gradient(180deg, ${WATER[0][0]}, ${WATER[1][1]})` }}>
        <Water level={0} className="opacity-90" />
        <div className="relative z-10 mx-auto grid max-w-5xl gap-6 px-5 pb-20 pt-14 lg:grid-cols-[1.15fr_1fr] lg:items-start">
          <Reveal>
            <div className="glass panel-hi relative p-6 sm:p-8">
              <div className="absolute -top-[14px] left-6 bg-cyan px-2 py-[1px] text-sm uppercase tracking-[0.22em] text-navy-950">Live event · join now</div>
              <JoinCodeForm />
            </div>
          </Reveal>
          <Reveal delay={0.1} className="space-y-4">
            <Link href="/demo" className="tile group flex items-center gap-4 p-5">
              <span className="grid h-14 w-14 shrink-0 place-items-center border-2 border-line-hi bg-navy-950/60"><Pixel rows={BOT} palette={BOT_PAL} scale={4} /></span>
              <span className="flex-1">
                <span className="block text-2xl uppercase tracking-[0.2em] text-ink group-hover:text-cyan">Try the demo</span>
                <span className="block text-base text-mute">Play all five rounds against 8 bot teams. No facilitator needed.</span>
              </span>
              <span aria-hidden className="text-2xl text-cyan">→</span>
            </Link>
            <a href="#dive" className="tile group flex items-center gap-4 p-5">
              <span className="grid h-14 w-14 shrink-0 place-items-center border-2 border-line-hi bg-navy-950/60"><Icon name="down" color="#4de3ff" scale={4} /></span>
              <span className="flex-1">
                <span className="block text-2xl uppercase tracking-[0.2em] text-ink group-hover:text-cyan">How to play</span>
                <span className="block text-base text-mute">Five rounds, each one deeper than the last.</span>
              </span>
              <span aria-hidden className="animate-bob text-2xl text-cyan">↓</span>
            </a>
            <div className="flex items-center justify-between text-sm uppercase tracking-[0.25em] text-mute">
              <span>Dive #2026</span>
              <Link href="/login?next=/admin" className="underline decoration-dotted underline-offset-4 hover:text-cyan">Facilitator login</Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============================================================ THE DIVE: five rounds, deeper each time */}
      <section id="dive" className="relative scroll-mt-4" style={{ background: `linear-gradient(180deg, ${WATER[1][1]} 0%, ${WATER[3][1]} 55%, ${WATER[5][1]} 100%)` }}>
        <Water level={3} className="opacity-60" style={{ background: "transparent" }} />
        <div className="relative z-10 mx-auto max-w-5xl px-5 py-24">
          <Reveal className="mb-14 text-center">
            <div className="eyebrow">The descent</div>
            <h2 className="chroma mt-3 text-5xl uppercase tracking-[0.12em] sm:text-7xl">Five rounds down</h2>
            <p className="mx-auto mt-4 max-w-2xl text-xl text-mute">Every round takes your team a hundred metres deeper. Twenty points each, a hundred in total, and a takeaway at every depth.</p>
          </Reveal>
          <ol className="relative space-y-10 sm:space-y-14">
            <span aria-hidden className="absolute bottom-0 left-[26px] top-0 w-[2px] sm:left-1/2" style={{ backgroundImage: "linear-gradient(#3d5683 50%, transparent 50%)", backgroundSize: "2px 10px" }} />
            {([1, 2, 3, 4, 5] as RoundNo[]).map((n) => {
              const m = ROUNDS[n];
              const left = n % 2 === 1;
              return (
                <li key={n} className={`relative grid grid-cols-[56px_1fr] items-start gap-4 sm:grid-cols-2 sm:gap-16`}>
                  <span aria-hidden className="absolute left-[19px] top-6 z-10 h-4 w-4 border-2 border-navy-950 bg-coral sm:left-1/2 sm:-translate-x-1/2" />
                  <div className={`hidden sm:block ${left ? "order-2" : "order-1 text-right"}`}>
                    <Reveal from={left ? "right" : "left"}>
                      <div aria-hidden className="pt-3 text-6xl tracking-[0.1em] text-mute/70">{n * 100}<span className="text-3xl">m</span></div>
                    </Reveal>
                  </div>
                  <div className="sm:hidden" />
                  <Reveal from={left ? "left" : "right"} className={left ? "sm:order-1" : "sm:order-2"}>
                    <article className="tile p-5 sm:p-6">
                      <div className="flex items-center gap-3">
                        <span className="grid h-11 w-11 place-items-center border-2 border-line-hi bg-navy-950/70"><Icon name={ROUND_ICON[n]} color="#4de3ff" scale={3} /></span>
                        <div>
                          <div className="eyebrow text-coral">Round {n} · {m.theme}</div>
                          <h3 className="text-3xl uppercase tracking-[0.1em]">{m.title}</h3>
                        </div>
                      </div>
                      <p className="prose-read mt-4 text-[0.95rem] leading-relaxed text-[#b9c8e2]">{ROUND_BLURB[n]}</p>
                      <div className="mt-4 flex flex-wrap gap-2 text-sm uppercase tracking-[0.2em]">
                        <span className="border border-line-hi px-2 text-mute">{n === 2 ? "90 sec" : `${Math.round(m.durationS / 60)} min`}</span>
                        <span className="border border-line-hi px-2 text-mute">20 pts</span>
                        <span className="border border-coral/60 px-2 text-coral">Badge · {m.badge}</span>
                        <span className="border border-line-hi px-2 text-mute sm:hidden">{n * 100} m</span>
                      </div>
                    </article>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ============================================================ HUMAN + AI */}
      <section className="relative" style={{ background: `linear-gradient(180deg, ${WATER[5][1]}, #040a16)` }}>
        <div className="relative z-10 mx-auto max-w-5xl px-5 py-24">
          <Reveal className="text-center">
            <div className="eyebrow">Human + AI</div>
            <h2 className="chroma mt-3 text-5xl uppercase tracking-[0.12em] sm:text-6xl">Neither dives alone</h2>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {PILLARS.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.08}>
                <div className="tile h-full p-6">
                  <Icon name={p.icon} color={i === 1 ? "#ff5d8f" : "#4de3ff"} scale={4} />
                  <h3 className="mt-4 text-2xl uppercase tracking-[0.14em]">{p.title}</h3>
                  <p className="mt-2 text-lg leading-snug text-mute">{p.text}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-20">
            <div className="glass p-6 sm:p-10">
              <div className="flex items-center gap-3"><span className="eyebrow">How a session runs</span><span className="dashed-rule flex-1" /></div>
              <ol className="mt-6 grid gap-6 sm:grid-cols-4">
                {STEPS.map(([t, d], i) => (
                  <li key={t}>
                    <div className="text-5xl text-coral">0{i + 1}</div>
                    <div className="mt-1 text-xl uppercase tracking-[0.14em]">{t}</div>
                    <p className="mt-1 text-base leading-snug text-mute">{d}</p>
                  </li>
                ))}
              </ol>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============================================================ FINAL CTA + FOOTER: the sea floor */}
      <section className="relative overflow-hidden bg-[#030812]">
        <div aria-hidden className="absolute inset-x-0 bottom-0 flex items-end justify-between px-[2%] opacity-60">
          {[6, 9, 5, 11, 7, 8, 5, 12, 7, 9, 5, 8, 6, 10].map((h, i) => (
            <div key={i} className="flex flex-col" style={{ transformOrigin: "bottom", animation: `bob ${4 + (i % 3)}s ease-in-out ${-i}s infinite` }}>
              {Array.from({ length: Math.ceil(h / 4) }, (_, k) => <Pixel key={k} rows={KELP} palette={{ K: i % 2 ? "#0e3b3a" : "#0b2f33" }} scale={5} />)}
            </div>
          ))}
        </div>
        <div className="relative z-10 mx-auto max-w-3xl px-5 pb-16 pt-24 text-center">
          <Reveal>
            <div className="eyebrow text-coral">500 m · the trench</div>
            <h2 className="chroma mt-3 text-5xl uppercase tracking-[0.14em] sm:text-7xl">Ready to dive?</h2>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
              <a href="#join" className="btn btn-primary px-8 text-xl">▲ Enter a code</a>
              <Link href="/demo" className="btn btn-ghost px-8 text-xl">Try the demo</Link>
            </div>
          </Reveal>
        </div>
        <footer className="relative z-10 border-t-2 border-line/60 bg-[#030812]/80">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-5 py-6 text-sm uppercase tracking-[0.22em] text-mute sm:flex-row">
            <span><span className="chroma">AI Quest</span> <span className="text-cyan">2026</span> · Faculty Development Programme</span>
            <nav className="flex gap-5" aria-label="Footer">
              <Link href="/demo" className="hover:text-cyan">Demo</Link>
              <Link href="/login?next=/admin" className="hover:text-cyan">Facilitator</Link>
            </nav>
            <span className="text-mute">one dive, five rounds.</span>
          </div>
        </footer>
      </section>
    </div>
  );
}
