const PAGE = document.documentElement;
const FALL = 380;
const FLICKER = [90, 60, 130, 50];

function pause(wait: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, wait);
  });
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");

export class Noren {
  #fallen = Promise.resolve();

  async light(): Promise<void> {
    if (!calm.matches)
      for (const wait of FLICKER) {
        PAGE.toggleAttribute("data-lit");
        await pause(wait);
      }
    PAGE.dataset["lit"] = "";
  }

  drop(): Promise<void> {
    if (!("noren" in PAGE.dataset)) return this.#fallen;
    delete PAGE.dataset["noren"];
    this.#fallen = pause(calm.matches ? 0 : FALL);
    return this.#fallen;
  }

  lift(to: "up" | "away"): void {
    PAGE.dataset["noren"] = to;
  }
}
