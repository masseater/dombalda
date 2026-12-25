import { RepeatWrapping } from "three/webgpu";
import type { DataTexture } from "three/webgpu";
import { TAU } from "#/math.ts";
import { diceOf } from "#/rules/index.ts";
import type { Dice } from "#/rules/index.ts";
import { pictured } from "./picture.ts";
import type { Pen } from "./picture.ts";

const SIDE = 1024;

type Draw = (pen: Pen, dice: Dice) => void;

const oval = (pen: Pen, x: number, y: number, a: number, b: number) => {
  pen.beginPath();
  pen.ellipse(x, y, a, b, 0, 0, TAU);
};

const leek: Draw = (pen) => {
  pen.fillStyle = "#4c8f33";
  oval(pen, 0, 0, 21, 13);
  pen.fill();
  pen.fillStyle = "#dfe8b0";
  oval(pen, 0, 0, 16, 9);
  pen.fill();
  pen.fillStyle = "#8fbf55";
  oval(pen, 1, 0, 9, 4.5);
  pen.fill();
};

const carrot: Draw = (pen) => {
  pen.fillStyle = "#e0661c";
  pen.beginPath();
  for (let at = 0; at <= 40; at++) {
    const turn = (at / 40) * TAU;
    const far = 21 + Math.cos(turn * 5) * 5;
    pen.lineTo(Math.cos(turn) * far, Math.sin(turn) * far);
  }
  pen.fill();
  pen.fillStyle = "#f29a3e";
  oval(pen, 0, 0, 7, 7);
  pen.fill();
};

const kelp: Draw = (pen) => {
  pen.fillStyle = "#33401f";
  pen.beginPath();
  pen.roundRect(-44, -11, 88, 22, 6);
  pen.fill();
};

const enoki: Draw = (pen, dice) => {
  pen.lineCap = "round";
  for (let at = 0; at < 13; at++) {
    const lean = (at - 6) * 3.4 + dice.between(-2, 2);
    const long = dice.between(34, 52);
    pen.strokeStyle = "#fff3d2";
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo((at - 6) * 1.2, 20);
    pen.quadraticCurveTo(lean * 0.4, -6, lean, 20 - long);
    pen.stroke();
    pen.fillStyle = "#e8cf98";
    oval(pen, lean, 20 - long, 4, 3.4);
    pen.fill();
  }
};

const noodle: Draw = (pen, dice) => {
  pen.lineCap = "round";
  pen.strokeStyle = "#fffaf0";
  pen.lineWidth = 3.4;
  for (let at = 0; at < 5; at++) {
    pen.beginPath();
    pen.moveTo(-60, at * 6 - 12);
    pen.bezierCurveTo(-20, dice.between(-46, 46), 20, dice.between(-46, 46), 60, at * 6 - 12);
    pen.stroke();
  }
};

const curdSkin: Draw = (pen) => {
  pen.fillStyle = "#c98f3e";
  pen.beginPath();
  pen.roundRect(-24, -15, 48, 30, 5);
  pen.fill();
  pen.fillStyle = "#edc67c";
  pen.beginPath();
  pen.roundRect(-19, -10, 38, 20, 4);
  pen.fill();
};

const LAID: readonly Draw[] = [noodle, kelp, enoki, curdSkin, leek, carrot, leek, enoki, leek];

function strewn(pen: Pen): void {
  const dice = diceOf(23);
  for (let at = 0; at < 118; at++) {
    const x = dice.next() * SIDE;
    const y = dice.next() * SIDE;
    const turn = dice.next() * TAU;
    const seed = at + 100;
    for (const dx of [-SIDE, 0, SIDE])
      for (const dy of [-SIDE, 0, SIDE]) {
        pen.save();
        pen.translate(x + dx, y + dy);
        pen.rotate(turn);
        LAID[at % LAID.length]!(pen, diceOf(seed));
        pen.restore();
      }
  }
}

let map: DataTexture | undefined;

export function sunkMap(): DataTexture {
  if (map) return map;
  map = pictured(SIDE, SIDE, strewn);
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  return map;
}
