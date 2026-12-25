import { clamp, TAU } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import { inked, make, tone, yen } from "#/paper/index.ts";
import type { Faces, Sign } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import { doneOf, DONENESS, MARK, NOBODY, TICKS } from "#/rules/index.ts";
import type { Cue, Done, HeroState, MobState, PostState } from "#/rules/index.ts";
import { STATES } from "./dial.ts";
import { shore } from "./shore.ts";
import type { Box, Lens, Shore } from "./shore.ts";
import { aside, laneFor, Tally } from "./tally.ts";
import type { Blow } from "./tally.ts";

const TOP = { bag: 5.2, core: 5.2, naruto: 3.2 } as const;
const FLAG = 1.3;
const WARNED = 1.6;
const NEAR = 26;
const LANE = 6;
const BURST = { wide: 29, high: 21 };

interface Laid {
  mood: Blow["mood"];
  big: boolean;
  text: string;
  x: number;
  y: number;
  lean: number;
  pop: number;
}

interface Alarm {
  hero: number;
  glyph: string;
  until: number;
}

export class Overlay {
  readonly root = make("canvas", "overlay");
  readonly #pen = this.root.getContext("2d")!;
  readonly #faces: Faces;
  readonly #shown = new Map<number, number>();
  readonly #ripe = new Map<number, { done: Done; since: number }>();
  #size = { width: 1, height: 1 };
  #unit = 1;
  #eave: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  readonly #tally = new Tally();
  #alarms: Alarm[] = [];

  constructor(faces: Faces) {
    this.#faces = faces;
  }

