import { TAU } from "#/math.ts";
import { inked, make, tone } from "#/paper/index.ts";
import type { Faces, Sign } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA, MARK } from "#/rules/index.ts";
import type { Camp, Cue, HeroState, Side } from "#/rules/index.ts";

const FINE = 240;
const PING = 2.4;
const POURS = 5;
const MIDDLE = 7.5;

type Ink = readonly [number, number, number];

function inkOf(name: string): Ink {
  const hex = tone(name).slice(1);
  const at = (from: number) => Number.parseInt(hex.slice(from, from + 2), 16);
  return [at(0), at(2), at(4)];
}

interface Ping {
  x: number;
  z: number;
  until: number;
  glyph: string;
}

export class Chart {
  readonly root = make("canvas", "chart");
  readonly #pen = this.root.getContext("2d")!;
  readonly #soup = make("canvas", "");
  readonly #wash: CanvasRenderingContext2D;
  readonly #sheet: ImageData;
  readonly #faces: Faces;
  #poured = -1;
  #size = 0;
  #unit = 1;
  #pings: Ping[] = [];

  constructor(faces: Faces) {
    this.#faces = faces;
    this.#soup.width = FINE;
    this.#soup.height = FINE;
    this.#wash = this.#soup.getContext("2d")!;
    this.#sheet = this.#wash.createImageData(FINE, FINE);
  }

  fit(size: number, ratio: number): void {
    this.#size = size;
    this.#unit = size / 176;
    this.root.width = Math.round(size * ratio);
    this.root.height = Math.round(size * ratio);
    this.root.style.width = `${size}px`;
    this.root.style.height = `${size}px`;
    this.#pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  hear(cue: Cue, clock: number, glyph: string): void {
    if (cue.kind === "call") this.#pings.push({ x: cue.x, z: cue.z, until: clock + PING, glyph });
  }

  #pour(cells: Uint8Array, clock: number): void {
    const beat = Math.floor(clock * POURS);
    if (beat === this.#poured) return;
    this.#poured = beat;
    const wide = Math.sqrt(cells.length);
    const aka = inkOf("aka");
    const shiro = inkOf("shiro");
    const line = inkOf("ink");
    const pixels = this.#sheet.data;
    for (let py = 0; py < FINE; py++)
      for (let px = 0; px < FINE; px++) {
        const fx = Math.min(wide - 1.001, Math.max(0, ((px + 0.5) / FINE) * wide - 0.5));
        const fy = Math.min(wide - 1.001, Math.max(0, ((py + 0.5) / FINE) * wide - 0.5));
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const sx = fx - ix;
        const sy = fy - iy;
        const from = iy * wide + ix;
        const own =
          (cells[from]! * (1 - sx) + cells[from + 1]! * sx) * (1 - sy) +
          (cells[from + wide]! * (1 - sx) + cells[from + wide + 1]! * sx) * sy;
        const off = own - MIDDLE;
        const ink = Math.abs(off) < 0.55 ? line : off > 0 ? aka : shiro;
        const to = (py * FINE + px) * 4;
        pixels[to] = ink[0];
        pixels[to + 1] = ink[1];
        pixels[to + 2] = ink[2];
        pixels[to + 3] = 255;
      }
    this.#wash.putImageData(this.#sheet, 0, 0);
  }

