import { SHOUTS } from "#/controls/index.ts";
import type { Hand, Pilot } from "#/controls/index.ts";
import { clamp } from "#/math.ts";
import { Faces, label, make, mark, wear, write } from "#/paper/index.ts";
import type { Lag, Scene } from "#/play/index.ts";
import { AKA, doneOf, TICKS } from "#/rules/index.ts";
import { Chart } from "./chart.ts";
import { Fallen } from "./fallen.ts";
import { Feed } from "./feed.ts";
import type { Mood } from "./feed.ts";
import { Hints } from "./hints.ts";
import type { Part } from "./hints.ts";
import { Learned } from "./learned.ts";
import { Offers } from "./offers.ts";
import { Overlay } from "./overlay.ts";
import { Rail } from "./rail.ts";
import { around } from "./shore.ts";
import type { Box, Lens, Shore } from "./shore.ts";
import { Strips } from "./strips.ts";
import { Tray } from "./tray.ts";
import { wet } from "./words.ts";
import "./hud.css";

export type Helm = Pick<Pilot, "touch" | "device" | "pick">;

type Shape = "wide" | "tall" | "low";

const CHART: Record<Shape, number> = { wide: 172, tall: 106, low: 98 };
const SQUAT = 1.9;
const NOWHERE: Box = { left: 0, top: 0, right: 0, bottom: 0 };
const SLOW = 160;

function shapeOf(width: number, height: number): Shape {
  return width / height < 0.9 ? "tall" : height < 520 ? "low" : "wide";
}

function unitOf(shape: Shape, width: number, height: number): number {
  if (shape === "tall") return clamp(Math.min(width / 390, height / 700), 0.86, 1.6);
  if (shape === "low") return clamp(height / 390, 0.88, 1.2);
  return clamp(Math.min(width / 1280, height / 720) ** 0.9, 0.85, 2);
}

export class Hud {
  readonly root = make("div", "hud");
  readonly #helm: Helm;
  readonly #overlay: Overlay;
  readonly #rail: Rail;
  readonly #chart: Chart;
  readonly #tray: Tray;
  readonly #feed: Feed;
  readonly #strips: Strips;
  readonly #fallen: Fallen;
  readonly #offers: Offers;
  readonly #hints: Hints;
  readonly #brim = make("div", "brim");
  readonly #link = make("div", "link");
  readonly #spots = new Map<Part, { x: number; y: number }>();
  #size = { width: 1, height: 1 };
  #unit = 1;
  #water: Shore = { ...NOWHERE, right: 1, bottom: 1, eave: NOWHERE, nooks: [] };
  #laid = "";

