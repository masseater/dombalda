import { STREETS } from "#/rules/index.ts";
import { fascia, openFace, pipes, vendors } from "./fittings.ts";
import { ART } from "./signs.ts";
import type { Dress, Range, Site, Skin, Volume } from "./site.ts";

export function depot(site: Site): void {
  const { dice, whole } = site;
  const top = site.lot.h;
  const eaves = top - 1.5;
  const tone = dice.pick([0xb9beb9, 0xc9c3b1, 0x8fa19f, 0xa8b0ae, 0xbfb49c, 0x7f9390]);
  const finish = dice.pick(["ribs", "ribs", "board"] as const);
  const wall: Skin = { style: "blank", finish, wall: tone, story: 4 };
  const dock: Skin = {
    ...wall,
    style: "loading",
    trim: dice.pick([0x5f7f86, 0x8d938e, 0x9b5a3a]),
    bay: 6,
    story: 5.2,
  };
  const above: Skin = { ...wall, style: "clerestory", bay: 6, story: eaves - 5.2 };
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(whole, face);
    const busy = face === 0 || (face === 2 && openFace(site, 2));
    site.wall(flank, [0, 5.2], busy ? dock : { ...wall, style: "few", bay: 7, story: 5.2 });
    site.wall(flank, [5.2, eaves], above);
    pipes(site, flank, eaves, 3, 0xa3a7a2);
  }
  const roof: Skin = {
    style: "flat",
    finish: "pleat",
    wall: dice.pick([0x9fa8a6, 0x7f918f, 0xa9a392, 0x6f8a92]),
    bay: 20,
    story: 20,
  };
  const { u, o } = whole;
  const lip = 0.7;
  const steep = (top - eaves) / (site.deep / 2);
  const low = eaves - lip * steep;
  const [a, b] = [u[0] - 0.3, u[1] + 0.3];
  site.slope(
    [site.spot(a, low, o[1] + lip), site.spot(b, low, o[1] + lip), site.spot(a, top, 0)],
    [0, 0],
    roof,
  );
  site.slope(
    [site.spot(b, low, o[0] - lip), site.spot(a, low, o[0] - lip), site.spot(b, top, 0)],
    [0, 0],
    roof,
  );
  const edge: Dress = { look: "metal", color: 0x8f9592 };
  for (const way of [1, -1] as const) {
    const out = way * (site.deep / 2 + lip);
    site.beam(site.spot(a, low - 0.1, out), site.spot(b, low - 0.1, out), [0.35, 0.2], edge);
    for (const end of [a, b])
      site.beam(site.spot(end, low - 0.05, out), site.spot(end, top - 0.05, 0), [0.4, 0.08], edge);
  }
  for (const face of [1, 3] as const) {
    const flank = site.flank(whole, face);
    const at = (x: number, y: number) => site.from(flank, x, y, 0);
    site.slope(
      [at(0, eaves), at(flank.wide, eaves), at(0, top)],
      [flank.wide / 2, flank.wide / 2],
      wall,
    );
  }
  site.beam(site.spot(a, top + 0.1, 0), site.spot(b, top + 0.1, 0), [0.3, 1], edge);
  const count = Math.round(site.wide / 5.5);
  for (let n = 0; n < count; n++)
    site.prop("vent", site.spot(u[0] + ((n + 0.5) * site.wide) / count, top + 0.15, 0), {
      size: 1.7,
    });
  for (let n = 0; n < count; n++)
    for (const way of [1, -1] as const) {
      const mid = site.spot(
        u[0] + ((n + 0.5) * site.wide) / count,
        eaves + (top - eaves) * 0.5 + 0.08,
        way * site.deep * 0.25,
      );
      const high = site.spot(
        u[0] + ((n + 0.5) * site.wide) / count,
        eaves + (top - eaves) * 0.82 + 0.08,
        way * site.deep * 0.09,
      );
      site.beam(mid, high, [0.1, 1.1], { look: "frost", color: 0xc5cec9 });
    }
  const flank = site.flank(whole, 0);
  site.box(
    flank,
    { x: [0.6, flank.wide - 0.6], y: [5.25, 5.45], out: [0, 2.8] },
    { look: "ribbed", color: 0x9aa19e },
  );
  site.box(
    flank,
    { x: [0, flank.wide], y: [0, 0.9], out: [0, 0.35] },
    { look: "stripe", color: 0xe0b01c },
  );
  const wide = Math.min(17, flank.wide * 0.58);
  const high = Math.min(eaves - 6, wide / 4.5);
  if (high > 1.2)
    site.sign(
      flank,
      { x: [1.2, 1.2 + high * 4.5], y: [eaves - 0.3 - high, eaves - 0.3], out: [0.02, 0.08] },
      ART.word[site.lot.id % 5]!,
      0,
    );
  for (let n = 0; n < 4; n++) {
    const x = dice.between(2, flank.wide - 4);
    const tall = dice.between(0.9, 2.3);
    site.box(
      flank,
      { x: [x, x + dice.between(1.1, 2.4)], y: [0, tall], out: [0.8, 2] },
      { look: "wood", color: dice.pick([0x9a7a52, 0x4f6f86, 0x8a6a48]) },
    );
  }
}

