import { Scene, Vector3 } from "three/webgpu";
import type { WebGPURenderer } from "three/webgpu";
import { loadBeasts, loadProps } from "#/beasts/index.ts";
import { City } from "#/city/index.ts";
import { Effects } from "#/effects/index.ts";
import type { Fighter } from "#/effects/index.ts";
import { Fixtures } from "#/fixtures/index.ts";
import { actionOf } from "#/heroes/index.ts";
import { createPipeline, finishDraws, rendererOn } from "#/render/index.ts";
import type { Quality, ViewPipeline } from "#/render/index.ts";
import { sizeOf } from "#/rules/index.ts";
import type { Cue, Side, Snapshot } from "#/rules/index.ts";
import { Daylight } from "#/sky/index.ts";
import type { Hour } from "#/sky/index.ts";
import { blended, led } from "./blend.ts";
import type { Led, Seen } from "./blend.ts";
import { Chase } from "./chase.ts";
import { Crowd, tallOf, wideOf } from "./crowd.ts";
import type { Role } from "./crowd.ts";
import { entrance, woken } from "./entrance.ts";
import { Litter, Piles } from "./litter.ts";
import { Marks } from "./marks.ts";
import { Reacts } from "./reacts.ts";
import { rehearse } from "./rehearse.ts";
import type { Players } from "./reacts.ts";
import { Shots } from "./shots.ts";

export interface Tremor {
  from: "beast" | "street" | "city" | "post";
  x: number;
  z: number;
  power: number;
}

export interface Ear {
  x: number;
  z: number;
  sideX: number;
  sideZ: number;
  tremors: readonly Tremor[];
}

export interface Shown {
  was: Snapshot;
  now: Snapshot;
  share: number;
  me?: Led | undefined;
}

function standing(hero: Seen | undefined): Fighter | null {
  if (hero?.out !== 0) return null;
  const tall = tallOf(hero);
  return { at: new Vector3(hero.x, hero.lift + tall * 0.5, hero.z), wide: tall * 0.55 };
}

const REACH = 230;
const JUMP = 40;
const FOOT = 9;
const STING = { per: 170, fades: 3.2 } as const;
const PUNCH = { hit: -1.5, full: 200, ult: 1.9, dodge: 1.3 } as const;

const bodiesOf = (heroes: readonly (Seen | undefined)[]) =>
  heroes.flatMap((hero) =>
    hero?.out === 0
      ? [{ x: hero.x, y: hero.lift, z: hero.z, high: tallOf(hero), wide: wideOf(hero) }]
      : [],
  );

export class Stage {
  readonly renderer: WebGPURenderer;
  readonly chase = new Chase();
  readonly scene: Scene;
  readonly #players: Players;
  readonly #reacts: Reacts;
  readonly #piles = new Piles();
  readonly #marks: Marks;
  readonly #shots: Shots;
  readonly #view: ViewPipeline;
  readonly #daylight: Daylight;
  readonly #tremors: Tremor[] = [];
  #told = 0;
  #clock = 0;
  #subject = 0;

