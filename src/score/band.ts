import { blank, Choice, gainOf, loudness, Sampled, samples, Stack } from "#/studio/index.ts";
import type { LineId, Player, Strip, Voicing } from "#/studio/index.ts";

const BARS = "Idiophones/Struck Idiophones";
const SKINS = "Membranophones/Struck Membranophones";
const PIPES = "Aerophones/Edge-blown Aerophones";
const GIANT = "VSCO 1 Percussion/drums/other/ethnic/giant";

export type Room = "hall" | "kitchen";

interface Seat {
  voice: () => Player;
  span?: readonly [low: number, high: number];
  strip: Strip;
  room: Room;
  send: number;
}

const vsco = (folder: string, more: Partial<Voicing> = {}) =>
  new Sampled({ from: "vsco", folder, ...more } as Voicing);
const vcsl = (folder: string, more: Partial<Voicing> = {}) =>
  new Sampled({ from: "vcsl", folder, ...more } as Voicing);

const skin = (shift: number, ring: number) =>
  vsco(`${GIANT}/hand`, { like: /hit_ff?_/, shift, ring, out: ring, width: 0.3 });

const shouted = (jar: LineId) =>
  new Sampled({ jar, at: [0.22], ring: 1, out: 0.1, punch: 0.06, width: 0 });

const cutLow = (hz: number) => ({ kind: "high", hz }) as const;
const lift = (hz: number, db: number, q = 0.9) => ({ kind: "bell", hz, db, q }) as const;
const airy = (hz: number, db: number) => ({ kind: "highShelf", hz, db }) as const;

