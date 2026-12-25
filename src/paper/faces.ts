import type { HeroId, Side } from "#/rules/index.ts";

export type Portrait = (hero: HeroId, side: Side) => Promise<string>;

export class Faces {
  readonly #take: Portrait | undefined;
  readonly #kept = new Map<string, HTMLImageElement>();

  constructor(take?: Portrait) {
    this.#take = take;
  }

  of(hero: HeroId, side: Side): HTMLImageElement {
    const key = hero + side.toString();
    const kept = this.#kept.get(key);
    if (kept) return kept;
    const image = new Image();
    this.#kept.set(key, image);
    this.show(image, hero, side);
    return image;
  }

  show(image: HTMLImageElement, hero: HeroId, side: Side): void {
    const key = hero + side.toString();
    if (image.dataset["face"] === key) return;
    image.dataset["face"] = key;
    void this.#take?.(hero, side).then((source) => {
      if (image.dataset["face"] === key) image.src = source;
    });
  }
}
