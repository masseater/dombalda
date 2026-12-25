import { clamp } from "#/math.ts";
import { INTENT, KEY } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";
import { struct, u16, u32, u8 } from "#/wire/index.ts";
import type { Reader, TypeOf, Writer } from "#/wire/index.ts";

const HEAD = struct({ round: u8, ack: u32, stamp: u16 });
export type OrderHead = TypeOf<typeof HEAD>;
export const ORDER = HEAD.form;

export interface Order extends OrderHead {
  intents: Intent[];
}

const MOST = 40;
const REACH = 60;
const PRESS = 0xff & ~KEY.attack;
const rows = [new Uint32Array(INTENT.size), new Uint32Array(INTENT.size)] as const;

export function ahead(seq: number, of: number): number {
  const gap = (seq - of) & 0xffff;
  return gap < 0x8000 ? gap : gap - 0x10000;
}

export function writeOrder(out: Writer, head: OrderHead, intents: readonly Intent[]): void {
  const from = Math.max(0, intents.length - MOST);
  HEAD.write(out, head);
  out.uint(1, intents.length - from);
  if (intents.length === from) return;
  out.uint(2, intents[from]!.seq);
  rows[1].fill(0);
  for (let at = from; at < intents.length; at++) {
    const row = rows[((at - from) & 1) as 0 | 1];
    INTENT.pack(intents[at]!, row, 0);
    row[0] = 0;
    INTENT.writeChange(out, row, 0, rows[((at - from + 1) & 1) as 0 | 1], 0);
  }
}

function tamed(intent: Intent): Intent {
  const push = Math.sqrt(intent.moveX * intent.moveX + intent.moveZ * intent.moveZ);
  if (push > 1) {
    intent.moveX /= push;
    intent.moveZ /= push;
  }
  intent.reach = clamp(intent.reach, 0, REACH);
  return intent;
}

export function readOrder(from: Reader): Order {
  const head = HEAD.read(from);
  const count = from.uint(1);
  if (count > MOST) throw new RangeError("多すぎる");
  const intents: Intent[] = [];
  const first = count > 0 ? from.uint(2) : 0;
  rows[1].fill(0);
  for (let at = 0; at < count; at++) {
    const row = rows[(at & 1) as 0 | 1];
    if (!INTENT.readChange(from, row, 0, rows[((at + 1) & 1) as 0 | 1], 0))
      throw new RangeError("空の入力");
    const intent = tamed(INTENT.unpack(row, 0));
    intent.seq = (first + at) & 0xffff;
    intents.push(intent);
  }
  return { ...head, intents };
}

export function presses(intent: Intent): boolean {
  return (intent.keys & PRESS) !== 0 || intent.pick !== 0 || intent.call !== "none";
}

export function joined(late: Intent, next: Intent): Intent {
  const aimed = (late.keys & PRESS) !== 0 && (next.keys & PRESS) === 0 ? late : next;
  return {
    seq: next.seq,
    moveX: aimed.moveX,
    moveZ: aimed.moveZ,
    aim: aimed.aim,
    reach: aimed.reach,
    keys: next.keys | (late.keys & PRESS),
    pick: next.pick || late.pick,
    call: next.call === "none" ? late.call : next.call,
  };
}

export function repeated(last: Intent, seq: number): Intent {
  return { ...last, seq, keys: last.keys & KEY.attack, pick: 0, call: "none" };
}
