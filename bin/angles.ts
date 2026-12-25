import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { kitOf } from "#/heroes/index.ts";
import { POT, TICKS } from "#/rules/index.ts";
import type { HeroId } from "#/rules/index.ts";
import type { Scene } from "#/play/index.ts";
import { Broadcast } from "../src/reel/broadcast.ts";

interface Plan {
  name: string;
  seed: number;
  cast: string;
  tick: number;
  at?: [number, number];
  span: number;
  lead: number;
}

interface Body {
  x: number;
  z: number;
  r: number;
  low: number;
  high: number;
  who: number;
  weight: number;
}

const STEP = 1000 / TICKS;
const W = 80;
const H = 45;
const FOV = 34;
const TAN = Math.tan((FOV * Math.PI) / 360);

function bodiesOf(scene: Scene, weights: Map<number, number>, shell: boolean): Body[] {
  const out: Body[] = [];
  const put = (x: number, z: number, r: number, high: number, who = -1, weight = 0, low = 0) =>
    out.push({ x, z, r, low, high, who, weight });
  for (const rock of POT.rocks) put(rock.x, rock.z, rock.r, 1.7);
  for (const leaf of POT.leaves) put(leaf.x, leaf.z, leaf.r * 0.8, 3);
  for (const post of scene.posts.filter(({ hp }) => hp > 0))
    put(post.x, post.z, 3, { bag: 5, core: 3.4, naruto: 2 }[post.post]);
  for (const mob of scene.mobs) {
    if (mob.mob === "aku") put(mob.x, mob.z, 3.2, 4.6);
    if (mob.mob === "egg") put(mob.x, mob.z, 1.3, 2.5);
    if (mob.mob === "ball") put(mob.x, mob.z, 0.75, 1.4);
  }
  for (const hero of scene.heroes) {
    if (hero.out > 0) continue;
    const high = kitOf(hero.hero).body.high;
    put(hero.x, hero.z, 1.15, high, hero.id, weights.get(hero.id) ?? 0.3);
  }
  if (shell)
    for (const zone of scene.zones)
      if (scene.heroes.some((hero) => hero.id === zone.by && hero.hero === "kani") && zone.size > 5)
        put(zone.x, zone.z, zone.size * 0.85, 3);
  return out;
}

interface View {
  x: number;
  z: number;
  turn: number;
  pitch: number;
  far: number;
}

function look(bodies: Body[], view: View): { worth: number; seen: string } {
  const { x, z, turn, pitch, far } = view;
  const [cp, sp, ct, st] = [Math.cos(pitch), Math.sin(pitch), Math.cos(turn), Math.sin(turn)];
  const eye = [x - st * cp * far, 1.6 + sp * far, z + ct * cp * far] as const;
  const f = [st * cp, -sp, -ct * cp] as const;
  const r = [ct, 0, st] as const;
  const u = [st * sp, cp, -ct * sp] as const;
  const grid = new Int16Array(W * H).fill(-1);
  const full = new Float64Array(bodies.length);
  const spots = bodies
    .map((body, at) => {
      const [dx, dy, dz] = [body.x - eye[0], (body.low + body.high) / 2 - eye[1], body.z - eye[2]];
      const deep = dx * f[0] + dy * f[1] + dz * f[2];
      return {
        at,
        body,
        deep,
        sx: (dx * r[0] + dz * r[2]) / deep / TAN / (16 / 9),
        sy: (dx * u[0] + dy * u[1] + dz * u[2]) / deep / TAN,
      };
    })
    .filter(({ deep }) => deep > 2)
    .toSorted((a, b) => b.deep - a.deep);
  for (const { at, body, deep, sx, sy } of spots) {
    const tall = ((body.high - body.low) * cp) / 2 + body.r * sp;
    const [rx, ry] = [body.r / deep / TAN / (16 / 9), tall / deep / TAN];
    const [x0, x1] = [Math.floor(((sx - rx + 1) / 2) * W), Math.ceil(((sx + rx + 1) / 2) * W)];
    const [y0, y1] = [Math.floor(((1 - sy - ry) / 2) * H), Math.ceil(((1 - sy + ry) / 2) * H)];
    for (let gy = y0; gy < y1; gy++)
      for (let gx = x0; gx < x1; gx++) {
        const px = ((gx + 0.5) / W) * 2 - 1;
        const py = 1 - ((gy + 0.5) / H) * 2;
        if (((px - sx) / rx) ** 2 + ((py - sy) / ry) ** 2 > 1) continue;
        full[at]! += 1;
        if (gx >= 0 && gy >= 0 && gx < W && gy < H) grid[gy * W + gx] = at;
      }
  }
  const seen = new Float64Array(bodies.length);
  for (const at of grid) if (at >= 0) seen[at]! += 1;
  let worth = 0;
  let clutter = 0;
  const notes: string[] = [];
  const nearest = Math.min(
    ...spots.filter(({ body }) => body.weight >= 1).map(({ deep }) => deep),
    1e9,
  );
  for (const { at, body, deep } of spots) {
    if (body.weight > 0) {
      const share = full[at]! > 0 ? seen[at]! / full[at]! : 0;
      const large = Math.min(1, seen[at]! / (W * H * 0.035));
      worth += body.weight * (share * 2 + large * 1.4);
      if (body.weight >= 1) notes.push(`${body.who}:${share.toFixed(2)}`);
    } else if (deep < nearest + 1) clutter += seen[at]! / (W * H);
  }
  worth -= clutter * 14 + Math.abs(turn) * 0.35;
  return { worth, seen: `${notes.join(" ")} 遮り ${(clutter * 100).toFixed(0)}%` };
}