  fit(width: number, height: number, ratio: number, unit: number): void {
    this.#size = { width, height };
    this.#unit = unit;
    this.root.width = Math.round(width * ratio);
    this.root.height = Math.round(height * ratio);
    this.#pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  hear(cue: Cue, scene: Scene, clock: number, mine: number): void {
    const heroOf = (id: number) => scene.heroes.find((hero) => hero.id === id);
    if (cue.kind === "heal" && cue.to === scene.you && cue.amount > 8) {
      const me = heroOf(cue.to);
      const { to, amount } = cue;
      if (me) this.#tally.add({ mood: "heal", to, amount, big: false, x: me.x, z: me.z }, clock);
    } else if (cue.kind === "act" && cue.act === "ult") {
      const by = heroOf(cue.by);
      if (by && by.side !== mine)
        this.#alarms.push({
          hero: by.id,
          glyph: kitOf(by.hero).ult.glyph,
          until: clock + WARNED,
        });
    } else if (cue.kind === "hit" && (cue.by === scene.you || cue.to === scene.you)) {
      const { to, harm, heavy, x, z } = cue;
      const mood = cue.by === scene.you ? "mine" : "hurt";
      this.#tally.add({ mood, to, amount: harm, big: heavy, x, z }, clock);
    }
  }

  #letter(size: number, name: "head" | "hand"): number {
    const px = Math.max(12, Math.round(size * this.#unit));
    this.#pen.font = `${px}px ${tone(name)}`;
    this.#pen.textBaseline = "middle";
    return px;
  }

  #bar(x: number, y: number, wide: number, high: number, share: number, fill: string): void {
    const pen = this.#pen;
    pen.fillStyle = tone("spent");
    pen.fillRect(x, y, wide, high);
    pen.fillStyle = fill;
    pen.fillRect(x, y, wide * clamp(share, 0, 1), high);
  }

  #stamp(name: Sign, x: number, y: number, size: number, fill: string): void {
    const pen = this.#pen;
    pen.save();
    pen.translate(x - size / 2, y - size / 2);
    pen.scale(size / 24, size / 24);
    pen.fillStyle = fill;
    pen.fill(inked(name), "evenodd");
    pen.restore();
  }

  #back(x: number, y: number, wide: number, high: number, foe: boolean, own: boolean): void {
    const pen = this.#pen;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + wide, y);
    pen.lineTo(x + wide, y + high);
    if (foe) {
      const teeth = 7;
      const step = wide / teeth;
      for (let at = 0; at < teeth; at++) {
        pen.lineTo(x + wide - step * (at + 0.5), y + high + step * 0.45);
        pen.lineTo(x + wide - step * (at + 1), y + high);
      }
    } else pen.lineTo(x, y + high);
    pen.closePath();
    pen.fillStyle = tone("ink");
    pen.fill();
    if (!own) return;
    pen.lineWidth = 2;
    pen.strokeStyle = tone("paper");
    pen.stroke();
  }

  #hero(hero: HeroState, scene: Scene, lens: Lens, mine: number, top: number, clock: number): void {
    if (hero.out > 0 || hero.marks & MARK.dive) return;
    const foe = hero.side !== mine;
    if (foe && hero.marks & MARK.unseen) return;
    const spot = lens.project(hero.x, hero.lift + kitOf(hero.hero).body.high, hero.z);
    if (!spot.seen) return;
    const pen = this.#pen;
    const unit = this.#unit;
    const own = hero.id === scene.you;
    const wide = Math.round((own ? 84 : 68) * unit);
    const high = Math.round((own ? 11 : 9) * unit);
    const thin = Math.round((own ? 6 : 5) * unit);
    const box = Math.max(15, Math.round(19 * unit));
    const x = Math.round(spot.x - (wide + box) / 2) + box;
    const eave = this.#under(hero, lens, x - box, x + wide);
    const y = Math.max(Math.round(spot.y - 22 * unit), eave);
    const share = hero.hp / hero.hpMax;
    const kept = this.#shown.get(hero.id) ?? share;
    const lag = kept > share ? Math.max(share, kept - 0.012) : share;
    this.#shown.set(hero.id, lag);
    this.#back(x - box - 2, y - 2, wide + box + 4, high + thin + 6, foe, own);
    this.#bar(x, y, wide, high, lag, tone("paper"));
    pen.fillStyle = tone(foe ? "foe" : "ally");
    pen.fillRect(x, y, wide * clamp(share, 0, 1), high);
    if (hero.guard > 0) {
      const from = wide * clamp(share, 0, 1);
      pen.fillStyle = tone("shiro-dark");
      pen.fillRect(x + from, y, Math.min(wide - from, (wide * hero.guard) / hero.hpMax), high);
    }
    pen.fillStyle = tone("ink");
    for (let at = 250; at < hero.hpMax; at += 250)
      pen.fillRect(x + (wide * at) / hero.hpMax, y, 1, high * 0.55);
    const state = doneOf(hero.done);
    const cooked = hero.done / DONENESS.most;
    this.#bar(x, y + high + 2, wide, thin, cooked, tone(state));
    pen.fillStyle = tone("paper");
    for (const line of [DONENESS.prime, DONENESS.over])
      pen.fillRect(x + (wide * line) / DONENESS.most, y + high + 2, 1.5, thin);
    this.#letter(13, "head");
    pen.textAlign = "center";
    pen.fillStyle = tone("paper");
    pen.fillText(hero.level.toString(), x - box / 2 - 1, y + (high + thin) / 2 + 2);
    const above = y - 4 - 9 * unit;
    if (y > eave) this.#price(hero, spot.x, above, hero.price === top && hero.price > 700);
    this.#flag(hero, state, own, x + wide, y, clock);
    if (own && hero.marks & MARK.unseen)
      this.#stamp("leaf", x - box - 14 * unit, y + high / 2, 20 * unit, tone("negi"));
  }

  #under(hero: HeroState, lens: Lens, left: number, right: number): number {
    const eave = this.#eave;
    if (right < eave.left || left > eave.right) return 0;
    const foot = lens.project(hero.x, hero.lift, hero.z).y;
    return foot > eave.bottom + 20 * this.#unit ? Math.round(eave.bottom + 4) : 0;
  }

  #flag(hero: HeroState, state: Done, own: boolean, x: number, y: number, clock: number): void {
    const kept = this.#ripe.get(hero.id);
    if (kept?.done !== state) this.#ripe.set(hero.id, { done: state, since: clock });
    if (state !== "prime" && !(own && state === "over")) return;
    const pen = this.#pen;
    const unit = this.#unit;
    const since = clock - (this.#ripe.get(hero.id)?.since ?? clock);
    const loud = own && since < FLAG;
    const pop = !own || since > 0.2 ? 1 : since < 0.07 ? 0.4 : since < 0.14 ? 1.35 : 0.9;
    const size = (loud ? 26 : own ? 14 : 12) * pop;
    const px = this.#letter(size, "head");
    const text = own ? STATES[state] : "食";
    const wide = pen.measureText(text).width + px * 0.8;
    const tall = px * 1.5;
    const foot = y - 2;
    const pole = (own ? 22 : 8) * unit;
    pen.fillStyle = tone("ink");
    pen.fillRect(x - 1, foot - pole - tall, 4, pole + tall);
    pen.fillStyle = tone("brass");
    pen.fillRect(x, foot - pole - tall, 2, pole + tall);
    pen.beginPath();
    pen.moveTo(x + 2, foot - pole - tall);
    pen.lineTo(x + 2 + wide, foot - pole - tall);
    pen.lineTo(x + 2 + wide - px * 0.35, foot - pole - tall / 2);
    pen.lineTo(x + 2 + wide, foot - pole);
    pen.lineTo(x + 2, foot - pole);
    pen.closePath();
    pen.fillStyle = tone(state);
    pen.fill();
    pen.lineWidth = 2;
    pen.strokeStyle = tone("paper");
    pen.stroke();
    pen.textAlign = "left";
    pen.fillStyle = tone("paper");
    pen.fillText(text, x + 2 + px * 0.25, foot - pole - tall / 2 + 1);
  }

  #price(hero: HeroState, x: number, y: number, hot: boolean): void {
    const pen = this.#pen;
    const px = this.#letter(13, "hand");
    const text = yen(hero.price);
    const wide = pen.measureText(text).width + px;
    const half = px * 0.62;
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.moveTo(-wide / 2, -half);
    pen.lineTo(wide / 2 - half, -half);
    pen.lineTo(wide / 2 + 2, 0);
    pen.lineTo(wide / 2 - half, half);
    pen.lineTo(-wide / 2, half);
    pen.closePath();
    pen.fillStyle = tone(hot ? "aka" : "paper");
    pen.fill();
    pen.strokeStyle = tone("ink");
    pen.lineWidth = 1.5;
    pen.stroke();
    pen.fillStyle = tone(hot ? "paper" : "ink");
    pen.textAlign = "center";
    pen.fillText(text, -2, 1);
    pen.restore();
  }

  #mob(mob: MobState, lens: Lens, mine: number): void {
    if (mob.hp >= 0.999) return;
    const boss = mob.mob === "aku";
    const spot = lens.project(mob.x, boss ? 5 : 2.3, mob.z);
    if (!spot.seen) return;
    const unit = this.#unit;
    const wide = (boss ? 110 : 30) * unit;
    const high = (boss ? 8 : 4) * unit;
    this.#back(spot.x - wide / 2 - 1.5, spot.y - 5.5, wide + 3, high + 3, false, false);
    this.#bar(
      spot.x - wide / 2,
      spot.y - 4,
      wide,
      high,
      mob.hp,
      tone(mob.side === mine ? "ally" : "foe"),
    );
  }

  #post(post: PostState, scene: Scene, lens: Lens, mine: number): void {
    if (post.hp <= 0) return;
    const spot = lens.project(post.x, TOP[post.post], post.z);
    if (!spot.seen) return;
    const unit = this.#unit;
    const foe = post.side !== mine;
    const wide = Math.round((post.post === "core" ? 116 : post.post === "bag" ? 92 : 64) * unit);
    const high = Math.round(9 * unit);
    const x = Math.round(spot.x - wide / 2);
    this.#back(x - 2, spot.y - 2, wide + 4, high + 4, foe, false);
    this.#bar(
      x,
      spot.y,
      wide,
      high,
      post.hp / post.hpMax,
      tone(post.shut ? "steel-dark" : foe ? "foe" : "ally"),
    );
    if (post.shut) {
      const bags = scene.posts.filter((each) => each.side === post.side && each.post === "bag");
      bags.forEach((_, at) => {
        const size = 22 * unit;
        const px = spot.x + (at - (bags.length - 1) / 2) * size * 1.2;
        this.#stamp("bag", px, spot.y - size * 0.8, size + 5, tone("ink"));
        this.#stamp("bag", px, spot.y - size * 0.8, size, tone(foe ? "foe" : "ally"));
      });
    }
    if (post.prey !== scene.you || !scene.me || scene.me.out > 0) return;
    this.#aimed(lens, post, scene);
  }

  #aimed(lens: Lens, post: PostState, scene: Scene): void {
    const me = scene.me!;
    const from = lens.project(post.x, TOP[post.post] * 0.7, post.z);
    const to = lens.project(me.x, 1.6, me.z);
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    const turn = Math.atan2(to.y - from.y, to.x - from.x);
    const pen = this.#pen;
    const step = 20 * this.#unit;
    const slide = (Math.floor((scene.tick / TICKS) * 8) % 4) / 4;
    pen.save();
    pen.translate(from.x, from.y);
    pen.rotate(turn);
    for (let at = slide * step; at < long - step; at += step) {
      pen.beginPath();
      pen.moveTo(at, -5 * this.#unit);
      pen.lineTo(at + 10 * this.#unit, 0);
      pen.lineTo(at, 5 * this.#unit);
      pen.closePath();
      pen.fillStyle = tone("foe");
      pen.fill();
      pen.lineWidth = 1.5;
      pen.strokeStyle = tone("ink");
      pen.stroke();
    }
    pen.restore();
  }

  #burst(x: number, y: number, size: number, fill: string, turn: number): void {
    const pen = this.#pen;
    pen.beginPath();
    for (let at = 0; at < 24; at++) {
      const angle = (at / 24) * TAU + turn;
      const far = at % 2 === 0 ? size : size * 0.74;
      pen.lineTo(x + Math.cos(angle) * far * 1.25, y + Math.sin(angle) * far);
    }
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
    pen.strokeStyle = tone("ink");
    pen.lineWidth = 2;
    pen.stroke();
  }

  #laid(lens: Lens, clock: number): Laid[] {
    const unit = this.#unit;
    const taken: Box[] = [];
    const laid: Laid[] = [];
    for (const tag of this.#tally.at(clock)) {
      const { mood, big, amount } = tag;
      const spot = lens.project(tag.x, 1.1, tag.z);
      if (!spot.seen) continue;
      const text = (mood === "heal" ? "+" : "") + amount.toString();
      this.#letter(big ? 21 : 16, "head");
      const wide = Math.max(this.#pen.measureText(text).width / 2, big ? BURST.wide * unit : 0);
      const high = (big ? BURST.high : 9) * unit;
      const rise = Math.min(clock - tag.born, 0.24) * 70 - (mood === "mine" ? 0 : 20);
      const y = spot.y - rise * unit;
      const box = { left: spot.x - wide, right: spot.x + wide, top: y - high, bottom: y + high };
      tag.lane ??= laneFor(box, LANE * unit, taken);
      const slid = tag.lane * LANE * unit;
      taken.push(aside(box, slid));
      const lean = ((amount % 7) - 3) * 0.04;
      const pop = clock - tag.struck < 0.07 ? 1.35 : 1;
      laid.push({ mood, big, text, x: spot.x + slid, y, lean, pop });
    }
    return laid;
  }

  #numbers(lens: Lens, clock: number): void {
    const pen = this.#pen;
    const laid = this.#laid(lens, clock);
    for (const { mood, big, x, y, lean, pop } of laid)
      if (big)
        this.#burst(x, y, 25 * this.#unit * pop, tone(mood === "hurt" ? "aka" : "yolk"), lean);
    for (const { mood, big, text, x, y, lean, pop } of laid) {
      const hurt = mood === "hurt";
      pen.save();
      pen.translate(x, y);
      pen.rotate(lean);
      pen.scale(pop, pop);
      this.#letter(big ? 21 : 16, "head");
      pen.textAlign = "center";
      pen.lineWidth = 4;
      pen.lineJoin = "round";
      pen.strokeStyle = tone(big ? (hurt ? "aka" : "yolk") : "ink");
      pen.fillStyle = tone(mood === "heal" ? "mended" : hurt ? "wounded" : big ? "ink" : "paper");
      pen.strokeText(text, 0, 1);
      pen.fillText(text, 0, 1);
      pen.restore();
    }
  }

  #pointer(
    lens: Lens,
    water: Shore,
    scene: Scene,
    at: { x: number; z: number },
    size: number,
    fill: string,
    inner: (x: number, y: number, far: number) => void,
  ): void {
    const edge = shore(lens, water, scene.me!, at.x, 1, at.z);
    if (edge.inside) return;
    const pen = this.#pen;
    const far = size * this.#unit;
    pen.save();
    pen.translate(edge.x, edge.y);
    pen.rotate(edge.turn);
    pen.beginPath();
    pen.moveTo(far * 1.75, 0);
    pen.lineTo(far * 0.6, -far);
    pen.lineTo(-far, -far);
    pen.lineTo(-far, far);
    pen.lineTo(far * 0.6, far);
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
    pen.lineWidth = 2.5;
    pen.strokeStyle = tone("ink");
    pen.stroke();
    pen.restore();
    inner(edge.x, edge.y, far);
  }

  #threats(scene: Scene, lens: Lens, water: Shore, mine: number, clock: number): void {
    const me = scene.me;
    if (!me || me.out > 0) return;
    const pen = this.#pen;
    this.#alarms = this.#alarms.filter((alarm) => alarm.until > clock);
    for (const hero of scene.heroes) {
      if (hero.side === mine || hero.out > 0 || hero.marks & MARK.unseen) continue;
      const alarm = this.#alarms.find((each) => each.hero === hero.id);
      const far = Math.hypot(hero.x - me.x, hero.z - me.z);
      if (!alarm && far > NEAR) continue;
      this.#pointer(
        lens,
        water,
        scene,
        hero,
        alarm ? 19 : 13,
        tone(alarm ? "prime" : "foe"),
        (x, y, half) => {
          if (alarm) {
            this.#letter(22, "head");
            pen.textAlign = "center";
            pen.fillStyle = tone("paper");
            pen.fillText(alarm.glyph, x, y + 1);
            return;
          }
          const image = this.#faces.of(hero.hero, hero.side);
          if (image.naturalWidth) pen.drawImage(image, x - half, y - half, half * 2, half * 2);
        },
      );
    }
    const { flow } = scene;
    if (flow.hashi === "away" || flow.hashiPrey === NOBODY) return;
    const own = flow.hashiPrey === scene.you;
    this.#pointer(
      lens,
      water,
      scene,
      { x: flow.hashiX, z: flow.hashiZ },
      own ? 22 : 16,
      tone(own ? "aka" : "yolk"),
      (x, y, half) => {
        this.#stamp("hashi", x, y, half * 1.5, tone(own ? "paper" : "ink"));
      },
    );
  }

  draw(scene: Scene, lens: Lens, water: Shore, clock: number, mine: number): void {
    this.#pen.clearRect(0, 0, this.#size.width, this.#size.height);
    this.#eave = water.eave;
    const top = Math.max(...scene.heroes.map((hero) => hero.price));
    for (const mob of scene.mobs) this.#mob(mob, lens, mine);
    for (const post of scene.posts) this.#post(post, scene, lens, mine);
    for (const hero of [...scene.heroes].sort(
      (a, b) => +(a.id === scene.you) - +(b.id === scene.you) || a.z - b.z,
    ))
      this.#hero(hero, scene, lens, mine, top, clock);
    this.#numbers(lens, clock);
    this.#threats(scene, lens, water, mine, clock);
  }
}
