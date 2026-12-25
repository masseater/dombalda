type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type Letters = "sign" | "round" | "latin" | "dot";

export type Mark =
  | { rect: readonly [number, number, number, number]; fill: string }
  | { path: string; fill?: string; line?: string; width?: number }
  | { disc: readonly [number, number, number]; fill: string }
  | {
      text: string;
      at: readonly [number, number];
      size: number;
      fill: string;
      letters?: Letters;
      weight?: number;
      wide?: number;
      turn?: number;
      align?: "left" | "center" | "right";
    };

export interface Label {
  wide: number;
  high: number;
  marks: readonly Mark[];
  fine?: number;
}

export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Sheet {
  size: number;
  labels: readonly Label[];
  spots: readonly Spot[];
}

const PAD = 6;
const FINE = 44;
export const LETTERS: Record<Letters, string> = {
  sign: '"M PLUS 1p", "Hiragino Sans", "Yu Gothic", sans-serif',
  round: '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif',
  latin: '"Overpass", "Helvetica Neue", Arial, sans-serif',
  dot: '"DotGothic16", monospace',
};

function placed(labels: readonly Label[], size: number, scale: number): Spot[] | null {
  const order = labels
    .map(({ wide, high, fine = FINE }, i) => ({
      i,
      w: Math.max(4, Math.round(wide * fine * scale)),
      h: Math.max(4, Math.round(high * fine * scale)),
    }))
    .toSorted((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
  const spots = Array.from({ length: labels.length }, () => ({ x: 0, y: 0, w: 0, h: 0 }));
  let [x, y, tall] = [PAD, PAD, 0];
  for (const { i, w, h } of order) {
    if (w + PAD * 2 > size) return null;
    if (x + w + PAD > size) {
      x = PAD;
      y += tall + PAD;
      tall = 0;
    }
    if (y + h + PAD > size) return null;
    spots[i] = { x, y, w, h };
    x += w + PAD;
    tall = Math.max(tall, h);
  }
  return spots;
}

export function layout(labels: readonly Label[]): Sheet {
  for (const size of [256, 512, 1024, 2048]) {
    const spots = placed(labels, size, 1);
    if (spots) return { size, labels, spots };
  }
  for (let scale = 0.92; scale > 0.1; scale *= 0.92) {
    const spots = placed(labels, 2048, scale);
    if (spots) return { size: 2048, labels, spots };
  }
  throw new Error("札が 1 枚に収まらない");
}

function drawMark(pen: Pen, mark: Mark): void {
  if ("rect" in mark) {
    pen.fillStyle = mark.fill;
    pen.fillRect(...mark.rect);
  } else if ("disc" in mark) {
    pen.fillStyle = mark.fill;
    pen.beginPath();
    pen.arc(...mark.disc, 0, Math.PI * 2);
    pen.fill();
  } else if ("path" in mark) {
    const path = new Path2D(mark.path);
    if (mark.fill) {
      pen.fillStyle = mark.fill;
      pen.fill(path);
    }
    if (mark.line) {
      pen.strokeStyle = mark.line;
      pen.lineWidth = mark.width ?? 0.05;
      pen.stroke(path);
    }
  } else drawText(pen, mark);
}

function drawText(pen: Pen, mark: Extract<Mark, { text: string }>): void {
  const { text, at, size, fill, letters = "sign", weight = 800, wide = 1, turn = 0 } = mark;
  const GRAIN = 100;
  pen.save();
  pen.translate(...at);
  pen.rotate((turn * Math.PI) / 180);
  pen.scale((size / GRAIN) * wide, size / GRAIN);
  pen.font = `${weight} ${GRAIN}px ${LETTERS[letters]}`;
  pen.textAlign = mark.align ?? "center";
  pen.textBaseline = "middle";
  pen.fillStyle = fill;
  pen.fillText(text, 0, GRAIN * 0.04);
  pen.restore();
}

export function drawSheet({ labels, spots }: Sheet, pen: Pen): void {
  labels.forEach((label, i) => {
    const { x, y, w, h } = spots[i]!;
    pen.save();
    pen.beginPath();
    pen.rect(x - 1, y - 1, w + 2, h + 2);
    pen.clip();
    pen.translate(x, y);
    pen.scale(w / label.wide, h / label.high);
    for (const mark of label.marks) drawMark(pen, mark);
    pen.restore();
  });
}

export async function lettered(labels: readonly Label[]): Promise<void> {
  if (typeof document === "undefined") return;
  const wanted = new Map<string, string>();
  for (const { marks } of labels)
    for (const mark of marks)
      if ("text" in mark) {
        const font = `${mark.weight ?? 800} 40px ${LETTERS[mark.letters ?? "sign"]}`;
        wanted.set(font, (wanted.get(font) ?? "") + mark.text);
      }
  await Promise.all([...wanted].map(async ([font, text]) => await document.fonts.load(font, text)));
}
