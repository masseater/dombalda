import { gap } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import { FLOW_RULE, HASHI_RULE, MARK, SHIRO, TICKS } from "#/rules/index.ts";
import type { Cue } from "#/rules/index.ts";
import { Conductor } from "./conductor.ts";
import type { Mood } from "./conductor.ts";
import { barSecs, Deck } from "./deck.ts";
import { centre, sideOf } from "./feeler.ts";
import type { GrooveId, Pantry } from "./pantry.ts";
import type { Rig } from "./rig.ts";

export type Place = "front" | "gather" | "match" | "receipt";
type Show = "front" | "gather" | "match" | "after";

const BPM = 160;
const FRONT = { groove: "front", bpm: 120, bars: 16 } as const;
const LOOP = 4;
const AHEAD = 0.22;
const SHIME_RATE = 1.125;
const BELL = 3;
const HASHI_NEAR = 21;
const FAR = { top: 0.12, low: 0.5 };
const SPAN = HASHI_RULE.seek + HASHI_RULE.lock;
const REST = HASHI_RULE.snap + HASHI_RULE.lift;

const LOBBY: Mood = { share: 0.5, heat: 0, done: "raw", aku: false, hurry: false };
const STAPLES: readonly GrooveId[] = [
  "kitchen",
  "ready",
  "ours",
  "theirs",
  "brawl0",
  "win",
  "even0",
];
const RESERVES: readonly GrooveId[] = [
  ...(["even2", "push0", "pressed0", "push1", "pressed2", "even1"] as const),
  ...(["push2", "pressed1", "brawl1", "lurk0", "push3"] as const),
];

export class Maestro {
  readonly #rig: Rig;
  readonly #pantry: Pantry;
  readonly #deck: Deck;
  readonly #conductor = new Conductor();
  #show: Show = "front";
  #next = 0;
  #count = 0;
  #rate = 1;
  #floor = "";
  #lid: GrooveId | undefined;
  #mood = LOBBY;
  #halted = 0;
  #begun = false;

  constructor(rig: Rig, pantry: Pantry) {
    this.#rig = rig;
    this.#pantry = pantry;
    this.#deck = new Deck(rig, pantry);
  }

  get score(): string {
    return [this.#show, this.#conductor.family, this.#floor, this.#lid ?? "", this.#rate].join("/");
  }

  #edge(beats: number): number {
    const soon = this.#rig.context.currentTime + 0.05;
    const unit = (barSecs(this.#show === "front" ? FRONT.bpm : BPM, this.#rate) / 4) * beats;
    if (this.#next <= soon) return soon;
    return this.#next - Math.floor((this.#next - soon) / unit) * unit;
  }

  #restart(cut: number, next: number): void {
    this.#deck.clear(cut);
    this.#next = next;
    this.#count = 0;
    this.#floor = "";
    this.#lid = undefined;
    this.#conductor.restart();
  }

  enter(place: Place): void {
    if (place === "receipt" || (place === "front" && this.#show === "after")) {
      if (place === "front") this.#rate = 1;
      return;
    }
    if (place === "gather" || place === "match") {
      this.#pantry.keep(STAPLES);
      this.#pantry.fetch(RESERVES);
    }
    this.#begun = false;
    if (place === "match" || place === this.#show) return;
    const at = this.#edge(2);
    this.#restart(at, at);
    this.#rate = 1;
    this.#show = place;
    this.#rig.veil(false);
  }

  hear(scene: Scene, mood: Mood): void {
    const now = this.#rig.context.currentTime;
    this.#mood = mood;
    if (!this.#begun) this.#begin(scene, now);
    const { me } = scene;
    this.#rig.veil(Boolean(me && (me.hp <= 0 || me.marks & MARK.dive)));
    for (const cue of scene.cues) this.#cue(cue, scene, now);
  }

  #begin(scene: Scene, now: number): void {
    this.#begun = true;
    this.#show = "match";
    this.#rate = scene.flow.phase === "shime" ? SHIME_RATE : 1;
    const wait = scene.flow.phase === "ready" ? FLOW_RULE.ready - scene.tick / TICKS : 0;
    const boil = now + Math.max(0.06, wait);
    this.#restart(now + 0.03, boil);
    if (wait > 0.3)
      this.#deck.play("call", "ready", "all", {
        at: now + 0.04,
        skip: FLOW_RULE.ready - wait + 0.04,
      });
  }

  #cue(cue: Cue, scene: Scene, now: number): void {
    const past = "ago" in cue ? cue.ago / TICKS : 0;
    if (cue.kind === "hashi") this.#hashi(cue, scene, now - past);
    else if (cue.kind === "ladle" && cue.stage === "aim" && now > this.#halted) {
      const at = this.#edge(2);
      this.#restart(at, at);
      this.#conductor.force(cue.side === sideOf(scene) ? "ours" : "theirs", LOOP);
    } else if (cue.kind === "phase" && cue.phase === "shime") {
      const at = this.#edge(1);
      this.#restart(at, at + BELL);
      this.#halted = at + BELL;
      this.#rate = SHIME_RATE;
      this.#deck.play("call", "bell", "all", { at });
    } else if (cue.kind === "phase" && cue.phase === "over") this.#finish(scene);
  }

  #hashi(cue: Extract<Cue, { kind: "hashi" }>, scene: Scene, since: number): void {
    const now = this.#rig.context.currentTime;
    if (cue.stage === "seek") {
      const here = centre(scene);
      const near =
        cue.prey === scene.you ||
        scene.heroes.some(
          (hero) => hero.id === cue.prey && gap(hero.x, hero.z, here.x, here.z) < HASHI_NEAR,
        );
      const snap = since + SPAN;
      if (!near) {
        this.#deck.fade("top", FAR.top);
        this.#deck.fade("low", FAR.low);
        return;
      }
      const at = this.#edge(1);
      this.#restart(at, snap + REST);
      this.#halted = snap + REST;
      this.#deck.play("call", "kizami", "all", { at, skip: Math.max(0, SPAN - (snap - at)) });
    } else if (cue.stage === "away" || cue.stage === "lift") {
      this.#deck.fade("top", 1);
      this.#deck.fade("low", 1);
      if (cue.stage === "away" && now < this.#halted - 0.4) {
        this.#restart(now + 0.05, now + 0.3);
        this.#halted = now + 0.3;
      }
    }
  }

