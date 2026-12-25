import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { railPaints } from "./rail-paints.ts";

function hooded(k: Kit, radius: number): Piece {
  const p = railPaints(k);
  const lens: readonly P2[] = [
    [radius, 0],
    [radius * 0.8, 0.1],
    [0, 0.16],
  ];
  const hood: readonly P2[] = [
    [radius + 0.05, 0],
    [radius + 0.09, 0.62],
    [radius + 0.03, 0.62],
    [radius, 0],
  ];
  return joined(
    k.turn(lens, p.lamp, { sides: 12 }),
    k.fine && k.turn(hood, p.trim, { sides: 12, arc: 210 }).turn(0, -105, 0),
  ).turn(0, 0, -90);
}

export function tailLamp(k: Kit): Piece {
  const p = railPaints(k);
  return joined(
    k.block(0.22, 0.62, 1.3, p.trim, 0, 0),
    hooded(k, 0.24).flip("x").at(-0.1, 0, 0.32),
    hooded(k, 0.24).flip("x").at(-0.1, 0, -0.32),
  );
}

export function crossing(k: Kit): Piece {
  const p = railPaints(k);
  if (!k.fine)
    return joined(
      ...[-48, 48].map((turn) =>
        k.block(0.12, 5.2, 0.56, p.mark, 0, 0).turn(turn, 0, 0).at(0.16, 2.6, 0),
      ),
      k.block(0.24, 4.6, 0.26, p.second, 0, 0).at(0, 2.1, 0),
      k.block(0.3, 0.8, 2.7, p.lamp, 0, 0).at(0, 0.66, 0),
    );
  const arm = (turn: number) => {
    const long = 5.2;
    const bands = Array.from({ length: 7 }, (_, n) =>
      k
        .block(0.12, long / 7 - 0.01, 0.56, n % 2 ? p.trim : p.mark, 0, 0)
        .at(0, ((n + 0.5) / 7 - 0.5) * long, 0),
    );
    return joined(...bands).turn(turn, 0, 0);
  };
  const ring: V3[] = [];
  for (let n = 0; n <= 4; n++) ring.push([0, -0.35, (n / 4 - 0.5) * 2.2]);
  return joined(
    joined(arm(48), arm(-48).at(0.06, 0, 0)).at(0.16, 2.6, 0),
    k.rod([0, -0.2, 0], [0, 4.4, 0], 0.13, p.second, 8),
    k.fine && k.tube(ring, 0.06, p.frame, { sides: 6 }).at(0, 1.0, 0),
    k.block(0.2, 0.9, 0.9, p.trim, 0.04).at(0.02, 0.66, 0.95),
    k.block(0.2, 0.9, 0.9, p.trim, 0.04).at(0.02, 0.66, -0.95),
    hooded(k, 0.36).at(0.13, 0.66, 0.95),
    hooded(k, 0.36).at(0.13, 0.66, -0.95),
    hooded(k, 0.36).flip("x").at(-0.09, 0.66, 0.95),
    hooded(k, 0.36).flip("x").at(-0.09, 0.66, -0.95),
  );
}

export function signal(k: Kit, lamps: number): Piece {
  const p = railPaints(k);
  const high = lamps * 0.72 + 0.4;
  if (!k.fine)
    return joined(
      k.block(0.26, 2.6, 0.26, p.frame, 0, 0).at(0, -1.4, 0),
      k.block(0.3, high, 1, p.trim, 0, 0),
      k
        .panel(0.4, high - 0.4, p.lamp)
        .turn(0, 90, 0)
        .at(0.17, 0, 0),
    );
  const back: P2[] = [];
  for (let n = 0; n <= 8; n++) {
    const a = (n / 8) * Math.PI;
    back.push([Math.cos(a) * 0.55, high / 2 - 0.5 + Math.sin(a) * 0.55]);
  }
  for (let n = 0; n <= 8; n++) {
    const a = Math.PI + (n / 8) * Math.PI;
    back.push([Math.cos(a) * 0.55, -high / 2 + 0.5 + Math.sin(a) * 0.55]);
  }
  const spots = Array.from({ length: lamps }, (_, n) => (n - (lamps - 1) / 2) * 0.72);
  return joined(
    k.rod([0, -2.6, 0], [0, 0, 0], 0.13, p.frame, 8),
    k.prism(back, 0.1, p.trim, { bevel: 0.02, wear: 0 }).turn(0, 90, 0).at(0.1, 0, 0),
    k.block(0.36, high - 0.5, 0.5, p.trim, 0.04).at(-0.1, 0, 0),
    ...spots.map((y) => hooded(k, 0.24).at(0.16, y, 0)),
  );
}

export function nameBoard(
  k: Kit,
  name: string,
  kana: string,
  beside: readonly [string, string],
): Piece {
  const p = railPaints(k);
  const [wide, high] = [4.4, 1.5];
  if (!k.fine) return k.block(wide, high, 0.24, p.second, 0, 0);
  const face = k.plate({
    wide,
    high,
    marks: [
      { rect: [0, 0, wide, high], fill: "#f6f4ec" },
      { rect: [0, 1.02, wide, 0.16], fill: "#1f6a57" },
      { rect: [1.92, 1.02, 0.56, 0.16], fill: "#c8452c" },
      { text: name, at: [wide / 2, 0.5], size: 0.62, fill: "#17191b", weight: 900 },
      { text: kana, at: [wide / 2, 0.88], size: 0.17, fill: "#17191b" },
      { text: beside[0], at: [0.62, 1.32], size: 0.2, fill: "#17191b" },
      { text: beside[1], at: [wide - 0.62, 1.32], size: 0.2, fill: "#17191b" },
    ],
  });
  return joined(
    face.copy().at(0, 0, 0.13),
    face.copy().turn(0, 180, 0).at(0, 0, -0.13),
    k.block(wide + 0.16, high + 0.16, 0.22, p.trim, 0.03),
    ...[-1.5, 1.5].map((x) => k.rod([x, -1.9, 0], [x, 0.9, 0], 0.11, p.frame, 8)),
  );
}

export function gantry(k: Kit): Piece {
  const p = railPaints(k);
  if (!k.fine)
    return joined(
      k.block(0.5, 6.4, 0.5, p.frame, 0, 0).at(0, 3.2, 0),
      k.block(3.4, 0.2, 0.2, p.tread, 0, 0).at(-1.7, 5.9, 0),
    );
  const shed = (at: V3, turn: number) => {
    const line: P2[] = [[0.06, 0]];
    for (let n = 0; n < 4; n++) line.push([0.18, 0.08 + n * 0.14], [0.08, 0.14 + n * 0.14]);
    line.push([0.06, 0.66], [0, 0.66]);
    return k
      .turn(line, p.insulator, { sides: 10, smooth: 8 })
      .turn(0, 0, turn)
      .at(...at);
  };
  return joined(
    k.lattice([0, 0, 0], [0, 6.4, 0], 0.7, 0.7, p.frame, { bays: 6, chord: 0.11, brace: 0.07 }),
    k.rod([0, 5.7, 0], [-3.4, 6.3, 0], 0.08, p.tread, 8),
    k.rod([0, 4.5, 0], [-3.0, 6.1, 0], 0.07, p.tread, 8),
    k.rod([-3.4, 6.3, 0], [-3.9, 5.4, 0], 0.05, p.tread, 6),
    k.fine && shed([-0.6, 5.76, 0], 80),
    k.fine && shed([-0.6, 4.8, 0], 62),
    k.fine && k.cable([-3.7, 5.5, 0], [-6.4, 3.4, 1.2], 0.5, 0.05, p.copper),
  );
}
