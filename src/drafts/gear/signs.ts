import { Piece } from "#/forge/index.ts";
import type { Kit } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";

export function sign(k: Kit, label: Label, paint: number): Piece {
  const p = new Piece();
  const [x, y] = [label.wide / 2, label.high / 2];
  const ids = (
    [
      [-x, -y],
      [x, -y],
      [x, y],
      [-x, y],
    ] as const
  ).map(([u, v]) => p.point([u, v, 0], [0, 0, 1], paint));
  return k.stamp(p.quad(ids[0]!, ids[1]!, ids[2]!, ids[3]!, [0, 0, 1]), label);
}

export interface Words {
  wide: number;
  high: number;
  ink: string;
  fill?: string;
  size?: number;
  fine?: number;
  letters?: "sign" | "round" | "latin" | "dot";
}

export function words(say: string, look: Words): Label {
  const { wide, high, ink, fill, size = high * 0.86, fine = 50, letters } = look;
  const mark = { text: say, at: [wide / 2, high * 0.53] as const, size, fill: ink, weight: 900 };
  return {
    wide,
    high,
    fine,
    marks: [
      ...(fill ? [{ rect: [0, 0, wide, high] as const, fill }] : []),
      letters ? { ...mark, letters } : mark,
    ],
  };
}

export function stripes(wide: number, high: number): Label {
  const step = high * 1.5;
  const count = Math.ceil(wide / step) + 1;
  return {
    wide,
    high,
    fine: 24,
    marks: [
      { rect: [0, 0, wide, high], fill: "#e5b21c" },
      ...Array.from({ length: count }, (_, n) => {
        const x = n * step - high * 0.4;
        return {
          path: `M${x} ${high} L${x + step * 0.5} ${high} L${x + step * 0.5 + high} 0 L${x + high} 0Z`,
          fill: "#1c1b19",
        };
      }),
    ],
  };
}
