import { joined, Piece } from "#/forge/index.ts";
import type { Kit, P2, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { PAPER } from "./livery.ts";
import type { Paints } from "./paints.ts";
import { print, SIDES } from "./parts.ts";

const RIGHT = Math.PI / 180;
const ROUND = 2.15;
const DROP = 3.1;
const SHARE = 20;
const SLANT = 0.9;
const CAP = [76, 62, 48, 33] as const;
const BELT = [33, 20, 7] as const;
const BELLY = [7, -10, -28, -46, -66, -90] as const;
const TELLS = [180, 60, 300] as const;
const TELL = { lat: [40, 50, 60], lon: [30, 15, 0, -15, -30] } as const;
const WEIGHT: Label = print(2.0, 0.8, [
  { text: "6.5t", at: [1.0, 0.43], size: 0.84, fill: PAPER, weight: 900 },
]);

const toward = (lat: number, lon: number): V3 => {
  const [up, round] = [lat * RIGHT, lon * RIGHT];
  return [Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round)];
};
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (way: V3, far: number): V3 => [way[0] * far, way[1] * far, way[2] * far];

const FLATS = [
  [-12, 200, 0.06],
  [-30, 150, 0.1],
  [-4, 95, 0.05],
  [-38, 262, 0.08],
  [-16, 318, 0.09],
  [-34, 30, 0.07],
  [14, 232, 0.035],
].map(([lat = 0, lon = 0, deep = 0]) => ({ out: toward(lat, lon), far: ROUND * (1 - deep) }));

interface Skin {
  out: V3;
  far: number;
  face: V3;
}

function skin(lat: number, lon: number): Skin {
  const out = toward(lat, lon);
  return FLATS.reduce<Skin>(
    (seen, flat) => {
      const facing = dot(out, flat.out);
      const far = facing > 0 ? flat.far / facing : Infinity;
      return far < seen.far ? { out, far, face: flat.out } : seen;
    },
    { out, far: ROUND, face: out },
  );
}

function wrapped(rows: readonly number[], paints: readonly number[], slant = 0): Piece {
  const piece = new Piece();
  const wide = 360 / paints.length;
  paints.forEach((paint, i) => {
    const spots = rows.map((lat, row) =>
      [i, i + 1].map((n) => {
        const { out, far, face } = skin(lat, (n + row * slant) * wide);
        return piece.point(along(out, far), face, paint, row === 0 ? 0.5 : 0.1);
      }),
    );
    spots.slice(1).forEach((under, row) => {
      const [a, b] = spots[row]!;
      const middle = toward((rows[row]! + rows[row + 1]!) / 2, (i + 0.5 + row * slant) * wide);
      piece.quad(a!, b!, under[1]!, under[0]!, middle);
    });
  });
  return piece;
}

function told(k: Kit, turned: number, paint: number): Piece {
  const piece = new Piece();
  const { lat, lon } = TELL;
  const id = k.label(WEIGHT) + 1;
  const spots = lat.map((up, row) =>
    lon.map((side, i) => {
      const { out, far, face } = skin(up, turned + side);
      const spot = piece.point(along(out, far + 0.012), face, paint);
      piece.label[spot] = id;
      piece.uv[spot * 2] = i / (lon.length - 1);
      piece.uv[spot * 2 + 1] = row / (lat.length - 1);
      return spot;
    }),
  );
  spots.slice(1).forEach((upper, row) => {
    upper.slice(1).forEach((spot, i) => {
      const lower = spots[row]!;
      piece.quad(lower[i]!, lower[i + 1]!, spot, upper[i]!, toward(lat[1], turned));
    });
  });
  return piece;
}

function forged(k: Kit, p: Paints): Piece {
  if (k.fine) {
    const all = (paint: number) => Array.from({ length: SHARE }, () => paint);
    const warned = all(p.yellow).map((paint, i) => (i % 2 ? p.rubber : paint));
    return joined(
      wrapped(CAP, all(p.body)),
      wrapped(BELT, warned, SLANT),
      wrapped(BELLY, all(p.forged)),
      ...TELLS.map((turned) => told(k, turned, p.body)),
    );
  }
  const zone = (rows: readonly number[], paint: number) => {
    const profile = rows.map((lat): P2 => {
      const [out, up] = toward(lat, 0);
      return [out * ROUND, up * ROUND];
    });
    return k.turn(profile.toReversed(), paint, { sides: SHARE, smooth: 60 });
  };
  return joined(
    zone([90, 62, 33], p.body),
    zone([33, 7], p.yellow),
    zone([7, -24, -58, -90], p.forged),
  );
}

export function wreckingBall(k: Kit, p: Paints): { chain: Piece; ball: Piece; drop: number } {
  const link = (y: number, turned: number) =>
    k
      .tube(
        Array.from({ length: 7 }, (_, i): V3 => {
          const a = (i / 6) * Math.PI * 2;
          return [Math.cos(a) * 0.2, Math.sin(a) * 0.34, 0];
        }),
        0.08,
        p.cast,
        { sides: 4, caps: false },
      )
      .turn(0, turned, 0)
      .at(0, y, 0);
  const chain = k.fine
    ? joined(...[-0.95, -1.45, -1.95, -2.45].map((y, i) => link(y, i % 2 ? 90 : 0)))
    : k.rod([0, -0.4, 0], [0, -DROP, 0], 0.16, p.cast, 4);
  const collar = k.turn(
    [
      [0.62, ROUND - 0.14],
      [0.5, ROUND + 0.3],
      [0.24, ROUND + 0.44],
      [0, ROUND + 0.44],
    ],
    p.frame,
    { sides: 12 },
  );
  const lamps = SIDES.map((s) =>
    k.block(0.62, 0.34, 0.3, p.lamp, 0, 0).at(0, ROUND + 0.1, s * 0.62),
  );
  const ball = joined(forged(k, p), collar, ...lamps).at(0, 0.3 - DROP - ROUND, 0);
  return { chain, ball, drop: DROP };
}
