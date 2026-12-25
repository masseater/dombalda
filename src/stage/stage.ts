import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  Quaternion,
  Scene,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import type { DirectionalLight } from "three/webgpu";
import { Beast } from "#/beasts/index.ts";
import { City } from "#/city/index.ts";
import { Effects } from "#/effects/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { Air, createPipeline, finishDraws } from "#/render/index.ts";
import type { Quality, ViewPipeline } from "#/render/index.ts";
import { MARK, sizeOf } from "#/rules/index.ts";
import type { Cue, HeroState, Side, Snapshot } from "#/rules/index.ts";
import { environment, fill, LOOKS, skyDome, sunLight } from "#/sky/index.ts";
import type { Hour } from "#/sky/index.ts";
import { blended } from "./blend.ts";
import type { Seen } from "./blend.ts";
import { Chase } from "./chase.ts";

export interface Shown {
  was: Snapshot;
  now: Snapshot;
  share: number;
}

const MOST = 256;

export class Stage {
  readonly renderer: WebGPURenderer;
  readonly chase = new Chase();
  readonly scene = new Scene();
  readonly #beasts = new Map<number, Beast>();
  readonly #effects: Effects;
  readonly #city: City;
  readonly #crowd = new Group();
  readonly #mobs: InstancedMesh[];
  readonly #scraps: InstancedMesh;
  readonly #view: ViewPipeline;
  readonly #side: Side;
  readonly #sun: DirectionalLight;
  readonly #noon: Vector3;
  readonly #fell = new Map<number, number>();
  #clock = 0;

