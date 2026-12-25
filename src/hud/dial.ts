import { drawing, label, make, mark, wear, write } from "#/paper/index.ts";
import { doneOf, DONENESS } from "#/rules/index.ts";
import type { Done } from "#/rules/index.ts";

const FROM = 135;
const SWEEP = 270;
const STEP = 3;

export const STATES: Record<Done, string> = {
  raw: "生",
  warm: "煮え",
  prime: "食べごろ",
  over: "煮すぎ",
};

function turnOf(done: number): number {
  return FROM + (done / DONENESS.most) * SWEEP;
}

function at(turn: number, far: number): string {
  const angle = (turn * Math.PI) / 180;
  return `${(60 + Math.cos(angle) * far).toFixed(2)} ${(60 + Math.sin(angle) * far).toFixed(2)}`;
}

function band(from: number, to: number, name: string): string {
  const [a, b] = [turnOf(from), turnOf(to)];
  const large = b - a > 180 ? 1 : 0;
  return `<path class="${name}" d="M${at(a, 48)}A48 48 0 ${large} 1 ${at(b, 48)}"/>`;
}

const FACE = [
  '<circle class="dial-rim" cx="60" cy="60" r="59"/>',
  '<circle class="dial-paper" cx="60" cy="60" r="56.5"/>',
  band(0, DONENESS.warm, "band-raw"),
  band(DONENESS.warm, DONENESS.prime, "band-warm"),
  band(DONENESS.prime, DONENESS.over, "band-prime"),
  band(DONENESS.prime, DONENESS.over, "band-stripes"),
  band(DONENESS.over, DONENESS.most, "band-over"),
  '<circle class="dial-plate" cx="60" cy="60" r="37"/>',
  '<circle class="dial-well" cx="60" cy="60" r="32"/>',
  '<path class="dial-glint" d="M37 45 50 33"/>',
  '<g class="dial-hand"><path d="M100 60 119 51.5V68.5Z"/></g>',
].join("");

export class Dial {
  readonly root = make("div", "dial", drawing("0 0 120 120", "dial-face", FACE));
  readonly #hand = this.root.querySelector<SVGGElement>(".dial-hand")!;
  readonly #glyph = make("b", "glyph");
  readonly #key = make("kbd", "key");
  readonly #state = make("b", "dial-state");

  constructor() {
    this.root.append(this.#glyph, this.#key, this.#state);
  }

  draw(done: number, glyph: string, key: string, acting: boolean): void {
    const state = doneOf(done);
    const turn = Math.round(turnOf(done) / STEP) * STEP;
    wear(this.#hand, "transform", `rotate(${turn}deg)`);
    write(this.#glyph, glyph);
    write(this.#key, key);
    write(this.#state, STATES[state]);
    label(this.root, "done", state);
    mark(this.root, "acting", acting);
  }
}
