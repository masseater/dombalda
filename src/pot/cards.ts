import { attribute, frontFacing, select, texture, uv } from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
} from "three/webgpu";
import { f1, f3, flat, paintOf } from "#/gloss/index.ts";
import type { Point } from "#/mold/index.ts";

type Pen = CanvasRenderingContext2D;

interface Print {
  wide: number;
  high: number;
  draw: (pen: Pen, wide: number, high: number) => void;
}

export interface Card {
  print: Print;
  at: Point;
  turn?: number;
  lean?: number;
  wide: number;
  high: number;
  light: number;
}

const HEAD = '"Dela Gothic One"';
const HAND = '"Yusei Magic"';
const SHEET = 2048;
const SLATE = ["本日のおすすめ", "ぶり大根", "牡蠣フライ", "湯豆腐", "おしるこ"] as const;

export async function inked(words: string): Promise<void> {
  await Promise.all([
    document.fonts.load(`46px ${HAND}`, words + SLATE.join("")),
    document.fonts.load(`58px ${HEAD}`, "¥0123456789,準備中"),
  ]);
}

function packed(prints: readonly Print[]): { spots: Map<Print, Point>; high: number } {
  const spots = new Map<Print, Point>();
  let x = 0;
  let y = 0;
  let tall = 0;
  for (const print of prints.toSorted((a, b) => b.high - a.high)) {
    if (x + print.wide > SHEET) {
      x = 0;
      y += tall;
      tall = 0;
    }
    spots.set(print, [x, y, 0]);
    x += print.wide;
    tall = Math.max(tall, print.high);
  }
  return { spots, high: y + tall };
}

export function printed(cards: readonly Card[]): Mesh {
  const { spots, high } = packed([...new Set(cards.map((card) => card.print))]);
  const canvas = document.createElement("canvas");
  canvas.width = SHEET;
  canvas.height = high;
  const pen = canvas.getContext("2d")!;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const [print, [x, y]] of spots) {
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.rect(0, 0, print.wide, print.high);
    pen.clip();
    print.draw(pen, print.wide, print.high);
    pen.restore();
  }
  const points: number[] = [];
  const uvs: number[] = [];
  const lights: number[] = [];
  const faces: number[] = [];
  cards.forEach(({ print, at, turn = 0, lean = 0, wide, high: tall, light }, nth) => {
    const [left, top] = spots.get(print)!;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      const x = (u - 0.5) * wide;
      const y = (0.5 - v) * tall;
      const back = -Math.sin(lean) * y;
      points.push(
        at[0] + Math.cos(turn) * x + Math.sin(turn) * back,
        at[1] + Math.cos(lean) * y,
        at[2] - Math.sin(turn) * x + Math.cos(turn) * back,
      );
      uvs.push((left + u * print.wide) / SHEET, 1 - (top + v * print.high) / high);
      lights.push(light);
    }
    faces.push(...[0, 2, 1, 1, 2, 3].map((corner) => nth * 4 + corner));
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  shape.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  shape.setAttribute("light", new BufferAttribute(new Float32Array(lights), 1));
  shape.setIndex(faces);
  shape.computeBoundingSphere();
  const map = new CanvasTexture(canvas);
  map.colorSpace = "srgb";
  map.anisotropy = 8;
  const material = new MeshBasicNodeMaterial();
  material.colorNode = f3(
    select(frontFacing, f3(texture(map, uv()).rgb), flat(paintOf(0xb9a988))),
  ).mul(f1(attribute("light", "float")));
  material.side = DoubleSide;
  return new Mesh(shape, material);
}

function upright(pen: Pen, text: string, x: number, y: number, size: number, step: number): void {
  pen.font = `${size.toString()}px ${HAND}`;
  Array.from(text, (letter, row) => {
    pen.save();
    pen.translate(x, y + row * step);
    if (letter === "ー") pen.rotate(Math.PI / 2);
    pen.fillText(letter, 0, 0);
    pen.restore();
  });
}