export const BAND = {
  xylo: {
    voice: () => vcsl(`${BARS}/Xylophone/Hard Mallets`, { bar: true, ring: 0.5, out: 0.2 }),
    span: [67, 108],
    strip: { db: -4, pan: 0.22, bands: [cutLow(300), lift(3400, -1.5)] },
    room: "hall",
    send: -13,
  },
  marimba: {
    voice: () => vcsl(`${BARS}/Marimba`, { bar: true, ring: 0.7, out: 0.3 }),
    span: [41, 96],
    strip: { db: -1, pan: -0.2, bands: [cutLow(90), lift(300, -2)] },
    room: "hall",
    send: -13,
  },
  glock: {
    voice: () => vcsl(`${BARS}/Glockenspiel`, { bar: true, ring: 1.1, out: 0.6 }),
    span: [79, 108],
    strip: { db: -7, pan: 0.35, bands: [cutLow(600)] },
    room: "hall",
    send: -9,
  },
  chimes: {
    voice: () => vcsl(`${BARS}/Hand Chimes`, { bar: true, ring: 1.2, out: 0.6 }),
    span: [60, 96],
    strip: { db: -6, pan: -0.3, bands: [cutLow(300)] },
    room: "hall",
    send: -9,
  },
  tubular: {
    voice: () => vcsl(`${BARS}/Tubular Bells 1`, { ring: 3, out: 1.2 }),
    span: [58, 77],
    strip: { db: -5, pan: 0.1, bands: [cutLow(150)] },
    room: "hall",
    send: -8,
  },
  bowl: {
    voice: () =>
      new Sampled({ jar: "bowl", at: [0.24], pitch: 98, bar: true, ring: 0.4, out: 0.2 }),
    span: [82, 103],
    strip: { db: -6, pan: 0.42, bands: [cutLow(500), lift(2500, 2)] },
    room: "kitchen",
    send: -12,
  },
  piccolo: {
    voice: () => vsco("Woodwinds/Piccolo/Stac", { out: 0.05 }),
    span: [79, 105],
    strip: { db: -3, pan: -0.28, bands: [cutLow(500), lift(3500, -2)] },
    room: "hall",
    send: -10,
  },
  flute: {
    voice: () => vsco("Woodwinds/Flute/stac", { out: 0.06 }),
    span: [69, 96],
    strip: { db: -4, pan: -0.32, bands: [cutLow(300)] },
    room: "hall",
    send: -10,
  },
  oboe: {
    voice: () => vsco("Woodwinds/Oboe/Stacc", { out: 0.06 }),
    span: [58, 89],
    strip: { db: -3, pan: 0.12, bands: [cutLow(250), lift(1200, 1.5)] },
    room: "hall",
    send: -11,
  },
  clarinet: {
    voice: () => vsco("Woodwinds/Clarinet/stac", { out: 0.06 }),
    span: [50, 89],
    strip: { db: -2, pan: -0.18, bands: [cutLow(200)] },
    room: "hall",
    send: -11,
  },
  bassoon: {
    voice: () => vsco("Woodwinds/Bassoon/stac", { out: 0.06 }),
    span: [34, 72],
    strip: { db: -3, pan: 0.2, bands: [cutLow(70), lift(900, 1.5)] },
    room: "hall",
    send: -12,
  },
  recorder: {
    voice: () => vcsl(`${PIPES}/Baroque Soprano Recorder/Staccato`, { out: 0.05 }),
    span: [72, 94],
    strip: { db: -5, pan: -0.12, bands: [cutLow(400)] },
    room: "kitchen",
    send: -10,
  },
  ocarina: {
    voice: () => vcsl(`${PIPES}/Ocarina, Small/Staccato`, { out: 0.05 }),
    span: [81, 96],
    strip: { db: -7, pan: 0.25, bands: [cutLow(400)] },
    room: "kitchen",
    send: -10,
  },
  trumpet: {
    voice: () => vsco("Brass/Trumpet/stac", { out: 0.06 }),
    span: [53, 84],
    strip: { db: -1, pan: 0.16, bands: [cutLow(180), lift(2600, 1.5)] },
    room: "hall",
    send: -10,
  },
  trumpetLong: {
    voice: () => vsco("Brass/Trumpet/sus", { out: 0.12, punch: 0.012 }),
    span: [53, 84],
    strip: { db: -4, pan: 0.16, bands: [cutLow(180)] },
    room: "hall",
    send: -9,
  },
  muted: {
    voice: () => vsco("Brass/Trumpet/straightM-sus", { out: 0.05, punch: 0.01 }),
    span: [58, 84],
    strip: { db: -3, pan: 0.3, bands: [cutLow(350), lift(1800, 2)] },
    room: "hall",
    send: -12,
  },
  horn: {
    voice: () => vsco("Brass/F Horn/stac", { out: 0.08 }),
    span: [33, 77],
    strip: { db: -2, pan: -0.22, bands: [cutLow(110)] },
    room: "hall",
    send: -9,
  },
  hornLong: {
    voice: () => vsco("Brass/F Horn/sus", { out: 0.16, punch: 0.02 }),
    span: [33, 77],
    strip: { db: -3, pan: -0.22, bands: [cutLow(110)] },
    room: "hall",
    send: -8,
  },
  bone: {
    voice: () => vsco("Brass/Tenor Trombone/stac", { out: 0.07 }),
    span: [34, 65],
    strip: { db: -1, pan: 0.28, bands: [cutLow(80), lift(1500, 1.5)] },
    room: "hall",
    send: -10,
  },
  boneLong: {
    voice: () => vsco("Brass/Tenor Trombone/sus", { out: 0.12, punch: 0.015 }),
    span: [34, 65],
    strip: { db: -2, pan: 0.28, bands: [cutLow(80), lift(1500, 1.5)] },
    room: "hall",
    send: -9,
  },
  boneFall: {
    voice: () => vsco("Brass/OldTrombone/Fall", { ring: 0.8, out: 0.1 }),
    span: [43, 59],
    strip: { db: -3, pan: 0.25, bands: [cutLow(80)] },
    room: "hall",
    send: -10,
  },
  tuba: {
    voice: () => vsco("Brass/Tuba/stac", { out: 0.08, width: 0.2 }),
    span: [34, 62],
    strip: { db: 0, pan: 0.05, bands: [cutLow(32), lift(120, -1), lift(700, 2)] },
    room: "hall",
    send: -15,
  },
  violins: {
    voice: () => vsco("Strings/Violin Section/Spic", { out: 0.09, width: 0.8 }),
    span: [55, 86],
    strip: { db: -3, pan: -0.4, bands: [cutLow(220)] },
    room: "hall",
    send: -10,
  },
  violinsPluck: {
    voice: () => vsco("Strings/Violin Section/Pizz", { out: 0.15, ring: 0.35, width: 0.8 }),
    span: [55, 86],
    strip: { db: -3, pan: -0.36, bands: [cutLow(200)] },
    room: "hall",
    send: -10,
  },
  violinsShake: {
    voice: () => vsco("Strings/Violin Section/Trem", { out: 0.18, punch: 0.03, width: 0.9 }),
    span: [55, 86],
    strip: { db: 0, pan: -0.35, bands: [cutLow(220)] },
    room: "hall",
    send: -9,
  },
  violinsLong: {
    voice: () => vsco("Strings/Violin Section/susVib", { out: 0.16, punch: 0.03, width: 0.9 }),
    span: [55, 86],
    strip: { db: -4, pan: -0.35, bands: [cutLow(220)] },
    room: "hall",
    send: -9,
  },
  violas: {
    voice: () => vsco("Strings/Viola Section/spic", { out: 0.09, width: 0.8 }),
    span: [48, 84],
    strip: { db: -4, pan: 0.2, bands: [cutLow(150)] },
    room: "hall",
    send: -11,
  },
  violasPluck: {
    voice: () => vsco("Strings/Viola Section/pizz", { out: 0.15, ring: 0.35, width: 0.8 }),
    span: [48, 84],
    strip: { db: -3, pan: 0.2, bands: [cutLow(150)] },
    room: "hall",
    send: -11,
  },
  cellos: {
    voice: () => vsco("Strings/Cello Section/spic", { out: 0.1, width: 0.7 }),
    span: [36, 77],
    strip: { db: -3, pan: 0.36, bands: [cutLow(65)] },
    room: "hall",
    send: -12,
  },
  cellosPluck: {
    voice: () => vsco("Strings/Cello Section/pizzT", { out: 0.18, ring: 0.45, width: 0.7 }),
    span: [36, 77],
    strip: { db: -3, pan: 0.34, bands: [cutLow(65)] },
    room: "hall",
    send: -12,
  },
  cellosShake: {
    voice: () => vsco("Strings/Cello Section/trem", { out: 0.2, punch: 0.03, width: 0.9 }),
    span: [36, 77],
    strip: { db: 1, pan: 0.3, bands: [cutLow(65)] },
    room: "hall",
    send: -10,
  },
  cellosLong: {
    voice: () => vsco("Strings/Cello Section/susvib", { out: 0.18, punch: 0.03, width: 0.9 }),
    span: [36, 77],
    strip: { db: -6, pan: 0.3, bands: [cutLow(65)] },
    room: "hall",
    send: -10,
  },
  bass: {
    voice: () => vsco("Strings/Solo Contrabass/Pizz", { out: 0.12, ring: 0.28, width: 0.1 }),
    span: [28, 59],
    strip: { db: -1, bands: [cutLow(34), lift(90, 1.5), lift(1100, 3)] },
    room: "hall",
    send: -20,
  },
  bassBow: {
    voice: () => vsco("Strings/Solo Contrabass/Spic", { out: 0.12, width: 0.1 }),
    span: [28, 59],
    strip: { db: -3, bands: [cutLow(34), lift(700, 2)] },
    room: "hall",
    send: -18,
  },
  shamisen: {
    voice: () =>
      new Stack([
        {
          player: vcsl("Chordophones/Composite Chordophones/Strumstick/Finger", {
            ring: 0.22,
            out: 0.16,
            punch: 0.001,
            width: 0.3,
          }),
        },
        { player: skin(9, 0.05), db: -9 },
      ]),
    span: [50, 84],
    strip: { db: -6, pan: -0.14, bands: [cutLow(200), lift(1700, 3), airy(5000, 3)] },
    room: "kitchen",
    send: -13,
  },
  conch: {
    voice: () => new Sampled({ jar: "conch", at: [0.13], pitch: 64, out: 0.25, punch: 0.05 }),
    span: [52, 72],
    strip: { db: -4, pan: -0.1, bands: [cutLow(140), lift(700, 2)] },
    room: "hall",
    send: -6,
  },
  snare: {
    voice: () =>
      vcsl(`${SKINS}/Legacy Snares/drum3_marching`, {
        like: /snare3_(f|fff|mp|p|pp)_/,
        ring: 0.2,
        out: 0.16,
      }),
    strip: { db: -4, pan: 0.08, bands: [cutLow(140), lift(4500, 2.5)] },
    room: "hall",
    send: -13,
  },
  bassDrum: {
    voice: () => vcsl(`${SKINS}/Bass Drum 2`, { like: /hit/, ring: 0.16, out: 0.5, width: 0.2 }),
    strip: { db: -1, bands: [cutLow(30), lift(60, 1)] },
    room: "hall",
    send: -17,
  },
  clash: {
    voice: () =>
      new Stack([
        {
          player: vcsl(`${BARS}/Clash Cymbals 1`, { like: /short/, ring: 0.16, out: 0.3 }),
          late: -0.006,
        },
      ]),
    strip: { db: -6, pan: -0.15, bands: [cutLow(350)] },
    room: "hall",
    send: -13,
  },
  crash: {
    voice: () => vcsl(`${BARS}/Clash Cymbals 1`, { like: /(ff|mf)\d/, ring: 1.2, out: 1.6 }),
    strip: { db: -5, pan: -0.12, bands: [cutLow(250)] },
    room: "hall",
    send: -12,
  },
  gong: {
    voice: () => vcsl(`${BARS}/Gong 1`, { like: /gong_f/, ring: 2.5, out: 2.5 }),
    strip: { db: 4, bands: [cutLow(40)] },
    room: "hall",
    send: -14,
  },
  taiko: {
    voice: () => vsco(`${GIANT}/sticks`, { ring: 0.3, out: 0.3, width: 0.5 }),
    strip: { db: -2, pan: -0.08, bands: [cutLow(45), lift(115, -1.5), lift(2500, 2.5)] },
    room: "hall",
    send: -11,
  },
  odaiko: {
    voice: () =>
      new Stack([
        { player: vsco(`${GIANT}/mallet`, { shift: -6, ring: 0.5, out: 0.6, width: 0.4 }) },
        {
          player: vcsl(`${SKINS}/Bass Drum 2`, { like: /hit/, ring: 0.5, out: 0.9, width: 0.2 }),
          db: -2,
        },
      ]),
    strip: { db: 2, bands: [cutLow(30), lift(55, 1)] },
    room: "hall",
    send: -9,
  },
  tight: {
    voice: () => skin(8, 0.1),
    strip: { db: -5, pan: 0.18, bands: [cutLow(180), lift(900, 2), airy(4000, 4)] },
    room: "hall",
    send: -12,
  },
  rim: {
    voice: () => vsco(GIANT, { like: /rimshot/, ring: 0.08, out: 0.08 }),
    strip: { db: -2, pan: 0.22, bands: [cutLow(300)] },
    room: "hall",
    send: -12,
  },
  kane: {
    voice: () => vcsl(`${BARS}/Hand Bells, Nepalese`, { like: /HB_2/, ring: 0.1, out: 0.12 }),
    strip: { db: -9, pan: 0.3, bands: [cutLow(700)] },
    room: "hall",
    send: -13,
  },
  clapper: {
    voice: () =>
      new Stack([
        { player: new Sampled({ jar: "clapper", at: [0.03, 1.13, 2.26], ring: 0.2, out: 0.2 }) },
        { player: vcsl(`${BARS}/Claves`, { like: /v3/, ring: 0.1, out: 0.1 }), db: -3 },
      ]),
    strip: { db: 0, bands: [cutLow(400), lift(2200, 2)] },
    room: "hall",
    send: -8,
  },
  chop: {
    voice: () =>
      new Stack([
        { player: new Sampled({ jar: "chop", at: [0.06], ring: 0.09, out: 0.09 }) },
        {
          player: vcsl(`${BARS}/Woodblock`, { like: /click3|click_f/, ring: 0.05, out: 0.05 }),
          db: -9,
        },
      ]),
    strip: { db: -7, pan: -0.3, bands: [cutLow(90), lift(3500, 2)] },
    room: "kitchen",
    send: -14,
  },
  sticks: {
    voice: () =>
      new Sampled({
        jar: "sticks",
        at: [0.31, 0.47, 0.63, 0.78, 2.13, 2.3, 2.46, 2.62, 4.42, 6.37],
        ring: 0.06,
        out: 0.06,
      }),
    strip: { db: -6, pan: 0.34, bands: [cutLow(500)] },
    room: "kitchen",
    send: -14,
  },
  lid: {
    voice: () => new Sampled({ jar: "lids", at: [0.05, 3.13], ring: 0.22, out: 0.35 }),
    strip: { db: -7, pan: -0.34, bands: [cutLow(350)] },
    room: "kitchen",
    send: -13,
  },
  tick: {
    voice: () => new Sampled({ jar: "wok", at: [0.53], ring: 0.03, out: 0.06, shift: 3 }),
    strip: { db: -7, pan: 0.28, bands: [cutLow(900)] },
    room: "kitchen",
    send: -14,
  },
  plate: {
    voice: () => new Sampled({ jar: "plate", at: [0.24], ring: 0.12, out: 0.12 }),
    strip: { db: -7, pan: 0.4, bands: [cutLow(300)] },
    room: "kitchen",
    send: -13,
  },
  clap: {
    voice: () => vcsl(`${BARS}/Claps`, { like: /Clap_rr/, ring: 0.1, out: 0.1 }),
    strip: { db: -3, pan: 0.05, bands: [cutLow(250)] },
    room: "hall",
    send: -11,
  },
  slap: {
    voice: () => vcsl(`${BARS}/Slapstick`, { like: /slapstick_rr/, ring: 0.1, out: 0.1 }),
    strip: { db: -4, pan: -0.05, bands: [cutLow(300)] },
    room: "hall",
    send: -11,
  },
  tambourine: {
    voice: () => vcsl(`${BARS}/Tambourine 1`, { like: /Hit/, ring: 0.1, out: 0.12 }),
    strip: { db: -9, pan: 0.36, bands: [cutLow(1500)] },
    room: "hall",
    send: -13,
  },
  triangle: {
    voice: () => vcsl(`${BARS}/Triangles/Legacy/1`, { like: /muted/, ring: 0.3, out: 0.4 }),
    strip: { db: -6, pan: 0.4, bands: [cutLow(2000)] },
    room: "hall",
    send: -11,
  },
  whistle: {
    voice: () => vcsl(`${PIPES}/Ball Whistle`, { like: /Short/, ring: 0.3, out: 0.1 }),
    strip: { db: -8, pan: -0.25, bands: [cutLow(1200)] },
    room: "hall",
    send: -10,
  },
  ratchet: {
    voice: () => vcsl(`${BARS}/Ratchet`, { like: /Fast/, out: 0.08 }),
    strip: { db: -10, pan: 0.3, bands: [cutLow(800)] },
    room: "kitchen",
    send: -13,
  },
  vibraslap: {
    voice: () => vcsl(`${BARS}/Vibraslap/Legacy`, { ring: 1, out: 0.6 }),
    strip: { db: -2, pan: -0.3, bands: [cutLow(500)] },
    room: "hall",
    send: -12,
  },
  counterBell: {
    voice: () => new Sampled({ jar: "counterBell", at: [0.02], ring: 2.5, out: 2 }),
    strip: { db: -6, pan: 0.05, bands: [cutLow(700)] },
    room: "hall",
    send: -10,
  },
  doorBell: {
    voice: () => new Sampled({ jar: "doorBell", at: [0.32], ring: 0.7, out: 0.5 }),
    strip: { db: -8, pan: -0.2, bands: [cutLow(700)] },
    room: "kitchen",
    send: -10,
  },
  register: {
    voice: () => new Sampled({ jar: "register", at: [0.09], ring: 1.2, out: 0.8 }),
    strip: { db: -5, bands: [cutLow(200)] },
    room: "kitchen",
    send: -13,
  },
  sear: {
    voice: () => new Sampled({ jar: "sear", at: [0.03], ring: 0.5, out: 0.2 }),
    strip: { db: -10, bands: [cutLow(1200)] },
    room: "kitchen",
    send: -16,
  },
  call: {
    voice: () => new Choice([shouted("sayDye"), shouted("sayBoil"), shouted("sayHunted")]),
    strip: {
      db: 17,
      bands: [cutLow(110)],
      squeeze: { over: -34, ratio: 4, attack: 0.003, release: 0.07, knee: 8 },
      drive: 1.2,
    },
    room: "kitchen",
    send: -30,
  },
  tubeTick: {
    voice: () =>
      new Stack([
        { player: new Sampled({ jar: "tubeTick", at: [2.91, 2.44, 3.5], ring: 0.05, out: 0.05 }) },
        {
          player: new Sampled({ jar: "tubeStart", at: [0.25, 0.32, 0.4], ring: 0.03, out: 0.04 }),
          db: -4,
        },
      ]),
    strip: { db: -4, pan: 0.12, bands: [cutLow(400)] },
    room: "kitchen",
    send: -12,
  },
  tubeLit: {
    voice: () => new Sampled({ jar: "tubeStart", at: [0.915], ring: 0.35, out: 0.4 }),
    strip: { db: -2, bands: [cutLow(90)] },
    room: "kitchen",
    send: -12,
  },
  tubeHum: {
    voice: () => new Sampled({ jar: "tubeHum", at: [3.4], shift: -0.4, out: 0.012 }),
    strip: { db: -21, bands: [cutLow(90)] },
    room: "kitchen",
    send: -16,
  },
  lightSwitch: {
    voice: () => new Sampled({ jar: "lightSwitch", at: [0.135], ring: 0.08, out: 0.1 }),
    strip: { db: -11, bands: [cutLow(200)] },
    room: "kitchen",
    send: -10,
  },
} satisfies Record<string, Seat>;

export type Name = keyof typeof BAND;

const players = new Map<Name, { player: Player; trim: number }>();

export function dismiss(): void {
  players.clear();
}

export function seatOf(name: Name): Seat {
  return BAND[name];
}

export function called(name: Name): { player: Player; trim: number } {
  const known = players.get(name);
  if (known) return known;
  const { voice, span } = seatOf(name);
  const player = voice();
  const wave = blank(samples(2));
  for (let step = 0; step < 8; step++) {
    const pitch = span ? span[0] + ((span[1] - span[0]) * (step + 0.5)) / 8 : 0;
    player.play(wave, { at: step * 0.1875, secs: 0.17, pitch: Math.round(pitch), force: 0.8 }, 1);
  }
  const made = { player, trim: gainOf(-20 - loudness(wave)) };
  players.set(name, made);
  return made;
}
