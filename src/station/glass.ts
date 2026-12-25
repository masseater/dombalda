import { Fit } from "#/frames/index.ts";
import { keep, recalled } from "#/kept/index.ts";
import type { Stage } from "#/stage/index.ts";

const FINEST = 1440;
const KEPT = "fit";

export class Glass {
  readonly #stage: Stage;
  readonly #fit = new Fit(Number(recalled(KEPT) ?? 0));

  constructor(stage: Stage) {
    this.#stage = stage;
    addEventListener("resize", this.sized);
    this.sized();
  }

  get tall(): boolean {
    return window.innerWidth < window.innerHeight * 0.9;
  }

  readonly sized = (): void => {
    const [wide, high] = [window.innerWidth, window.innerHeight];
    const ratio = Math.min(devicePixelRatio, Math.max(1, FINEST / high));
    this.#stage.size(wide, high, ratio, this.#fit.scale(wide * high * ratio * ratio));
  };

  feed(gap: number, work: number): void {
    if (this.#fit.feed(gap, work)) this.sized();
  }

  keep(): void {
    keep(KEPT, String(this.#fit.kept));
  }
}