  #finish(scene: Scene): void {
    if (this.#show !== "match") return;
    const { winner } = scene.flow;
    const won = winner === (sideOf(scene) === SHIRO ? "shiro" : "aka");
    const at = this.#edge(1);
    const end = this.#deck.play("call", won ? "win" : "lose", "all", { at: at + 0.3 });
    this.#deck.clear(at, ["low", "top", "floor", "lid"]);
    this.#next = Math.max(end, at) + 1.2;
    this.#count = 0;
    this.#rate = 1;
    this.#show = "after";
    this.#rig.veil(false);
  }

  step(): void {
    const now = this.#rig.context.currentTime;
    if (this.#next < now - 0.3) this.#next = now + 0.06;
    while (this.#next < now + AHEAD) this.#next += this.#bar(this.#next);
  }

  #bar(at: number): number {
    if (this.#show === "front" || this.#show === "after") return this.#idle(at);
    const lobby = this.#show === "gather";
    const mood = lobby ? LOBBY : this.#mood;
    const plan = this.#conductor.next(mood, (id) => this.#pantry.has(id));
    const start = { at, rate: this.#rate };
    if (plan.bar === 0) {
      this.#deck.clear(at, ["low", "top"]);
      this.#deck.play("low", plan.cell, "low", start);
      if (!lobby) this.#deck.play("top", plan.cell, "top", start);
      void this.#pantry.want(plan.cell);
    }
    const bar = this.#count % LOOP;
    const floor = plan.floor.join();
    if (floor !== this.#floor || bar === 0) {
      this.#deck.clear(at, ["floor"]);
      for (const id of plan.floor) this.#deck.play("floor", id, "all", { ...start, bar });
      this.#floor = floor;
    }
    if (plan.lid !== this.#lid || bar === 0) {
      this.#deck.clear(at, ["lid"]);
      if (plan.lid) this.#deck.play("lid", plan.lid, "all", { ...start, bar });
      this.#lid = plan.lid;
    }
    for (const id of this.#conductor.coming(mood)) void this.#pantry.want(id);
    this.#count += 1;
    return barSecs(BPM, this.#rate);
  }

  #idle(at: number): number {
    void this.#pantry.want(FRONT.groove);
    if (!this.#pantry.has(FRONT.groove)) return 0.1;
    if (this.#count % FRONT.bars === 0) this.#deck.play("low", FRONT.groove, "all", { at });
    this.#count += 1;
    return barSecs(FRONT.bpm);
  }
}