  constructor(helm: Helm, faces = new Faces()) {
    this.#helm = helm;
    const learned = new Learned();
    this.#overlay = new Overlay(faces);
    this.#rail = new Rail(faces);
    this.#chart = new Chart(faces);
    this.#tray = new Tray(helm.touch.buttons);
    this.#feed = new Feed(faces);
    this.#strips = new Strips(faces, learned);
    this.#fallen = new Fallen(faces);
    this.#offers = new Offers((choice) => {
      helm.pick(choice);
    });
    this.#hints = new Hints(learned, (part) => this.#spots.get(part));
    wet();
    this.root.append(
      this.#overlay.root,
      this.#brim,
      helm.touch.root,
      this.#rail.root,
      this.#chart.root,
      this.#tray.root,
      this.#feed.root,
      this.#strips.root,
      this.#fallen.root,
      this.#offers.root,
      this.#hints.root,
      this.#link,
    );
  }

  fit(width: number, height: number, ratio: number): void {
    const shape = shapeOf(width, height);
    const unit = unitOf(shape, width, height);
    this.#size = { width, height };
    this.#unit = unit;
    this.#laid = "";
    label(this.root, "shape", shape);
    mark(this.root, "squat", shape === "tall" && height < width * SQUAT);
    wear(this.root, "--u", unit.toFixed(3) + "px");
    this.#overlay.fit(width, height, ratio, unit);
    this.#chart.fit(Math.round(CHART[shape] * unit), ratio);
    this.#hints.fit();
  }

  prefer(hand: Hand, dish: number): void {
    label(this.root, "hand", hand);
    wear(this.root, "--dish", dish.toString());
    this.#laid = "";
  }

  #lay(device: string, own: boolean): void {
    const laid = device + own.toString();
    if (laid === this.#laid) return;
    this.#laid = laid;
    label(this.root, "device", device);
    mark(this.root, "watching", !own);
    mark(this.root, "down", false);
    const from = this.root.getBoundingClientRect();
    const boxOf = (element: Element): Box => {
      const box = element.getBoundingClientRect();
      return {
        left: box.left - from.left,
        top: box.top - from.top,
        right: box.right - from.left,
        bottom: box.bottom - from.top,
      };
    };
    const { width, height } = this.#size;
    const { bell, buttons, stick } = this.#helm.touch;
    const keep = 30 * this.#unit;
    const touched = device === "touch";
    this.#spots.clear();
    for (const [slot, element] of touched ? buttons : this.#tray.tickets)
      this.#stand(slot, boxOf(element));
    if (touched) this.#stand("stick", boxOf(stick));
    else this.#stand("base", boxOf(this.#tray.root));
    const eave = boxOf(this.#rail.root);
    const chart = boxOf(this.#chart.root);
    const shape = shapeOf(width, height);
    this.#water = {
      eave,
      left: keep,
      top: (shape === "tall" ? chart : eave).bottom + keep,
      right: width - keep,
      bottom: touched && width < height ? boxOf(stick).top : height - keep,
      nooks: [
        chart,
        ...(shape === "wide"
          ? [{ left: width - 150 * this.#unit, top: 0, right: width, bottom: 200 * this.#unit }]
          : []),
        ...(touched
          ? [around([...buttons.values()].map(boxOf)), boxOf(bell)]
          : [boxOf(this.#tray.root)]),
      ],
    };
  }

  #stand(part: Part, box: Box): void {
    this.#spots.set(part, { x: (box.left + box.right) / 2, y: box.top });
  }

  tell(mood: Mood, ...inner: (Node | string)[]): void {
    this.#feed.print(mood, ...inner);
  }

  count(left: number): void {
    this.#strips.count(left);
  }

  link(on: boolean): void {
    mark(this.#link, "lost", !on);
    write(this.#link, on ? "" : "つなぎ直し中");
  }

  draw(scene: Scene, lens: Lens, now: number, lag?: Lag): void {
    const clock = scene.tick / TICKS;
    const device = this.#helm.device;
    const mine = scene.heroes.find((hero) => hero.id === scene.you)?.side ?? AKA;
    for (const cue of scene.cues) {
      this.#overlay.hear(cue, scene, clock, mine);
      this.#feed.hear(cue, scene, mine);
      this.#strips.hear(cue, scene, mine);
      this.#fallen.hear(cue, scene);
      if (cue.kind === "call") this.#chart.hear(cue, clock, SHOUTS[cue.call].glyph);
    }
    this.#rail.draw(scene, mine);
    const { me } = scene;
    if (me) this.#tray.draw(scene, device);
    this.#lay(device, me !== undefined);
    mark(this.root, "down", me !== undefined && me.out > 0);
    const over = scene.flow.phase === "over";
    mark(this.root, "over", over);
    if (!over) this.#overlay.draw(scene, lens, this.#water, clock, mine);
    this.#chart.draw(scene, lens.turn, mine, clock);
    this.#strips.draw(now);
    this.#fallen.draw(scene);
    this.#offers.draw(scene, device);
    this.#hints.draw(scene, lens, this.#water, device, clock);
    label(this.#brim, "done", me && me.out <= 0 && !over ? doneOf(me.done) : "raw");
    if (this.#link.classList.contains("lost")) return;
    write(this.#link, lag && lag.ping > SLOW ? Math.round(lag.ping).toString() + "ms" : "");
  }

  close(): void {
    this.root.remove();
  }
}
