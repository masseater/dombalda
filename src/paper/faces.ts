import type { HeroId, Side } from "#/rules/index.ts";
import { tone } from "./tone.ts";

export type Portrait = (hero: HeroId, side: Side) => Promise<string>;

function emptyPlate(): string {
  const plate = `<circle cx="12" cy="13.4" r="7.7" fill="${tone("edge")}"/>`;
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24">${plate}</svg>`,
    )
  );
}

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
    if (!image.hasAttribute("src")) image.src = emptyPlate();
    void this.#take?.(hero, side).then((source) => {
      if (image.dataset["face"] === key) image.src = source;
    });
  }
}
