// Team name rules: 3–24 chars, letters/numbers/basic punctuation, no profanity.
const BLOCK = [
  "fuck", "shit", "bitch", "bastard", "asshole", "cunt", "slut", "whore", "nigg", "faggot",
  "chutiya", "madarchod", "behenchod", "bhosdi", "gandu", "randi", "harami",
];

export function normaliseTeamName(raw: string): string {
  return raw.normalize("NFKC").replace(/\s+/g, " ").trim();
}

export function teamNameProblem(name: string): string | null {
  if (name.length < 3 || name.length > 24) return "Team name must be 3–24 characters";
  if (!/^[\p{L}\p{N} .'&!+\-_]+$/u.test(name)) return "Use letters, numbers, spaces and . ' & ! + - _ only";
  const squashed = name.toLowerCase().replace(/0/g, "o").replace(/[1!]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/5/g, "s").replace(/[^a-z]/g, "");
  if (BLOCK.some((w) => squashed.includes(w))) return "Please choose a different team name";
  return null;
}

export function newPin(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 10000;
  return n.toString().padStart(4, "0");
}

export function newEventCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
