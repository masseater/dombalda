import type { Kit, P2, Piece } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";

export const PAPER = "#f1efe6";

const DARK = "rgba(9,10,12,0.8)";
const GLINT = "rgba(255,255,255,0.24)";
const RUN = "rgba(48,34,24,0.42)";
const PRIMER = "rgba(122,62,44,0.62)";

type Text = Extract<Mark, { text: string }>;
type Face = "side" | "rear";
type Sheet = readonly (Mark | readonly Mark[])[];

export class Chalk {
  readonly #lo: P2;
  readonly #hi: P2;
  readonly #side: 1 | -1;

  constructor(lo: P2, hi: P2, side: 1 | -1) {
    this.#lo = lo;
    this.#hi = hi;
    this.#side = side;
  }

  #at([x, y]: P2): [number, number] {
    return [this.#side > 0 ? x - this.#lo[0] : this.#hi[0] - x, this.#hi[1] - y];
  }

  #path(line: readonly P2[], shut = false): string {
    const spots = line.map((spot) =>
      this.#at(spot)
        .map((v) => v.toFixed(2))
        .join(" "),
    );
    return "M" + spots.join("L") + (shut ? "z" : "");
  }

  line(line: readonly P2[], ink: string, width = 0.05): Mark {
    return { path: this.#path(line), line: ink, width };
  }

  fill(line: readonly P2[], ink: string): Mark {
    return { path: this.#path(line, true), fill: ink };
  }

  seam(...line: readonly P2[]): Mark[] {
    const lower = line.map(([x, y]): P2 => [x + 0.04, y - 0.05]);
    return [this.line(lower, GLINT, 0.05), this.line(line, DARK, 0.075)];
  }

  rivets([ax, ay]: P2, [bx, by]: P2, count: number, r = 0.055): Mark[] {
    return Array.from({ length: count }, (_, i) => {
      const share = count < 2 ? 0 : i / (count - 1);
      return this.#at([ax + (bx - ax) * share, ay + (by - ay) * share]);
    }).flatMap(([x, y]): Mark[] => [
      { disc: [x + 0.02, y + 0.03, r * 1.3], fill: DARK },
      { disc: [x, y, r], fill: "rgba(135,138,140,0.9)" },
      { disc: [x - r * 0.3, y - r * 0.3, r * 0.45], fill: "rgba(235,238,240,0.8)" },
    ]);
  }

  hatch([x, y]: P2, [wide, high]: P2): Mark[] {
    const [a, b] = [x + wide, y + high];
    return [
      ...this.seam([x, y], [a, y], [a, b], [x, b], [x, y]),
      ...this.rivets([x + 0.14, b - 0.14], [a - 0.14, b - 0.14], 3),
      ...this.rivets([x + 0.14, y + 0.14], [a - 0.14, y + 0.14], 3),
    ];
  }

  beads([ax, ay]: P2, [bx, by]: P2, count: number, high: number): Mark[] {
    return Array.from({ length: count }, (_, i): Mark => {
      const [x, y] = [ax + ((bx - ax) * i) / count, ay + ((by - ay) * i) / count];
      return this.line(
        [
          [x, y - high / 2],
          [x + high * 0.35, y],
          [x, y + high / 2],
        ],
        "rgba(52,46,40,0.7)",
        0.1,
      );
    });
  }

  text(
    text: string,
    at: P2,
    size: number,
    more: Partial<Omit<Text, "text" | "at" | "size">> = {},
  ): Mark {
    const turn = (more.turn ?? 0) * this.#side;
    return { fill: PAPER, weight: 900, ...more, turn, text, at: this.#at(at), size };
  }

  drips([ax, ay]: P2, [bx, by]: P2, count: number, long: number): Mark[] {
    return Array.from({ length: count }, (_, i): Mark => {
      const share = (i + 0.5 + Math.sin(i * 2.4) * 0.3) / count;
      const [x, y] = [ax + (bx - ax) * share, ay + (by - ay) * share];
      const [half, fall] = [0.05 + (i % 3) * 0.035, long * (0.45 + 0.55 * Math.sin(i * 5.1) ** 2)];
      return this.fill(
        [
          [x - half, y],
          [x + half, y],
          [x + half * 0.3, y - fall],
          [x - half * 0.3, y - fall],
        ],
        RUN,
      );
    });
  }

  patch([x, y]: P2, [wide, high]: P2, ink = PRIMER): Mark[] {
    const [a, b] = [x + wide, y + high];
    return [
      this.fill(
        [
          [x, y],
          [a, y],
          [a, b],
          [x, b],
        ],
        ink,
      ),
      ...this.seam([x, y], [a, y], [a, b], [x, b], [x, y]),
    ];
  }
}

export interface Skin {
  side?: 1 | -1;
  face?: Face;
  fine?: number;
  frame?: readonly [number, number, number, number];
}

const within = (at: number, from: number, to: number): number =>
  Math.min(1, Math.max(0, (at - from) / (to - from)));

export function skinned(
  k: Kit,
  piece: Piece,
  { side = 1, face = "side", fine = 32, frame }: Skin,
  draw: (chalk: Chalk) => Sheet,
): Piece {
  if (!k.fine && !frame) return piece;
  if (face === "rear") piece.turn(0, 90, 0);
  const { lo, hi } = piece.bounds();
  const [left, low, right, high] = frame ?? [lo[0], lo[1], hi[0], hi[1]];
  const marks = draw(new Chalk([left, low], [right, high], side)).flat() as Mark[];
  const id = k.label({ wide: right - left, high: high - low, marks, fine }) + 1;
  for (let i = 0; i < piece.count; i++) {
    piece.label[i] = id;
    piece.uv[i * 2] = within(piece.pos[i * 3]!, left, right);
    piece.uv[i * 2 + 1] = within(piece.pos[i * 3 + 1]!, low, high);
  }
  return face === "rear" ? piece.turn(0, -90, 0) : piece;
}