  private constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    side: Side,
    daylight: Daylight,
    built: Pick<Players, "city" | "effects" | "fixtures">,
    quality: Quality,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.#daylight = daylight;
    const { city, effects, fixtures } = built;
    const crowd = new Crowd(effects, side);
    this.#players = { ...built, crowd, litter: new Litter(this.#piles, side) };
    this.#reacts = new Reacts(this.#players);
    this.#marks = new Marks(side);
    this.#shots = new Shots(this.#piles, effects, side);
    scene.add(
      city.object,
      fixtures.object,
      crowd.object,
      this.#piles.object,
      this.#marks.object,
      effects.object,
    );
    this.#view = createPipeline(renderer, scene, this.chase.camera, quality);
  }

  static async open(
    canvas: HTMLCanvasElement,
    size: readonly [number, number],
    side: Side,
    quality: Quality,
    hour?: Hour,
  ): Promise<Stage> {
    const renderer = await rendererOn(canvas, size);
    const scene = new Scene();
    const daylight = new Daylight(renderer, scene, REACH, hour);
    const effects = await Effects.open(renderer, quality, daylight.sun);
    const [city, fixtures] = await Promise.all([
      City.open(renderer, effects, quality),
      Fixtures.open(effects, side),
      loadBeasts(),
      loadProps(),
    ]);
    const stage = new Stage(renderer, scene, side, daylight, { city, effects, fixtures }, quality);
    stage.chase.size(size[0], size[1]);
    return stage;
  }

  size(wide: number, high: number, ratio: number, scale = 1): void {
    this.renderer.setPixelRatio(ratio * scale);
    this.renderer.setSize(wide, high);
    this.#view.scale = scale;
    this.chase.size(wide, high);
  }

  reset(now: Snapshot): void {
    const { city, crowd, litter } = this.#players;
    crowd.reset(now.heroes);
    litter.reset();
    city.sync(now.town);
    this.chase.cut();
  }

  play(cues: readonly Cue[], now: Snapshot): void {
    this.#reacts.play(cues, now);
    const { hurt } = this.#view;
    const own = this.#subject;
    for (const cue of cues) {
      if (cue.kind === "hit" && cue.to === own)
        hurt.value = Math.min(1, hurt.value + cue.harm / STING.per);
      if (cue.kind === "hit" && cue.heavy && (cue.to === own || cue.by === own))
        this.chase.punch(PUNCH.hit * Math.min(1, cue.harm / PUNCH.full));
      if (cue.kind === "release" && cue.act === "ult" && cue.by === own)
        this.chase.punch(PUNCH.ult);
      if (cue.kind === "dodge" && cue.by === own) this.chase.punch(PUNCH.dodge);
    }
  }

  show({ was, now, share, me }: Shown, secs: number, subject: number, prey: number | null): void {
    this.#clock += secs;
    this.#subject = subject;
    this.#view.hurt.value *= Math.exp(-STING.fades * secs);
    const { city, crowd, effects, fixtures, litter } = this.#players;
    this.#tremors.length = 0;
    this.#told = effects.thuds.length;
    const eye = this.chase.camera.position;
    const tick = was.tick + (now.tick - was.tick) * share;
    const span = Math.max(1, now.tick - was.tick);
    const all = now.heroes.map((hero) => {
      const live = me?.id === hero.id ? led(me) : blended(was.heroes[hero.id]!, hero, share, span);
      return crowd.shown(woken(live, now, tick), secs);
    });
    crowd.pose(all, secs, eye);
    this.#felt("beast");
    this.#piles.begin();
    litter.step(now.scraps, now.heroes, tick, secs);
    this.#shots.show(now.zones, tick, (by) => sizeOf(all[by]?.mass ?? 1000));
    this.#piles.end();
    this.#marked(all, now, tick);
    fixtures.posts(now.posts);
    fixtures.mobs(was.mobs, now.mobs, share);
    for (const { x, z, lift, out, mass } of all)
      if (out === 0 && lift < 3) fixtures.tread(x, z, FOOT * sizeOf(mass));
    this.#felt("street");
    const own = all[subject]!;
    const rises = own.whole < 1 || now.flow.phase === "ready";
    const born = rises ? entrance(own, tallOf(own)) : null;
    const shot = this.chase.orbit ? null : (fixtures.shot() ?? born);
    if (shot) this.chase.watch(shot);
    else this.#follow(all, subject, prey, secs);
    crowd.veil(all, eye, subject, shot ? null : prey, secs);
    this.chase.jolt(effects.shake, this.#clock);
    const bodies = shot && !born ? [] : bodiesOf([own, prey === null ? undefined : all[prey]]);
    city.clear(eye, bodies);
    fixtures.clear(eye, bodies);
    city.step(secs, this.chase.camera);
    this.#felt("city");
    fixtures.step(secs, eye);
    this.#felt("post");
    for (const { lot, face } of fixtures.razed())
      if (now.town[lot]! > 0) city.crumble(lot, face, 100);
    for (const { x, z } of fixtures.darkened()) city.dim(x, z);
    const near = shot ? null : this.chase.subject;
    const foe = prey === null || shot ? undefined : all[prey];
    effects.step(secs, this.chase.camera, near, tallOf(own) * 0.55, standing(foe));
    this.#daylight.turn(now.flow.clock);
    this.#daylight.follow(this.chase.subject);
  }

  #felt(from: Tremor["from"]): void {
    const { thuds } = this.#players.effects;
    for (const thud of thuds.slice(this.#told)) this.#tremors.push({ ...thud, from });
    this.#told = thuds.length;
  }

  get ear(): Ear {
    const { x, z } = this.chase.subject;
    const [sideX, , sideZ] = this.chase.camera.matrixWorld.elements;
    return { x, z, sideX, sideZ, tremors: this.#tremors };
  }

  #marked(all: readonly Seen[], now: Snapshot, tick: number): void {
    this.#marks.begin(this.#clock);
    for (const zone of now.zones) this.#marks.zone(zone, tick);
    for (const hero of all) this.#marks.windup(hero);
    this.#marks.end();
  }

  #follow(all: readonly Seen[], subject: number, prey: number | null, secs: number): void {
    const own = all[subject]!;
    const foe = prey === null ? undefined : all[prey];
    const { x, z, lift, face } = own;
    const at = { x, y: lift, z, face, high: tallOf(own) };
    const target = foe?.out === 0 ? { x: foe.x, z: foe.z, high: tallOf(foe) } : null;
    this.chase.draw(own.act === "ult" && own.since < actionOf(own.hero, "ult", 0).windup);
    const others = all
      .filter((each) => each !== own && each.out === 0)
      .map((each) => ({ x: each.x, z: each.z, high: tallOf(each), wide: wideOf(each) }));
    if (Math.hypot(x - this.chase.subject.x, z - this.chase.subject.z) > JUMP) this.chase.cut();
    this.chase.follow(at, target, others, secs);
  }

  above(id: number): { x: number; y: number; far: number } | undefined {
    const at = this.#players.crowd.above(id, new Vector3());
    if (!at) return undefined;
    const { camera } = this.chase;
    const far = at.distanceTo(camera.position);
    at.project(camera);
    if (at.z > 1 || Math.abs(at.x) > 1.05 || at.y < -1 || at.y > 1.4) return undefined;
    const { width, height } = this.renderer.domElement.getBoundingClientRect();
    const y = Math.max(0.185, (1 - at.y) / 2);
    return { x: ((at.x + 1) / 2) * width, y: y * height, far };
  }

  async rehearse(roles: readonly Role[]): Promise<void> {
    this.#players.crowd.cast(roles);
    await rehearse(this.renderer, this.scene, this.#view);
  }

  async ready(): Promise<void> {
    await finishDraws(this.renderer);
  }

  render(): void {
    this.#view.render();
  }
}
