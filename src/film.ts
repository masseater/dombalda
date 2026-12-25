import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/yusei-magic/400.css";
import { Touch } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import { Kitchen, Session, Tableau } from "#/play/index.ts";
import type { Pose, Scene } from "#/play/index.ts";
import { AKA, arenaOf, SHIRO, TICKS } from "#/rules/index.ts";
import type { HeroId, MobState, Side } from "#/rules/index.ts";
import { Stage } from "#/stage/index.ts";
import type { Shot } from "#/stage/index.ts";

interface Frame {
  width: number;
  height: number;
  ratio: number;
}

interface Cut extends Frame {
  seed: number;
  heroes: readonly [HeroId, HeroId];
  you: Side;
  hud: boolean;
}

interface Still extends Frame {
  shot: Shot;
  poses: readonly Pose[];
  mobs?: MobState[];
}

class Film {
  readonly #kitchen: Kitchen;
  readonly #session: Session;
  readonly #stage: Stage;
  readonly #hud: Hud | undefined;
  #tick = 0;
  #scene: Scene | undefined;

  constructor(stage: Stage, hud: Hud | undefined, kitchen: Kitchen, session: Session) {
    this.#stage = stage;
    this.#hud = hud;
    this.#kitchen = kitchen;
    this.#session = session;
  }

  #turn(): void {
    this.#tick += 1;
    const now = (this.#tick * 1000) / TICKS;
    this.#kitchen.step(now);
    this.#scene = this.#session.frame(now);
  }

  seek(tick: number): void {
    while (this.#tick < tick - 75) this.#turn();
    while (this.#tick < tick) {
      this.#turn();
      this.#play();
    }
    this.#stage.show();
  }

  #play(): void {
    const scene = this.#scene;
    if (!scene) return;
    const you = scene.heroes.find((hero) => hero.id === scene.you);
    this.#stage.play(scene, 1 / TICKS, you ?? { x: 0, z: 0 });
    this.#hud?.draw(scene, this.#stage.eye, (this.#tick * 1000) / TICKS);
  }
}

async function dressed(frame: Frame, side: Side, hud?: Hud): Promise<Stage> {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  const app = document.querySelector<HTMLElement>("#app")!;
  app.style.cssText = `position:relative;width:${frame.width}px;height:${frame.height}px`;
  document.body.style.margin = "0";
  app.replaceChildren(canvas, ...(hud ? [hud.root] : []));
  const stage = new Stage(canvas);
  await stage.open();
  await Promise.all([
    document.fonts.load('16px "Yusei Magic"', "生煮食¥0123456789"),
    document.fonts.load('16px "Dela Gothic One"', "0123456789生煮食"),
  ]);
  stage.dress(arenaOf("straight"), side);
  stage.fit(frame.width, frame.height, frame.ratio);
  hud?.fit(frame.width, frame.height, frame.ratio);
  return stage;
}

async function openStill(plan: Still): Promise<void> {
  const stage = await dressed(plan, AKA);
  const tableau = new Tableau("straight");
  for (let tick = 1; tick <= 40; tick++)
    stage.play(tableau.at(tick, plan.poses, plan.mobs), 1 / TICKS, plan.shot);
  stage.show();
}

async function openFilm(cut: Cut): Promise<void> {
  const kitchen = new Kitchen({
    arena: "straight",
    seed: cut.seed,
    you: cut.you,
    seats: [
      { side: AKA, hero: cut.heroes[0], temper: "keen", human: false },
      { side: SHIRO, hero: cut.heroes[1], temper: "keen", human: false },
    ],
  });
  let session: Session | undefined;
  kitchen.onRoom((card) => {
    session = new Session(kitchen, card, () => {
      throw new Error("観戦中は操作しない");
    });
  });
  const hud = cut.hud
    ? new Hud({
        touch: new Touch(),
        device: cut.width < 1000 ? "touch" : "desk",
        pick: () => {},
      })
    : undefined;
  window.film = new Film(await dressed(cut, cut.you, hud), hud, kitchen, session!);
}

declare global {
  interface Window {
    film: Film;
    openFilm: typeof openFilm;
    openStill: typeof openStill;
  }
}

window.openFilm = openFilm;
window.openStill = openStill;
