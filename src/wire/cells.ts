import type { Reader, Writer } from "./bytes.ts";

export function writeCells(out: Writer, now: Uint8Array, base: Uint8Array): void {
  let last = 0;
  const same = (at: number) => now[at] === base[at];
  for (let at = 0; at < now.length; at++) {
    if (same(at)) continue;
    let end = at + 1;
    while (end < now.length && end - at < 255 && !(same(end) && same(end + 1) && same(end + 2)))
      end++;
    for (; at - last > 255; last += 255) out.uint(2, 0xff00);
    out.uint(1, at - last);
    out.uint(1, end - at);
    for (let cell = at; cell < end; cell += 2)
      out.uint(1, (now[cell]! << 4) | (cell + 1 < end ? now[cell + 1]! : 0));
    last = end;
    at = end - 1;
  }
  out.uint(2, 0);
}

export function readCells(from: Reader, base: Uint8Array, into: Uint8Array): void {
  into.set(base);
  let at = 0;
  for (;;) {
    const skip = from.uint(1);
    const count = from.uint(1);
    if (skip === 0 && count === 0) return;
    at += skip;
    for (let read = 0; read < count; read += 2) {
      const pair = from.uint(1);
      into[at + read] = pair >> 4;
      if (read + 1 < count) into[at + read + 1] = pair & 15;
    }
    at += count;
  }
}
