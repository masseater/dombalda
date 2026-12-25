import { DurableObject } from "cloudflare:workers";
import type { Ticket, Want } from "#/net/index.ts";

interface Open {
  table: string;
  born: number;
  seats: number;
  taken: number;
}

const GATHER = 9000;
const ROOM_LIFE = 3_600_000;
const LETTERS = "ACDEFHJKLMNPRTUVWXY3479";

function codeOf(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return [...bytes].map((byte) => LETTERS[byte % LETTERS.length]).join("");
}

function wantOf(body: unknown): Want | undefined {
  if (typeof body !== "object" || body === null || !("mode" in body)) return undefined;
  const { mode } = body;
  if (mode !== "quick" && mode !== "solo" && mode !== "room") return undefined;
  if (!("code" in body) || typeof body.code !== "string") return { mode };
  const code = body.code.toUpperCase();
  return /^[A-Z0-9]{4}$/.test(code) ? { mode, code } : undefined;
}

export class Hall extends DurableObject<Env> {
  #open: Open[] = [];
  #rooms = new Map<string, Open>();

  override async fetch(request: Request): Promise<Response> {
    const want = wantOf(await request.json().catch(() => undefined));
    if (!want) return new Response("読めない頼み", { status: 400 });
    const now = Date.now();
    this.#open = this.#open.filter((each) => now - each.born < GATHER && each.taken < each.seats);
    for (const [code, room] of this.#rooms)
      if (now - room.born > ROOM_LIFE) this.#rooms.delete(code);
    const table = this.#seat(want, now);
    if (!table) return new Response("その合言葉の席はない", { status: 404 });
    const ticket: Ticket = { table, token: crypto.randomUUID() };
    return Response.json(ticket);
  }

  #seat(want: Want, now: number): string | undefined {
    if (want.mode === "solo") return `solo-${crypto.randomUUID()}`;
    if (want.mode === "room") {
      if (want.code) return this.#rooms.get(want.code)?.table;
      let code = codeOf();
      while (this.#rooms.has(code)) code = codeOf();
      const table = `room-${code.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
      this.#rooms.set(code, { table, born: now, seats: 2, taken: 1 });
      return table;
    }
    const waiting = this.#open[0];
    if (waiting) {
      waiting.taken += 1;
      return waiting.table;
    }
    const table = `quick-${crypto.randomUUID()}`;
    this.#open.push({ table, born: now, seats: 2, taken: 1 });
    return table;
  }
}