  private constructor(renderer: WebGPURenderer, side: Side, hour: Hour, quality: Quality) {
    this.renderer = renderer;
    this.#side = side;
    const look = LOOKS[hour];
    this.scene.add(skyDome(renderer, look, 3600, true));
    this.scene.environment = environment(renderer, look).texture;
    this.scene.environmentIntensity = 0.62;
    (this.scene as unknown as { fogNode: unknown }).fogNode = new Air(look).fog();
    const sun = sunLight(look, 230, 4096);
    this.scene.add(sun, sun.target, fill(look));
    this.#effects = new Effects(renderer, look);
    this.#city = new City(this.#effects);
    this.#mobs = [0x2f6f8c, 0xb0452f].map((color) => {
      const m = new MeshStandardNodeMaterial({ color: new Color(color), roughness: 0.55 });
      const mesh = new InstancedMesh(new BoxGeometry(9.5, 4.6, 4.4), m, MOST);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    });
    this.#scraps = new InstancedMesh(
      new BoxGeometry(3.4, 2.2, 3),
      new MeshStandardNodeMaterial({ color: new Color(0x8f8a80), roughness: 0.9 }),
      MOST,
    );
    this.#scraps.frustumCulled = false;
    this.#scraps.castShadow = true;
    this.scene.add(
      this.#city.object,
      this.#effects.object,
      this.#crowd,
      ...this.#mobs,
      this.#scraps,
    );
    this.#sun = sun;
    this.#noon = new Vector3(...look.sunDir).normalize();
    this.#view = createPipeline(renderer, this.scene, this.chase.camera, quality);
  }

  static async open(
    canvas: HTMLCanvasElement,
    size: readonly [number, number],
    side: Side,
    hour: Hour,
    quality: Quality = "high",
  ): Promise<Stage> {
    const renderer = new WebGPURenderer({ canvas, antialias: false });
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.setSize(size[0], size[1]);
    await renderer.init();
    const stage = new Stage(renderer, side, hour, quality);
    stage.chase.size(size[0], size[1]);
    return stage;
  }

  reset(now: Snapshot): void {
    for (const beast of this.#beasts.values()) beast.dispose();
    this.#beasts.clear();
    this.#crowd.clear();
    for (const hero of now.heroes) {
      const beast = new Beast(hero.hero, hero.side !== this.#side);
      this.#beasts.set(hero.id, beast);
      this.#crowd.add(beast.object);
    }
    this.#city.sync(now.town);
    this.chase.cut();
  }

  seen(shown: Shown, id: number): Seen {
    return blended(shown.was.heroes[id]!, shown.now.heroes[id]!, shown.share);
  }

  play(cues: readonly Cue[]): void {
    for (const cue of cues)
      if (cue.kind === "crack") this.#city.crack(cue.lot, cue.x, cue.z, cue.face, cue.power);
      else if (cue.kind === "crumble") {
        this.#city.crumble(cue.lot, cue.face, cue.power);
        this.#effects.shake = Math.min(1, this.#effects.shake + 0.25);
      } else if (cue.kind === "hit" && cue.to < 16)
        this.#beasts.get(cue.to)?.flinch(cue.face, cue.harm);
      else if (cue.kind === "fall") this.#fell.set(cue.to, 0);
  }

  show(shown: Shown, secs: number, subject: number, prey: number | null): void {
    this.#clock += secs;
    const { now } = shown;
    const all = now.heroes.map((hero) => this.seen(shown, hero.id));
    for (const hero of all) this.#posed(hero, all, secs);
    this.#city.posts(now.posts);
    this.#city.step(secs);
    this.#mobbed(shown);
    this.#strewn(now);
    this.#effects.step(secs, this.chase.camera);
    const own = all[subject]!;
    const foe = prey === null ? undefined : all[prey];
    const high = kitOf(own.hero).body.high * sizeOf(own.mass);
    this.chase.follow(
      { x: own.x, y: own.lift, z: own.z, face: own.face, high },
      foe && foe.out === 0 ? foe : null,
      secs,
    );
    this.chase.jolt(this.#effects.shake, this.#clock);
    this.#city.clear(this.chase.camera.position, this.chase.subject, high * 0.55);
    this.#sun.target.position.copy(this.chase.subject);
    this.#sun.position.copy(this.chase.subject).addScaledVector(this.#noon, 420);
  }

  #posed(hero: Seen, all: readonly Seen[], secs: number): void {
    const beast = this.#beasts.get(hero.id)!;
    const prey = all.find((each) => each.id === hero.prey && each.out === 0);
    const fallen = this.#fell.get(hero.id);
    if (hero.out > 0) this.#fell.set(hero.id, (fallen ?? 9) + secs);
    else this.#fell.delete(hero.id);
    beast.pose(
      {
        x: hero.x,
        z: hero.z,
        lift: hero.lift,
        face: hero.face,
        vx: hero.vx,
        vz: hero.vz,
        size: sizeOf(hero.mass),
        full: Math.min(1, hero.mass / Math.max(1, hero.cap)),
        act: hero.act,
        step: hero.step,
        since: hero.since,
        aimX: hero.aimX,
        aimZ: hero.aimZ,
        marks: hero.marks,
        prey: prey
          ? { x: prey.x, y: kitOf(prey.hero).body.high * sizeOf(prey.mass) * 0.7, z: prey.z }
          : null,
        out: hero.out,
        fallen: fallen ?? 0,
      },
      secs,
    );
  }

  #mobbed({ was, now, share }: Shown): void {
    const counts = [0, 0];
    const at = new Matrix4();
    const turn = new Quaternion();
    for (const mob of now.mobs) {
      const old = was.mobs.find((each) => each.id === mob.id) ?? mob;
      const team = mob.side === this.#side ? 0 : 1;
      at.compose(
        new Vector3(old.x + (mob.x - old.x) * share, 2.4, old.z + (mob.z - old.z) * share),
        turn,
        new Vector3(1, 1, 1),
      );
      this.#mobs[team]!.setMatrixAt(counts[team]!++, at);
    }
    this.#mobs.forEach((mesh, team) => {
      mesh.count = counts[team]!;
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  #strewn(now: Snapshot): void {
    const at = new Matrix4();
    now.scraps.forEach((scrap, n) => {
      const size = Math.cbrt(scrap.mass / 26);
      at.compose(
        new Vector3(scrap.x, 1.1 * size, scrap.z),
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), scrap.id * 1.7),
        new Vector3(size, size, size),
      );
      this.#scraps.setMatrixAt(n, at);
    });
    this.#scraps.count = now.scraps.length;
    this.#scraps.instanceMatrix.needsUpdate = true;
  }

  async ready(): Promise<void> {
    await finishDraws(this.renderer);
  }

  render(): void {
    this.#view.render();
  }
}

export const flying = (hero: HeroState): boolean => (hero.marks & MARK.flung) > 0;
