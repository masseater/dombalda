import { kitOf } from "#/heroes/index.ts";
import { minutes, tone, yen } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import { AKA } from "#/rules/index.ts";
import { mineOf, RESULTS, resultOf } from "./bill.ts";
import type { Bill } from "./bill.ts";
import { HEAT } from "./heat.ts";

const WIDE = 1080;
const HIGH = 1350;
const SKY = 760;
const TOOTH = 30;
const EDGE = 60;
const HANDOVER = 60_000;
const ADDRESS = "masseater.github.io/dombalda";

type Pen = CanvasRenderingContext2D;

function write(
  pen: Pen,
  text: string,
  [x, y, size]: readonly [number, number, number],
  font: "head" | "hand",
  align: CanvasTextAlign = "left",
): void {
  pen.font = size.toString() + "px " + tone(font);
  pen.textAlign = align;
  pen.fillText(text, x, y);
}

function covered(pen: Pen, picture: ImageBitmap): void {
  const scale = Math.max(WIDE / picture.width, (SKY + TOOTH) / picture.height);
  const wide = picture.width * scale;
  const high = picture.height * scale;
  pen.drawImage(picture, (WIDE - wide) / 2, (SKY + TOOTH - high) / 2, wide, high);
}

function torn(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(0, HIGH);
  for (let x = 0; x <= WIDE; x += TOOTH)
    pen.lineTo(x, SKY + ((x / TOOTH) % 2 === 0 ? 0 : TOOTH * 0.7));
  pen.lineTo(WIDE, HIGH);
  pen.fill();
}

function tide(pen: Pen, shares: readonly number[], top: number, high: number): void {
  const wide = WIDE - EDGE * 2;
  pen.fillStyle = tone("ink");
  pen.fillRect(EDGE - 5, top - 5, wide + 10, high + 10);
  pen.fillStyle = tone("shiro");
  pen.fillRect(EDGE, top, wide, high);
  pen.fillStyle = tone("aka");
  pen.beginPath();
  pen.moveTo(EDGE, top + high);
  shares.forEach((share, at) => {
    pen.lineTo(EDGE + (at / Math.max(1, shares.length - 1)) * wide, top + high * (1 - share));
  });
  pen.lineTo(EDGE + wide, top + high);
  pen.fill();
}

export async function develop(picture: ImageBitmap, bill: Bill, faces: Faces): Promise<File> {
  const mine = mineOf(bill);
  const result = resultOf(bill.flow.winner, mine.side);
  const name = kitOf(mine.hero).name;
  const counts = [
    ["倒", mine.kills],
    ["敗", mine.deaths],
    ["助", mine.assists],
  ] as const;
  const words = [
    RESULTS[result],
    name,
    HEAT[bill.temper],
    counts.map(([word]) => word).join(""),
    "DOMBALDA0123456789:¥,",
  ].join("");
  await Promise.all(
    [tone("head"), tone("hand")].map((font) => document.fonts.load("40px " + font, words)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = HIGH;
  const pen = canvas.getContext("2d")!;
  covered(pen, picture);
  pen.fillStyle = tone("paper");
  torn(pen);
  pen.fillStyle = tone(mine.side === AKA ? "aka" : "shiro-dark");
  pen.fillRect(EDGE, SKY + 62, 216, 216);
  pen.drawImage(faces.of(mine.hero, mine.side), EDGE, SKY + 62, 216, 216);
  pen.fillStyle = tone("ink");
  write(pen, RESULTS[result], [EDGE + 250, SKY + 172, 118], "head");
  write(pen, name, [EDGE + 256, SKY + 246, 48], "hand");
  write(pen, yen(mine.price), [WIDE - EDGE, SKY + 128, 58], "head", "right");
  write(
    pen,
    HEAT[bill.temper] + "  " + minutes(bill.flow.clock),
    [WIDE - EDGE, SKY + 186, 38],
    "hand",
    "right",
  );
  write(
    pen,
    counts.map(([word, count]) => word + " " + count.toString()).join("  "),
    [WIDE - EDGE, SKY + 246, 44],
    "hand",
    "right",
  );
  tide(pen, bill.shares, SKY + 318, 116);
  pen.fillStyle = tone("ink");
  write(pen, "DOMBALDA", [EDGE, HIGH - 56, 62], "head");
  write(pen, ADDRESS, [WIDE - EDGE, HIGH - 58, 32], "hand", "right");
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  return new File([blob!], "dombalda.png", { type: "image/png" });
}

export async function hand(file: File): Promise<void> {
  const parcel = { files: [file], title: "DOMBALDA" };
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.(parcel)) {
    await navigator.share(parcel).catch(() => {});
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(link.href);
  }, HANDOVER);
}
