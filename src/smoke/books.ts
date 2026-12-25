export type Trio = readonly [number, number, number];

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
  zoom: number;
  heart: Trio;
  tilt: number;
  flat: number;
  fire: number;
}

export interface Book {
  shape: Trio;
  seed: number;
  steps: (frame: number) => number;
  law: Law;
  gaze: Gaze;
}

export const DOMAIN = 96;
export const FRAMES = 64;

export const BOOKS = {
  burst: {
    shape: [1, 1, 1],
    seed: 5,
    steps: (k) => (k < 16 ? 1 : 2),
    law: {
      lift: 0.012,
      weigh: 0.0006,
      curl: 0.14,
      cool: 0.01,
      chill: 0.004,
      thin: 0.0012,
      fade: 0.994,
      drag: 0.014,
      bleed: 0.03,
      shut: false,
    },
    gaze: {
      thick: 0.6,
      shade: 0.85,
      spread: 0.07,
      zoom: 1.2,
      heart: [0.5, 0.5, 0.5],
      tilt: 0,
      flat: 1,
      fire: 0,
    },
  },
  gust: {
    shape: [1, 0.5, 1],
    seed: 23,
    steps: (k) => (k < 18 ? 1 : 2),
    law: {
      lift: 0.01,
      weigh: 0.0012,
      curl: 0.14,
      cool: 0.01,
      chill: 0.004,
      thin: 0.0012,
      fade: 0.994,
      drag: 0.012,
      bleed: 0.03,
      shut: true,
    },
    gaze: {
      thick: 0.55,
      shade: 0.85,
      spread: 0.07,
      zoom: 1,
      heart: [0.5, 0.31, 0.5],
      tilt: 0.28,
      flat: 1.6,
      fire: 0,
    },
  },
  blast: {
    shape: [1, 1, 1],
    seed: 11,
    steps: (k) => (k < 16 ? 1 : 2),
    law: {
      lift: 0.022,
      weigh: 0.002,
      curl: 0.07,
      cool: 0.016,
      chill: 0.0052,
      thin: 0.0004,
      fade: 0.9985,
      drag: 0.03,
      bleed: 0.035,
      shut: false,
    },
    gaze: {
      thick: 0.8,
      shade: 0.24,
      spread: 0.1,
      zoom: 1.24,
      heart: [0.5, 0.47, 0.5],
      tilt: 0,
      flat: 1,
      fire: 0.35,
    },
  },
} satisfies Record<string, Book>;

export type BookName = keyof typeof BOOKS;