function search(plan: Plan): object {
  const heroes = plan.cast.split(",") as HeroId[];
  const broadcast = new Broadcast({
    seed: plan.seed,
    heroes: [heroes.slice(0, 3), heroes.slice(3)],
    you: 0,
  });
  let scene: Scene | undefined;
  const lead = heroes[plan.lead];
  const struck = new Map<number, number>();
  if (plan.lead >= 0) struck.set(plan.lead, 3);
  const frames: Body[][] = [];
  const events: string[] = [];
  const places: { x: number; z: number; w: number }[] = [];
  const last = plan.tick + Math.round(plan.span * TICKS);
  for (let tick = 1; tick <= last; tick++) {
    broadcast.beat(tick * STEP);
    scene = broadcast.session.frame(tick * STEP) ?? scene;
    if (!scene || tick < plan.tick - 12) continue;
    for (const cue of scene.cues) {
      if (cue.kind === "release" && cue.act === "ult")
        events.push(`${tick - plan.tick}:${heroes[cue.by]!}必殺`);
      if (cue.kind === "hit" && cue.to < 6 && (plan.lead < 0 || cue.by === plan.lead))
        struck.set(cue.to, Math.max(struck.get(cue.to) ?? 0, 1));
      if (cue.kind === "fall") events.push(`${tick - plan.tick}:${heroes[cue.to]!}倒れ`);
    }
    if ((tick - plan.tick) % 6 === 0 && tick >= plan.tick) {
      frames.push(bodiesOf(scene, new Map(), true));
      for (const hero of scene.heroes)
        if (hero.out <= 0) places.push({ x: hero.x, z: hero.z, w: hero.id });
    }
  }
  const weighted = frames.map((bodies) =>
    bodies.map((body) => (body.who >= 0 ? { ...body, weight: struck.get(body.who) ?? 0.2 } : body)),
  );
  const mine = places.filter(({ w }) => struck.has(w));
  const sum = mine.reduce((all, { w }) => all + struck.get(w)!, 0) || 1;
  const at = {
    x: mine.reduce((all, { x, w }) => all + x * struck.get(w)!, 0) / sum,
    z: mine.reduce((all, { z, w }) => all + z * struck.get(w)!, 0) / sum,
  };
  const found = [];
  for (let turn = -1.4; turn <= 1.41; turn += 0.1)
    for (const pitch of [0.26, 0.36, 0.46, 0.56])
      for (const far of [14, 17, 20, 23]) {
        const view = { ...at, turn, pitch, far };
        const looks = weighted.map((bodies) => look(bodies, view));
        const worth = looks.reduce((all, each) => all + each.worth, 0) / looks.length;
        found.push({ view, worth, seen: looks[Math.floor(looks.length / 2)]!.seen });
      }
  found.sort((a, b) => b.worth - a.worth);
  const best = found[0]!;
  const other = found.find(({ view }) => Math.abs(view.turn - best.view.turn) > 0.5)!;
  const near = weighted[0]!.filter(({ weight }) => weight >= 1).length;
  return {
    name: plan.name,
    seed: plan.seed,
    cast: plan.cast,
    tick: plan.tick,
    lead,
    near,
    events: events.join(" "),
    views: [best, other].map(({ view, worth, seen }) => ({
      x: Math.round(view.x * 10) / 10,
      z: Math.round(view.z * 10) / 10,
      turn: Math.round(view.turn * 10) / 10,
      pitch: view.pitch,
      far: view.far,
      worth: Math.round(worth * 10) / 10,
      seen,
    })),
  };
}

if (isMainThread) {
  const [plans, out] = [process.argv[2]!, process.argv[3]!];
  const { default: all } = (await import(plans, { with: { type: "json" } })) as { default: Plan[] };
  const crew = Math.min(availableParallelism() - 1, all.length);
  const found = (
    await Promise.all(
      Array.from({ length: crew }, async (_, at) => {
        const worker = new Worker(new URL(import.meta.url), {
          workerData: all.filter((_plan, nth) => nth % crew === at),
        });
        return await new Promise<object[]>((resolve, reject) => {
          worker.once("message", resolve);
          worker.once("error", reject);
        });
      }),
    )
  ).flat();
  writeFileSync(out, JSON.stringify(found, null, 1));
  for (const each of found) console.log(JSON.stringify(each));
} else {
  parentPort!.postMessage((workerData as Plan[]).map((plan) => search(plan)));
}
