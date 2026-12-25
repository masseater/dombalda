export type Trio = readonly [number, number, number];
type Span = readonly [number, number];

export interface Law {
  lift: number;
  weigh: number;
  curl: number;
  cool: number;
  chill: number;
  thin: number;
  fade: number;
  drag: number;
  bleed: number;
  shut: boolean;
}

export interface Gaze {
  thick: number;
  shade: number;
  spread: number;
  tilt: number;
  flat: number;
  fire: number;
  scope: Span;
  side: number;
  heart: Span;
  slow: number;
}

export interface Book {
  shape: Trio;
  wide: number;
  root: number;
  seed: number;
  law: Law;
  gaze: Gaze;
}

export const FRAMES = 64;

export const BOOKS = {
  burst: {
    shape: [1, 1, 1],
    wide: 60,
    root: 0.46,
    seed: 5,
    law: {
      lift: 0.018,
      weigh: 0.0006,
      curl: 0.14,
      cool: 0.012,
      chill: 0.008,
      thin: 0.0022,
      fade: 0.99,
      drag: 0.014,
      bleed: 0.03,
      shut: false,
    },
    gaze: {
      thick: 0.6,
      shade: 0.85,
      spread: 0.07,
      tilt: 0,
      flat: 1,
      fire: 0,
      scope: [0.45, 0.94],
      side: 0.54,
      heart: [0.46, 0.485],
      slow: 13,
    },
  },
  gust: {
    shape: [1, 0.5, 1],
    wide: 96,
    root: 0,
    seed: 23,
    law: {
      lift: 0.01,
      weigh: 0.0014,
      curl: 0.14,
      cool: 0.014,
      chill: 0.008,
      thin: 0.0022,
      fade: 0.99,
      drag: 0.012,
      bleed: 0.03,
      shut: true,
    },
    gaze: {
      thick: 0.55,
      shade: 0.85,
      spread: 0.07,
      tilt: 0.28,
      flat: 2.4,
      fire: 0,
      scope: [0.36, 0.97],
      side: 0.4825,
      heart: [0.045, 0.135],
      slow: 20,
    },
  },
  blast: {
    shape: [1, 1, 1],
    wide: 66,
    root: 0.4,
    seed: 11,
    law: {
      lift: 0.03,
      weigh: 0.0012,
      curl: 0.13,
      cool: 0.026,
      chill: 0.0088,
      thin: 0.0011,
      fade: 0.995,
      drag: 0.018,
      bleed: 0.03,
      shut: false,
    },
    gaze: {
      thick: 0.8,
      shade: 0.6,
      spread: 0.07,
      tilt: 0,
      flat: 1,
      fire: 0.35,
      scope: [0.49, 0.97],
      side: 0.545,
      heart: [0.38, 0.55],
      slow: 24,
    },
  },
} satisfies Record<string, Book>;

export type BookName = keyof typeof BOOKS;

export interface Pose {
  scope: number;
  heart: number;
  raised: number;
}

export function poseAt(name: BookName, frame: number): Pose {
  const { shape, root, gaze }: Book = BOOKS[name];
  const grown = 1 - Math.exp(-frame / gaze.slow);
  const at = ([from, to]: Span): number => from + (to - from) * grown;
  const heart = at(gaze.heart);
  return { scope: at(gaze.scope), heart, raised: (heart - root) * 2 * shape[1] };
}