export function strip(name: string, price: string): Print {
  return {
    wide: 96,
    high: 288,
    draw: (pen, wide, high) => {
      pen.fillStyle = "#fbf4e0";
      pen.fillRect(0, 0, wide, high);
      pen.strokeStyle = "#b8301c";
      pen.lineWidth = 5;
      pen.strokeRect(6, 6, wide - 12, high - 12);
      pen.fillStyle = "#1c1410";
      const step = Math.min(52, 178 / Array.from(name).length);
      upright(pen, name, wide / 2, 18 + step * 0.62, step * 0.96, step);
      pen.fillStyle = "#b8301c";
      upright(pen, price, wide / 2, high - 22 - 20 * (price.length - 1), 21, 20);
    },
  };
}

export function tag(name: string, price: string): Print {
  return {
    wide: 384,
    high: 192,
    draw: (pen, wide, high) => {
      pen.fillStyle = "#fbf5e6";
      pen.fillRect(0, 0, wide, high);
      pen.strokeStyle = "#b8301c";
      pen.lineWidth = 6;
      pen.strokeRect(9, 9, wide - 18, high - 18);
      pen.fillStyle = "#1c1f1a";
      pen.font = `46px ${HAND}`;
      pen.fillText(name, wide / 2, high * 0.33, wide - 44);
      pen.fillStyle = "#b8301c";
      pen.font = `58px ${HEAD}`;
      pen.fillText(`¥${price}`, wide / 2, high * 0.68, wide - 44);
    },
  };
}

export function plate(text: string): Print {
  return {
    wide: 320,
    high: 128,
    draw: (pen, wide, high) => {
      pen.fillStyle = "#c79a5c";
      pen.fillRect(0, 0, wide, high);
      pen.fillStyle = "#b3854a";
      for (let at = 0; at < 9; at++) pen.fillRect(0, 8 + at * 14, wide, 3);
      pen.strokeStyle = "#4a2c14";
      pen.lineWidth = 7;
      pen.strokeRect(5, 5, wide - 10, high - 10);
      pen.fillStyle = "#1c1410";
      pen.font = `78px ${HEAD}`;
      pen.fillText(text, wide / 2, high * 0.53, wide - 40);
    },
  };
}

export const slate: Print = {
  wide: 256,
  high: 320,
  draw: (pen, wide, high) => {
    pen.fillStyle = "#8a5a30";
    pen.fillRect(0, 0, wide, high);
    pen.fillStyle = "#24352a";
    pen.fillRect(12, 12, wide - 24, high - 24);
    pen.fillStyle = "#f3efdc";
    pen.font = `33px ${HAND}`;
    pen.fillText(SLATE[0], wide / 2, 50);
    pen.fillRect(38, 74, wide - 76, 3);
    pen.font = `38px ${HAND}`;
    SLATE.slice(1).forEach((line, at) => {
      pen.fillStyle = at === 1 ? "#f2c14e" : "#f3efdc";
      pen.fillText(line, wide / 2, 118 + at * 58, wide - 50);
    });
  },
};

export const wayOut: Print = {
  wide: 256,
  high: 128,
  draw: (pen, wide, high) => {
    pen.fillStyle = "#1f8f52";
    pen.fillRect(0, 0, wide, high);
    pen.fillStyle = "#f2f6ec";
    pen.fillRect(146, 14, 74, high - 28);
    pen.strokeStyle = "#f2f6ec";
    pen.lineCap = "round";
    pen.lineJoin = "round";
    const limb = (thick: number, ...spots: readonly (readonly [number, number])[]) => {
      pen.lineWidth = thick;
      pen.beginPath();
      for (const [x, y] of spots) pen.lineTo(x, y);
      pen.stroke();
    };
    pen.beginPath();
    pen.arc(112, 26, 12, 0, Math.PI * 2);
    pen.fill();
    limb(15, [100, 48], [84, 78]);
    limb(15, [84, 78], [106, 92], [98, 114]);
    limb(15, [84, 78], [66, 98], [38, 98]);
    limb(11, [102, 48], [124, 62], [140, 50]);
    limb(11, [98, 46], [72, 48], [60, 66]);
  },
};
