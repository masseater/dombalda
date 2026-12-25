import { make, sign } from "#/paper/index.ts";
import type { Faces, Sign } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA } from "#/rules/index.ts";
import type { Cue, Side } from "#/rules/index.ts";
import type { Mood } from "./feed.ts";
import type { Learned } from "./learned.ts";

const LASTS = 2600;
const LESSONS = 2;

interface Strip {
  mood: Mood | "own" | "won" | "lost";
  text: string;
  signs: readonly Sign[];
  face?: HTMLImageElement;
}

export class Strips {
  readonly root = make("div", "strips");
  readonly #faces: Faces;
  readonly #learned: Learned;
  readonly #queue: Strip[] = [];
  #until = 0;

  constructor(faces: Faces, learned: Learned) {
    this.#faces = faces;
    this.#learned = learned;
    this.root.setAttribute("role", "status");
  }

  #hang(
    mood: Strip["mood"],
    text: string,
    signs: readonly Sign[] = [],
    face?: HTMLImageElement,
  ): void {
    if (this.#queue.length > 1) this.#queue.shift();
    this.#queue.push({ mood, text, signs, ...(face ? { face } : {}) });
  }

  #teach(id: string, mood: Mood, text: string): void {
    if (this.#learned.times(id) >= LESSONS) return;
    this.#learned.add(id);
    this.#hang(mood, text);
  }

  #end({ flow: { winner } }: Scene, mine: Side): void {
    this.#queue.length = 0;
    this.#until = 0;
    const won = winner === (mine === AKA ? "aka" : "shiro");
    this.#hang(won ? "won" : "lost", winner === "draw" ? "引き分け" : won ? "勝ち" : "負け");
  }

  hear(cue: Cue, scene: Scene, mine: Side): void {
    if (cue.kind === "phase") {
      if (cue.phase === "boil") this.#hang("plain", "鍋を自分の色に染めろ");
      if (cue.phase === "shime") this.#hang("bad", "シメ", ["shime"]);
      if (cue.phase === "over") this.#end(scene, mine);
    } else if (cue.kind === "done" && cue.to === scene.you) {
      if (cue.done === "prime") this.#teach("prime", "good", "煮えたら食べごろ");
      if (cue.done === "over") this.#teach("over", "bad", "煮すぎるともろくなる");
    } else if (cue.kind === "hashi" && cue.stage === "seek") {
      const prey = scene.heroes.find((hero) => hero.id === cue.prey);
      if (!prey) return;
      const face = make("img", "strip-face");
      face.alt = "";
      this.#faces.show(face, prey.hero, prey.side);
      this.#hang(
        prey.id === scene.you ? "own" : prey.side === mine ? "bad" : "good",
        "ねらわれた",
        ["hashi"],
        face,
      );
    } else if (cue.kind === "break") {
      const post = scene.posts.find((each) => each.id === cue.to);
      if (post?.post === "bag")
        this.#hang(post.side === mine ? "bad" : "good", "もち巾着", ["bag"]);
    } else if (cue.kind === "flip")
      this.#hang(cue.side === mine ? "good" : "bad", "なると", ["naruto"]);
    else if (cue.kind === "aku" && cue.risen) this.#hang("plain", "灰汁", ["aku"]);
    else if (cue.kind === "ladle" && cue.stage === "aim")
      this.#hang(cue.side === mine ? "good" : "bad", "おたま", ["ladle"]);
  }

  count(left: number): void {
    this.#queue.length = 0;
    this.#until = 0;
    this.root.replaceChildren(
      ...(left > 0 ? [make("div", "strip strip-count", make("b", "", left.toString()))] : []),
    );
  }

  draw(now: number): void {
    if (now < this.#until) return;
    const next = this.#queue.shift();
    if (!next) {
      if (this.#until > 0) this.root.replaceChildren();
      this.#until = 0;
      return;
    }
    this.#until = next.mood === "won" || next.mood === "lost" ? Infinity : now + LASTS;
    this.root.replaceChildren(
      make(
        "div",
        "strip strip-" + next.mood,
        ...next.signs.map((name) => sign(name)),
        ...(next.face ? [next.face] : []),
        make("b", "", next.text),
      ),
    );
  }
}
