import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/yusei-magic/400.css";
import { Touch } from "#/controls/index.ts";
import { Hud } from "#/hud/index.ts";
import { Rehearsal, Screening, Session, Tableau, trialOf } from "#/play/index.ts";
import type { Drama, Pose, Scene } from "#/play/index.ts";
import { AKA, POT, TICKS } from "#/rules/index.ts";
import type { HeroId, MobState, Side, Slot } from "#/rules/index.ts";
import { Stage } from "#/stage/index.ts";
import type { Shot } from "#/stage/index.ts";

interface Frame {
  width: number;
  height: number;
  ratio: number;
}

interface Take extends Frame {
  hud: boolean;
  shot?: Shot;
}

interface Cut extends Take {
  seed: number;
  heroes: readonly [readonly HeroId[], readonly HeroId[]];
  you: number;
}

interface Trial extends Take {
  trial: readonly [HeroId, Slot];
}

interface Staged extends Take {
  drama: Drama;
}

interface Still extends Frame {
  shot: Shot;
  poses: readonly Pose[];
  mobs?: MobState[];
}

class Film {
  readonly #next: (now: number) => Scene | undefined;
  readonly #stage: Stage;
  readonly #hud: Hud | undefined;
  readonly #shot: Shot | undefined;
  #tick = 0;
  #scene: Scene | undefined;

  constructor(
    stage: Stage,
    next: (now: number) => Scene | undefined,
    hud: Hud | undefined,
    shot: Shot | undefined,
  ) {
    this.#stage = stage;
    this.#next = next;
    this.#hud = hud;
    this.#shot = shot;
  }

  #turn(): void {
    this.#tick += 1;
    this.#scene = this.#next((this.#tick * 1000) / TICKS);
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
    this.#stage.play(scene, 1 / TICKS, this.#shot ?? you ?? { x: 0, z: 0 });
    this.#hud?.draw(scene, this.#stage.eye, (this.#tick * 1000) / TICKS);
  }
}

function hudFor(take: Take): Hud | undefined {
  if (!take.hud) return undefined;
  const device = take.width < 1000 ? "touch" : "desk";
  return new Hud({ touch: new Touch(), device, pick: () => {} });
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
  stage.fit(frame.width, frame.height, frame.ratio);
  await stage.dress(POT, side);
  hud?.fit(frame.width, frame.height, frame.ratio);
  return stage;
}

async function openStill(plan: Still): Promise<void> {
  const stage = await dressed(plan, AKA);
  const tableau = new Tableau();
  for (let tick = 1; tick <= 40; tick++)
    stage.play(tableau.at(tick, plan.poses, plan.mobs), 1 / TICKS, plan.shot);
  stage.show();
}

async function openFilm(cut: Cut): Promise<void> {
  const screening = new Screening(
    { seed: cut.seed, temper: "keen", cast: cut.heroes.flat() },
    cut.you,
  );
  let session: Session | undefined;
  let side: Side = AKA;
  screening.host.onRoom((card) => {
    side = card.seats[card.you]!.side;
    session = new Session(screening.host, card, () => {
      throw new Error("観戦中は操作しない");
    });
  });
  const hud = hudFor(cut);
  const next = (now: number) => {
    screening.beat(now);
    return session!.frame(now);
  };
  window.film = new Film(await dressed(cut, side, hud), next, hud, cut.shot);
}

async function openDrama(plan: Staged): Promise<void> {
  const { drama } = plan;
  const rehearsal = new Rehearsal(drama);
  const hud = hudFor(plan);
  const stage = await dressed(plan, drama.parts[drama.you ?? 0]!.side, hud);
  window.film = new Film(stage, () => rehearsal.step(), hud, plan.shot);
}

async function openTrial(plan: Trial): Promise<void> {
  await openDrama({ ...plan, drama: trialOf(...plan.trial) });
}

declare global {
  interface Window {
    film: Film;
    openFilm: typeof openFilm;
    openDrama: typeof openDrama;
    openTrial: typeof openTrial;
    openStill: typeof openStill;
  }
}

window.openFilm = openFilm;
window.openDrama = openDrama;
window.openTrial = openTrial;
window.openStill = openStill;
