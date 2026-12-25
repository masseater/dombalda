import { kitOf } from "#/heroes/index.ts";
import type { Scene } from "#/play/index.ts";
import type { Cue } from "#/rules/index.ts";
import { make, yen } from "./make.ts";

type Tone = "plain" | "good" | "bad";

export class Calls {
  readonly root = make("div", "calls");
  readonly feed = make("div", "feed");
  #busy = 0;
  readonly #queue: { text: string; note: string; tone: Tone }[] = [];

  #say(text: string, note: string, tone: Tone): void {
    if (this.#queue.length > 2) this.#queue.shift();
    this.#queue.push({ text, note, tone });
  }

  #slip(text: string, tone: Tone): void {
    const slip = make("div", "slip slip-" + tone, text);
    this.feed.prepend(slip);
    while (this.feed.children.length > 4) this.feed.lastElementChild!.remove();
    window.setTimeout(() => {
      slip.remove();
    }, 6000);
  }

  hear(cue: Cue, scene: Scene): void {
    const heroOf = (id: number) => scene.heroes.find((hero) => hero.id === id);
    const mine = heroOf(scene.you)?.side ?? 0;
    if (cue.kind === "phase") {
      if (cue.phase === "boil") this.#say("いただきます", "鍋を自分の色に染めろ", "plain");
      if (cue.phase === "shime")
        this.#say("シメ", "火力が最大になった。早く煮えて、戻りは遅い", "bad");
    } else if (cue.kind === "done" && cue.to === scene.you) {
      if (cue.done === "prime") this.#say("食べごろ", "必殺技が使える", "good");
      if (cue.done === "over") this.#say("煮すぎ", "受けるダメージが増えた", "bad");
    } else if (cue.kind === "hashi" && cue.stage === "seek") {
      const prey = heroOf(cue.prey);
      if (!prey) return;
      const own = cue.prey === scene.you;
      this.#say(
        own ? "箸があなたをねらっている" : "箸が" + kitOf(prey.hero).name + "をねらっている",
        own ? "もぐれば逃げられる。相手を巻き込んでもいい" : "いちばん高い具がつままれる",
        own ? "bad" : prey.side === mine ? "bad" : "good",
      );
    } else if (cue.kind === "break") {
      const post = scene.posts.find((each) => each.id === cue.to);
      if (post?.post !== "bag") return;
      this.#say(
        post.side === mine ? "巾着が破られた" : "巾着を破った",
        post.side === mine ? "だしの素を守れ" : "相手のだしの素を溶かせる",
        post.side === mine ? "bad" : "good",
      );
    } else if (cue.kind === "fall") {
      const fallen = heroOf(cue.to);
      const by = heroOf(cue.by);
      if (!fallen) return;
      const name = kitOf(fallen.hero).name;
      this.#slip(
        by
          ? kitOf(by.hero).name + " が " + name + " を倒した " + yen(cue.price)
          : name + " が鍋からすくわれた",
        fallen.side === mine ? "bad" : "good",
      );
    }
  }

  draw(now: number): void {
    if (now < this.#busy) return;
    const next = this.#queue.shift();
    if (!next) return;
    this.#busy = now + 1700;
    const strip = make(
      "div",
      "call call-" + next.tone,
      make("b", "call-text", next.text),
      make("span", "call-note", next.note),
    );
    this.root.replaceChildren(strip);
    strip.addEventListener("animationend", () => {
      strip.remove();
    });
  }
}
