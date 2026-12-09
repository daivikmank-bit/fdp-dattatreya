import type { CSSProperties } from "react";

/**
 * Pixel art from ASCII rows: each character maps to a colour in `palette` ("." is empty).
 * Horizontal runs of one colour merge into a single rect, rendered with crisp edges.
 */
export function Pixel({
  rows, palette, scale = 4, className = "", style, title,
}: { rows: string[]; palette: Record<string, string>; scale?: number; className?: string; style?: CSSProperties; title?: string }) {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const rects: { x: number; y: number; w: number; c: string }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !palette[ch]) { x++; continue; }
      let e = x + 1;
      while (e < row.length && row[e] === ch) e++;
      rects.push({ x, y, w: e - x, c: palette[ch] });
      x = e;
    }
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`} width={w * scale} height={h * scale} shapeRendering="crispEdges"
      className={className} style={style} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}
    >
      {rects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />)}
    </svg>
  );
}

// ---------------------------------------------------------------- sprites (original artwork)

export const CLOUD_A = [
  "..........XXXXX.............",
  ".......XXXXXXXXXX..XXXX.....",
  ".....XXXXXXXXXXXXXXXXXXXX...",
  "..XXXXXXXXXXXXXXXXXXXXXXXXX.",
  "XXXXXXXXXXXXXXXXXXXXXXXXXXXX",
  "SSSSSSSSSSSSSSSSSSSSSSSSSSSS",
];
export const CLOUD_B = [
  "......XXXX..........",
  "...XXXXXXXXX.XXX....",
  ".XXXXXXXXXXXXXXXXX..",
  "XXXXXXXXXXXXXXXXXXXX",
  ".SSSSSSSSSSSSSSSSSS.",
];
export const CLOUD_PAL = { X: "#f4f8ff", S: "#c9dff0" };

export const SUN = [
  "....YYYY....",
  "..YYYYYYYY..",
  ".YYYLLLLYYY.",
  ".YYLLLLLLYY.",
  "YYLLLLLLLLYY",
  "YYLLLLLLLLYY",
  "YYLLLLLLLLYY",
  "YYLLLLLLLLYY",
  ".YYLLLLLLYY.",
  ".YYYLLLLYYY.",
  "..YYYYYYYY..",
  "....YYYY....",
];
export const SUN_PAL = { Y: "#ffd98a", L: "#fff1bf" };

/** The research sub: coral hull, cyan portholes, a bot pilot in the front window. */
export const SUB = [
  "..................PP..........",
  "..................P...........",
  "..............PPPPP...........",
  ".............HHHHHHHH.........",
  "...........HHHHHHHHHHHH.......",
  "...HHHHHHHHHHHHHHHHHHHHHHHH...",
  ".HHHHWWHHHHWWHHHHWWHHHHKKKKH..",
  "HHHHWCCWHHWCCWHHWCCWHHKVVVVKH.",
  "HHHHWCCWHHWCCWHHWCCWHHKVEVEKHH",
  "THHHHWWHHHHWWHHHHWWHHHKKKKKKHH",
  "TTHHHHHHHHHHHHHHHHHHHHHHHHHHH.",
  "T.DDDDDDDDDDDDDDDDDDDDDDDDDD..",
  "....DDDDDDDDDDDDDDDDDDDDDD....",
];
export const SUB_PAL = { H: "#ff5d8f", D: "#b8406a", W: "#f4f8ff", C: "#4de3ff", P: "#8aa0c4", T: "#ffd166", K: "#8aa0c4", V: "#4de3ff", E: "#050a14" };

/** AI diver bot (mascot). */
export const BOT = [
  ".....A......",
  ".....A......",
  "..GGGGGGGG..",
  ".GGGGGGGGGG.",
  ".GVVVVVVVVG.",
  ".GVEVVVVEVG.",
  ".GVVVVVVVVG.",
  ".GVVVEEVVVG.",
  ".GGGGGGGGGG.",
  "..GG....GG..",
];
export const BOT_PAL = { A: "#ff5d8f", G: "#8aa0c4", V: "#4de3ff", E: "#050a14" };

export const FISH = [
  "...FFFF...",
  ".FFFFFFF.T",
  "FEFFFFFFTT",
  "FFFFFFFFTT",
  ".FFFFFFF.T",
  "...FFFF...",
];

export const KELP = [
  "..K.",
  ".K..",
  ".KK.",
  "..K.",
  "..KK",
  ".K..",
  "KK..",
  ".K..",
  ".KK.",
  "..K.",
  ".KK.",
  ".K..",
  "KK..",
  ".K..",
  ".KK.",
  "..K.",
];

/** Small pixel icons for the five rounds and UI (8×8). */
export const ICONS: Record<string, string[]> = {
  eye: ["........", "..XXXX..", ".X....X.", "X..XX..X", "X..XX..X", ".X....X.", "..XXXX..", "........"],
  pen: [".....XX.", "....XXX.", "...XXX..", "..XXX...", ".XXX....", ".XX.....", "X.......", "........"],
  bug: ["X.X..X.X", ".XXXXXX.", "XXX..XXX", ".XXXXXX.", "XXX..XXX", ".XXXXXX.", "X.X..X.X", "........"],
  hands: ["........", "XX....XX", "XXX..XXX", ".XXXXXX.", "..XXXX..", "..XXXX..", "...XX...", "........"],
  scale: ["...XX...", "XXXXXXXX", "X..XX..X", "X..XX..X", "XX.XX.XX", "...XX...", "..XXXX..", "........"],
  star: ["...X....", "...X....", "XXXXXXX.", ".XXXXX..", "..XXX...", ".XX.XX..", "X.....X.", "........"],
  down: ["...XX...", "...XX...", "...XX...", "...XX...", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "...XX..."],
  key: ["..XXX...", ".X...X..", ".X...X..", "..XXX...", "...X....", "...XXX..", "...X....", "...XXX.."],
  grid: ["XXX.XXX.", "XXX.XXX.", "XXX.XXX.", "........", "XXX.XXX.", "XXX.XXX.", "XXX.XXX.", "........"],
  trophy: ["XXXXXXXX", "X.XXXX.X", "X.XXXX.X", ".XXXXXX.", "..XXXX..", "...XX...", "..XXXX..", ".XXXXXX."],
};

export function Icon({ name, color = "currentColor", scale = 3, className = "" }: { name: keyof typeof ICONS | string; color?: string; scale?: number; className?: string }) {
  return <Pixel rows={ICONS[name] ?? ICONS.star} palette={{ X: color }} scale={scale} className={className} />;
}
