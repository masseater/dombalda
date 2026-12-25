import { make, write } from "#/paper/index.ts";
import { qr } from "./qr.ts";
import { copier, first, sheet, vend } from "./sheet.ts";

interface Clerk {
  open: () => Promise<string>;
  link: (code: string) => string;
  close: () => void;
  rename: (name: string) => void;
}

const NAME = 8;

export class Invite {
  readonly root: HTMLElement;
  readonly #clerk: Clerk;
  readonly #code = make("output", "ticket-code");
  readonly #picture = make("div", "ticket-qr");
  readonly #foot = make("div", "rack foot");
  readonly #close: HTMLButtonElement;

  constructor(clerk: Clerk, name: string) {
    this.#clerk = clerk;
    this.#close = vend("", "閉じる", clerk.close, "back");
    const card = make("input", "code ticket-name");
    card.maxLength = NAME;
    card.placeholder = "名前";
    card.setAttribute("aria-label", "名前");
    card.autocomplete = "off";
    card.spellcheck = false;
    card.value = name;
    card.addEventListener("change", () => {
      clerk.rename(card.value.trim());
    });
    this.root = sheet(
      "ticket",
      make("h2", "", "合言葉"),
      this.#code,
      this.#picture,
      card,
      this.#foot,
    );
    void this.#open();
  }

  async #open(): Promise<void> {
    this.#foot.replaceChildren(this.#close);
    write(this.#code, "・・・・・");
    this.root.dataset["state"] = "calling";
    try {
      const code = await this.#clerk.open();
      this.#print(code, this.#clerk.link(code));
    } catch {
      this.root.dataset["state"] = "failed";
      write(this.#code, "つながらない");
      const again = vend("vend-go", "かけ直す", () => {
        void this.#open();
      });
      this.#foot.prepend(first(again));
    }
  }

  #print(code: string, url: string): void {
    this.root.dataset["state"] = "open";
    write(this.#code, code);
    this.#picture.replaceChildren(qr(url));
    const shared = "share" in navigator;
    this.#foot.prepend(copier(shared ? "" : "vend-go", url));
    if (!shared) return;
    this.#foot.prepend(
      vend("vend-go", "送る", () => {
        navigator.share({ title: "DOMBALDA", text: "合言葉 " + code, url }).catch(() => {});
      }),
    );
  }
}