export function gas(site: Site): void {
  const { whole } = site;
  site.prop("gas", site.spot(0, 0, 0));
  site.block(
    { u: [-10.6, 10.6], o: [-10.6, 10.6], y: [0, 0.35] },
    { look: "plain", color: 0xa8a499 },
  );
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(whole, face);
    site.box(
      flank,
      { x: [0, flank.wide], y: [0, 0.5], out: [-0.2, 0] },
      { look: "block", color: 0x9f9b90 },
    );
    site.box(
      flank,
      { x: [0, flank.wide], y: [0.5, 2.3], out: [-0.14, -0.08] },
      { look: "bars", color: 0x6f7d74 },
    );
    site.sign(flank, { x: [3, 4.4], y: [0.7, 2.1], out: [-0.06, 0] }, ART.poster[1]!, 0);
  }
}

const crossed = (x: number): boolean =>
  STREETS.x.some((street) => Math.abs(Math.abs(x) - street) < STREETS.half + 0.7);

export function rail(site: Site): void {
  const { dice, lot } = site;
  const grey = dice.pick([0xa7a398, 0xb0aca1, 0x9d998f]);
  const half = lot.w / 2;
  const run: Volume = { u: [-half, half], o: [-4.5, 4.5], y: [0, 9.5] };
  const concrete: Dress = { look: "slab", color: grey };
  const flank = site.flank(run, 0);
  const across = (out: Range): Range => [out[0] - 4.5, out[1] - 4.5];
  site.box(flank, { x: [0, lot.w], y: [8.25, 8.75], out: across([-4.5, 4.5]) }, concrete);
  for (const at of [-2.6, 2.6])
    site.box(flank, { x: [0, lot.w], y: [7.3, 8.25], out: across([at - 0.4, at + 0.4]) }, concrete);
  for (const at of [-4.5, 4.32]) {
    site.box(
      flank,
      { x: [0, lot.w], y: [8.2, 9.75], out: across([at, at + 0.18]) },
      { look: "plain", color: grey },
    );
    for (let x = 0; x < lot.w; x += 2.75)
      site.box(
        flank,
        { x: [x, x + 0.16], y: [7.9, 9.7], out: across([at - 0.08, at + 0.26]) },
        { look: "plain", color: grey },
      );
  }
  for (const u of [-8.25, -2.75, 2.75, 8.25]) {
    if (crossed(lot.x + u)) {
      site.box(
        flank,
        { x: [u + half - 2.75, u + half + 2.75], y: [6.6, 8.25], out: across([-3.4, 3.4]) },
        { look: "metal", color: 0x5f7f78 },
      );
      continue;
    }
    for (const o of [-2.6, 2.6])
      site.box(
        flank,
        { x: [u + half - 0.45, u + half + 0.45], y: [0, 7.3], out: across([o - 0.45, o + 0.45]) },
        concrete,
      );
    site.box(
      flank,
      { x: [u + half - 0.4, u + half + 0.4], y: [6.9, 8.25], out: across([-3.7, 3.7]) },
      concrete,
    );
  }
  site.box(
    flank,
    { x: [0, lot.w], y: [8.7, 9], out: across([-3.9, 3.9]) },
    { look: "gravel", color: 0x7d766b },
  );
  for (const track of [-1.9, 1.9])
    for (const rails of [-0.55, 0.55])
      site.box(
        flank,
        { x: [0, lot.w], y: [9, 9.16], out: across([track + rails - 0.04, track + rails + 0.04]) },
        { look: "metal", color: 0x8c7566 },
      );
  const station = Math.abs(lot.x) < 46;
  if (station) {
    for (const o of [-4.2, 4.2])
      site.box(
        flank,
        { x: [0, lot.w], y: [9.6, 10.5], out: across([o - 0.9, o + 0.9]) },
        { look: "plain", color: 0xb9b5aa },
      );
    site.box(
      flank,
      { x: [0, lot.w], y: [14.4, 14.62], out: across([-6, 6]) },
      { look: "ribbed", color: 0x8fa29c },
    );
    for (const u of [2.75, 8.25, 13.75, 19.25])
      for (const o of [-4.6, 4.6]) {
        site.box(
          flank,
          { x: [u - 0.12, u + 0.12], y: [10.5, 14.4], out: across([o - 0.12, o + 0.12]) },
          { look: "metal", color: 0x5f7f78 },
        );
        site.box(
          flank,
          { x: [u - 0.1, u + 0.1], y: [14, 14.4], out: across([o - 1.3, o + 1.3]) },
          { look: "metal", color: 0x5f7f78 },
        );
      }
    for (const face of [0, 2] as const) {
      const own = site.flank(run, face);
      site.sign(
        own,
        { x: [lot.w / 2 - 3.4, lot.w / 2 + 3.4], y: [10.7, 12.2], out: [0.9, 1.05] },
        ART.word[5]!,
        1.6,
      );
    }
  } else site.prop("wire", site.spot(0, 9, 0));
  for (const o of [-1.9, 1.9])
    site.box(
      flank,
      { x: [0, lot.w], y: [14.1, 14.15], out: across([o - 0.025, o + 0.025]) },
      { look: "metal", color: 0x33302c },
    );
  const clear = [-9, 0, 9].every((u) => !crossed(lot.x + u));
  if (!clear) return;
  if (station || site.chance(0.55)) {
    const room: Volume = { u: [-half + 0.4, half - 0.4], o: [-3.6, 3.6], y: [0, 4.3] };
    for (const face of [0, 2] as const) {
      const own = site.flank(room, face);
      site.wall(own, room.y, {
        style: site.chance(0.7) ? "shopfront" : "shutter",
        finish: "plate",
        wall: 0x8f8b80,
        trim: 0x5a6f76,
        bay: 5.3,
        story: 4.3,
      });
      for (let n = 0; n < 4; n++)
        if (site.chance(0.85)) fascia(site, own, 3.2, 0.8, [n * 5.3 + 0.15, n * 5.3 + 5.1]);
      if (site.chance(0.5)) vendors(site, own, 0.6, 2);
      site.box(
        own,
        { x: [0, own.wide], y: [4.3, 4.6], out: [-0.5, 0.3] },
        { look: "metal", color: 0x8d9290 },
      );
    }
    for (const face of [1, 3] as const)
      site.wall(site.flank(room, face), room.y, { style: "blank", finish: "concrete", wall: grey });
  } else {
    for (const o of [-3.9, 3.9])
      site.box(
        flank,
        { x: [0.5, lot.w - 0.5], y: [0, 1.9], out: across([o - 0.03, o + 0.03]) },
        { look: "bars", color: 0x6f7d74 },
      );
    for (let n = 0; n < 5; n++)
      site.prop("bike", site.spot(dice.between(-9, 9), 0, dice.between(-2, 2)), {
        turn: dice.between(1.2, 1.9),
      });
  }
}
