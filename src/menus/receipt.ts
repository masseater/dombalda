import { kitOf } from "#/heroes/index.ts";
import { make, yen } from "#/hud/index.ts";
import type { Scene } from "#/play/index.ts";
import "./menus.css";

function line(name: string, value: string): HTMLElement {
  return make("div", "receipt-line", make("span", "", name), make("span", "", value));
}

export class Receipt {
  readonly root = make("div", "receipt-wrap");

  constructor(scene: Scene, again: () => void, leave: () => void) {
    const { flow } = scene;
    const side = scene.heroes.find((hero) => hero.id === scene.you)?.side ?? 0;
    const won = flow.winner === (side === 0 ? "aka" : "shiro");
    const share = side === 0 ? flow.share : 1 - flow.share;
    const secs = Math.floor(flow.clock);
    const more = make("button", "vend vend-small", make("b", "vend-name", "もう一杯"));
    more.addEventListener("click", again);
    const out = make("button", "vend vend-small", make("b", "vend-name", "店を出る"));
    out.addEventListener("click", leave);
    this.root.append(
      make(
        "div",
        "receipt",
        make("p", "receipt-shop", "DOMBALDA"),
        make("h2", "", flow.winner === "draw" ? "引き分け" : won ? "ごちそうさま" : "食べられた"),
        make("p", "receipt-result", flow.winner === "draw" ? "" : won ? "勝ち" : "負け"),
        line("試合の長さ", Math.floor(secs / 60).toString() + "分" + (secs % 60).toString() + "秒"),
        line("だしの色", Math.round(share * 100).toString() + "%"),
        ...scene.heroes.map((hero) =>
          line(
            (hero.side === 0 ? "紅 " : "白 ") +
              kitOf(hero.hero).name +
              (hero.id === scene.you ? "（あなた）" : ""),
            hero.kills.toString() + "倒 " + hero.deaths.toString() + "敗 " + yen(hero.price),
          ),
        ),
        make("div", "receipt-foot", more, out),
      ),
    );
  }
}
