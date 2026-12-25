export type Ctx = CanvasRenderingContext2D;

export interface Design {
  says: string;
  paint: (ctx: Ctx, wide: number, high: number) => void;
}
export type Designs = readonly Design[];

const GOTHIC = "'M PLUS 1p'";
export const ROUND = "'M PLUS Rounded 1c'";
export const ROAD = "Overpass";
export const DOTS = "DotGothic16";

export const INK = {
  white: "#f3efe4",
  cream: "#eee0bd",
  black: "#1d1c1b",
  red: "#c4271d",
  rust: "#93301f",
  orange: "#dd6a1a",
  yellow: "#f0bd18",
  green: "#1e6a3c",
  moss: "#5b6b2c",
  navy: "#1c3966",
  blue: "#2a6fa3",
  brown: "#573823",
  gray: "#a7a69f",
} as const;
export type Ink = keyof typeof INK;

export type Point = readonly [x: number, y: number];
export type Area = readonly [x: number, y: number, w: number, h: number];

export function fill(ctx: Ctx, ink: Ink, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = INK[ink];
  ctx.fillRect(x, y, w, h);
}

export function disc(ctx: Ctx, ink: Ink, x: number, y: number, r: number): void {
  ctx.fillStyle = INK[ink];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function shape(ctx: Ctx, ink: Ink, points: readonly Point[]): void {
  ctx.fillStyle = INK[ink];
  ctx.beginPath();
  points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

export interface Type {
  ink: Ink;
  face?: string;
  weight?: number;
}

export const typed = (ctx: Ctx, { ink, face = GOTHIC, weight = 900 }: Type, size: number): void => {
  ctx.fillStyle = INK[ink];
  ctx.font = `${weight} ${size}px ${face}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
};

export function across(ctx: Ctx, text: string, [x, y, w, h]: Area, type: Type): void {
  typed(ctx, type, h * 0.94);
  const wide = ctx.measureText(text).width;
  ctx.save();
  ctx.translate(x + w / 2, y + h * 0.84);
  ctx.scale(Math.min(1, w / Math.max(wide, 1)), 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export const lettersOf = (text: string): string[] => Array.from(text);

const SMALL = "ぁぃぅぇぉっゃゅょァィゥェォッャュョ";

export function down(ctx: Ctx, text: string, [x, y, w, h]: Area, type: Type): void {
  const letters = lettersOf(text);
  const step = Math.min(h / letters.length, w * 1.12);
  const size = Math.min(step * 0.98, w * 0.98);
  typed(ctx, type, size);
  const tall = Math.min(1.25, h / (step * letters.length));
  letters.forEach((letter, n) => {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2 + step * (n + 0.5 - letters.length / 2) * tall);
    if ("ー〜-".includes(letter)) ctx.rotate(Math.PI / 2);
    if (SMALL.includes(letter)) ctx.translate(size * 0.1, -size * 0.08);
    ctx.fillText(letter, 0, size * 0.37);
    ctx.restore();
  });
}
