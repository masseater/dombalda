import { hanko, logo, make, tanzaku } from "#/paper/index.ts";
import "./captions.css";

interface Placed {
  at: number;
  until?: number;
  x: number;
  y: number;
  size: number;
  tilt?: number;
}

interface Lamp {
  kind: "lamp";
  steps: readonly { at: number; dark: number }[];
}

export type Caption =
  | (Placed & { kind: "strip"; words: string; note?: string; price?: number })
  | (Placed & { kind: "sign" })
  | (Placed & { kind: "slip"; words: string })
  | (Placed & { kind: "stamp" })
  | Lamp;

interface Rest {
  drop: number;
  tilt: number;
  scale: number;
}

const BEAT = 1 / 12;
const LANDING: readonly Rest[] = [
  { drop: -0.7, tilt: 7, scale: 1.12 },
  { drop: 0.015, tilt: -2.2, scale: 1.05 },
  { drop: -0.006, tilt: 0.8, scale: 0.99 },
  { drop: 0, tilt: 0, scale: 1 },
];
const PRESS: readonly Rest[] = [
  { drop: 0, tilt: 0, scale: 1.7 },
  { drop: 0, tilt: 0, scale: 0.94 },
  { drop: 0, tilt: 0, scale: 1 },
];

function drawn(caption: Exclude<Caption, Lamp>): Element {
  if (caption.kind === "strip") return tanzaku(caption.words, caption.note, caption.price);
  if (caption.kind === "slip") return make("div", "slip", caption.words);
  return caption.kind === "sign" ? logo() : hanko();
}

class Note {
  readonly root: HTMLElement;
  readonly #caption: Exclude<Caption, Lamp>;

  constructor(caption: Exclude<Caption, Lamp>) {
    this.#caption = caption;
    this.root = make("div", `note note-${caption.kind}`, drawn(caption));
    this.root.style.left = `${(caption.x * 100).toString()}%`;
    this.root.style.top = `${(caption.y * 100).toString()}%`;
    this.root.style.fontSize = `${(caption.size * 100).toString()}vh`;
  }

  draw(now: number): void {
    const { at, until = Infinity, tilt = 0, kind } = this.#caption;
    const poses = kind === "stamp" ? PRESS : LANDING;
    const step = Math.floor((now - at) / BEAT + 1 + 1e-6);
    const shown = step >= 0 && now < until;
    this.root.style.visibility = shown ? "visible" : "hidden";
    if (!shown) return;
    const pose = poses[Math.min(step, poses.length - 1)]!;
    this.root.style.transform = [
      "translate(-50%, -50%)",
      `translateY(${(pose.drop * 100).toString()}vh)`,
      `rotate(${(tilt + pose.tilt).toString()}deg)`,
      `scale(${pose.scale.toString()})`,
    ].join(" ");
  }
}

class Shade {
  readonly root = make("div", "shade");
  readonly #steps: Lamp["steps"];

  constructor({ steps }: Lamp) {
    this.#steps = steps;
  }

  draw(now: number): void {
    this.root.style.opacity = (this.#steps.findLast(({ at }) => at <= now)?.dark ?? 0).toString();
  }
}

export class Captions {
  readonly root = make("div", "captions");
  readonly #notes: readonly (Note | Shade)[];

  constructor(captions: readonly Caption[]) {
    this.#notes = captions.map((caption) =>
      caption.kind === "lamp" ? new Shade(caption) : new Note(caption),
    );
    this.root.append(...this.#notes.map(({ root }) => root));
  }

  draw(now: number): void {
    for (const note of this.#notes) note.draw(now);
  }
}
