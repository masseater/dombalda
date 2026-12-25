import type { Kit, Piece } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";
import { railPaints } from "./rail-paints.ts";

const POSTERS = ["#c8412f", "#e9e2cf", "#2d6b58", "#e0a02c", "#efeae0", "#27384a"];
const FINE = 72;

function straps(from: number, to: number, y: number): Mark[] {
  const marks: Mark[] = [];
  for (let x = from; x < to; x += 0.17)
    marks.push(
      { rect: [x - 0.012, y - 0.17, 0.024, 0.13], fill: "#8d8676" },
      { disc: [x, y, 0.048], fill: "#f3efe2" },
      { disc: [x, y, 0.026], fill: "#a79c83" },
    );
  return marks;
}

function posters(wide: number, y: number, seed: number): Mark[] {
  const marks: Mark[] = [];
  for (let n = 0; n * 0.36 < wide; n++) {
    const pick = (seed * 7 + n * 5) % POSTERS.length;
    const x = n * 0.36 + 0.03;
    marks.push(
      { rect: [x, y, 0.3, 0.16], fill: POSTERS[pick]! },
      { rect: [x + 0.04, y + 0.05, 0.16, 0.035], fill: POSTERS[(pick + 2) % 6]! },
    );
  }
  return marks;
}

function inside(wide: number, high: number, seed: number): Mark[] {
  const across: Mark[] = [];
  for (let x = 0.1 - (seed % 3) * 0.2; x < wide; x += 0.92)
    across.push(
      { rect: [x, high * 0.34, 0.74, high * 0.34], fill: "#22303a" },
      { rect: [x + 0.06, high * 0.38, 0.2, high * 0.12], fill: "#55656c" },
    );
  const poles: Mark[] = [0.62, 1.36].map((x) => ({
    rect: [x + (seed % 2) * 0.18, high * 0.1, 0.03, high * 0.9],
    fill: "#e6e1d2",
  }));
  return [
    { rect: [0, 0, wide, high], fill: "#c9bb98" },
    { rect: [0, 0, wide, high * 0.1], fill: "#fff7e0" },
    ...posters(wide, high * 0.14, seed),
    ...across,
    { rect: [0, high * 0.72, wide, high * 0.28], fill: "#7c1c26" },
    { rect: [0, high * 0.72, wide, 0.03], fill: "#a8343c" },
    ...Array.from({ length: Math.floor(wide / 0.42) }, (_, n): Mark => ({
      rect: [0.4 + n * 0.42, high * 0.74, 0.02, high * 0.26],
      fill: "#5a131b",
    })),
    ...poles,
    ...straps(0.12 + (seed % 4) * 0.03, wide, high * 0.33),
  ];
}

export function cabin(k: Kit, wide: number, high: number, seed: number): Piece {
  const { pane } = railPaints(k);
  const own = k.panel(wide, high, pane);
  const kind = wide > 1 ? seed % 4 : 4 + (seed % 2);
  const [w, h] = wide > 1 ? [1.9, 0.98] : [0.4, 1.02];
  return k.stamp(own, { wide: w, high: h, marks: inside(w, h, kind), fine: FINE });
}
