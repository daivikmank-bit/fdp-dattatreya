// Client-side views of API responses (type-only imports from server modules are erased at build).
import type { playState } from "@/lib/engine/play";
import type { publicEventState, publicLeaderboard } from "@/lib/engine/data";

export type PlayState = Awaited<ReturnType<typeof playState>>;
export type PublicState = ReturnType<typeof publicEventState>;
export type LeaderRow = ReturnType<typeof publicLeaderboard>[number];
export type LeaderboardResponse = PublicState & { rows: LeaderRow[] };
export type Question = PlayState["questions"][number];
export type AnswerEntry = PlayState["answers"][string];