  #disc(x: number, y: number, far: number, fill: string): void {
    const pen = this.#pen;
    pen.beginPath();
    pen.arc(x, y, far, 0, TAU);
    pen.fillStyle = fill;
    pen.fill();
  }

  #stamp(name: Sign, x: number, y: number, size: number, fill: string, edge: string): void {
    const pen = this.#pen;
    pen.save();
    pen.translate(x - size / 2, y - size / 2);
    pen.scale(size / 24, size / 24);
    pen.lineWidth = 5;
    pen.lineJoin = "round";
    pen.strokeStyle = edge;
    pen.stroke(inked(name));
    pen.fillStyle = fill;
    pen.fill(inked(name), "evenodd");
    pen.restore();
  }

  #token(hero: HeroState, x: number, y: number, mine: Side, own: boolean, turn: number): void {
    const pen = this.#pen;
    const far = Math.max(own ? 9 : 7.5, (own ? 12 : 10) * this.#unit);
    const foe = hero.side !== mine;
    if (own) {
      const face = hero.face - turn;
      pen.beginPath();
      pen.moveTo(x + Math.cos(face) * (far + 7), y + Math.sin(face) * (far + 7));
      pen.arc(x, y, far + 1, face + 0.55, face - 0.55, true);
      pen.closePath();
      pen.fillStyle = tone("ink");
      pen.fill();
    }
    this.#disc(x, y, far + 1, tone("ink"));
    if (foe) {
      pen.beginPath();
      for (let at = 0; at < 16; at++) {
        const angle = (at / 16) * TAU;
        const r = at % 2 === 0 ? far + 2.5 : far - 0.5;
        pen.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      }
      pen.closePath();
      pen.fill();
    }
    this.#disc(x, y, far, tone(own ? "paper" : foe ? "foe" : "ally"));
    const inner = far - 1.8;
    this.#disc(x, y, inner, tone("paper"));
    const image = this.#faces.of(hero.hero, hero.side);
    if (!image.naturalWidth) return;
    pen.save();
    pen.beginPath();
    pen.arc(x, y, inner, 0, TAU);
    pen.clip();
    pen.drawImage(image, x - inner * 1.15, y - inner * 1.15, inner * 2.3, inner * 2.3);
    pen.restore();
  }

  draw(scene: Scene, turn: number, mine: Side, clock: number): void {
    if (this.#size === 0) return;
    this.#pour(scene.soup, clock);
    const pen = this.#pen;
    const half = this.#size / 2;
    const well = half * 0.9;
    const scale = (well - 1) / scene.arena.radius;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const spot = (x: number, z: number): [number, number] => [
      half + (x * cos + z * sin) * scale,
      half + (z * cos - x * sin) * scale,
    ];
    const campTone = (camp: Camp) => tone(camp === AKA ? "aka" : "shiro");
    pen.clearRect(0, 0, this.#size, this.#size);
    this.#disc(half, half, half, tone("steel-dark"));
    this.#disc(half, half - 0.5, half - 1, tone("paper"));
    this.#disc(half, half, well + 1.5, tone("ink"));
    pen.save();
    pen.beginPath();
    pen.arc(half, half, well, 0, TAU);
    pen.clip();
    pen.translate(half, half);
    pen.rotate(-turn);
    pen.imageSmoothingEnabled = true;
    pen.drawImage(this.#soup, -well, -well, well * 2, well * 2);
    pen.restore();
    for (const leaf of scene.arena.leaves) {
      const [x, y] = spot(leaf.x, leaf.z);
      this.#disc(x, y, leaf.r * scale, tone("negi"));
    }
    for (const rock of scene.arena.rocks) {
      const [x, y] = spot(rock.x, rock.z);
      this.#disc(x, y, rock.r * scale, tone(rock.kind === "daikon" ? "shiro-dark" : "steel-dark"));
    }
    const icon = Math.max(11, 17 * this.#unit);
    for (const post of scene.posts) {
      if (post.hp <= 0) continue;
      const [x, y] = spot(post.x, post.z);
      this.#stamp(
        post.post,
        x,
        y,
        post.post === "naruto" ? icon : icon * 1.15,
        campTone(post.side),
        tone("ink"),
      );
    }
    for (const mob of scene.mobs) {
      const [x, y] = spot(mob.x, mob.z);
      if (mob.mob === "aku") this.#stamp("aku", x, y, icon * 1.5, tone("foe"), tone("ink"));
      else {
        this.#disc(x, y, 2.6 * this.#unit + 0.9, tone("ink"));
        this.#disc(x, y, 2.6 * this.#unit, tone(mob.side === mine ? "ally" : "foe"));
      }
    }
    if (scene.flow.ladle !== "away") {
      const [x, y] = spot(scene.flow.ladleX, scene.flow.ladleZ);
      this.#stamp("ladle", x, y, icon * 1.6, campTone(scene.flow.ladleSide), tone("ink"));
    }
    for (const hero of [...scene.heroes].sort(
      (a, b) => +(a.id === scene.you) - +(b.id === scene.you),
    )) {
      if (hero.out > 0 || (hero.side !== mine && hero.marks & MARK.unseen)) continue;
      const [x, y] = spot(hero.x, hero.z);
      this.#token(hero, x, y, mine, hero.id === scene.you, turn);
    }
    if (scene.flow.hashi !== "away") {
      const [x, y] = spot(scene.flow.hashiX, scene.flow.hashiZ);
      const lift = Math.floor(clock * 6) % 2 === 0 ? 3 : 0;
      this.#stamp("hashi", x, y - icon * 0.8 - lift, icon * 1.7, tone("yolk"), tone("ink"));
    }
    this.#pings = this.#pings.filter((ping) => ping.until > clock);
    for (const ping of this.#pings) {
      const [x, y] = spot(ping.x, ping.z);
      const size = Math.max(12, 15 * this.#unit);
      pen.fillStyle = tone("ink");
      pen.fillRect(x - size * 0.7 - 1.5, y - size * 2.2 - 1.5, size * 1.4 + 3, size * 1.4 + 3);
      pen.fillStyle = tone("yolk");
      pen.fillRect(x - size * 0.7, y - size * 2.2, size * 1.4, size * 1.4);
      pen.fillStyle = tone("ink");
      pen.font = `${size}px ${tone("head")}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(ping.glyph, x, y - size * 1.45);
    }
  }
}
