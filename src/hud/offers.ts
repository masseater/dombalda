import type { Device } from "#/controls/index.ts";
import { spiceOf } from "#/heroes/index.ts";
import { button, drawing, make, mark, saucer } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";

const CROSS = "M8.5 1.5h7v7h7v7h-7v7h-7v-7h-7v-7h7Z";
const WAYS = [-90, 0, 90] as const;

function keyOf(device: Device, at: number): Element {
  return device === "pad"
    ? drawing(
        "0 0 24 24",
        "key-cross",
        `<path d="${CROSS}"/><path class="key-way" transform="rotate(${WAYS[at]!} 12 12)" d="M12 2.6 15 8.4H9Z"/>`,
      )
    : make("kbd", "key", device === "desk" ? (at + 1).toString() : "");
}

export class Offers {
  readonly root = make("div", "offers");
  readonly #pick: (choice: number) => void;
  #printed = "";

  constructor(pick: (choice: number) => void) {
    this.#pick = pick;
  }

  draw({ me, flow }: Scene, device: Device): void {
    const offered =
      me && me.offer1 !== "none" && flow.phase !== "over" ? [me.offer1, me.offer2, me.offer3] : [];
    const printed = offered.length > 0 ? [device, ...offered].join() : "";
    if (printed === this.#printed) return;
    this.#printed = printed;
    mark(this.root, "shown", printed !== "");
    this.root.replaceChildren(
      ...offered.map((spice, at) => {
        const { name, note } = spiceOf(spice);
        return button(
          "offer",
          () => {
            this.#pick(at + 1);
          },
          saucer(spice),
          make("b", "offer-name", name),
          make("span", "offer-note", note),
          keyOf(device, at),
        );
      }),
    );
  }
}
