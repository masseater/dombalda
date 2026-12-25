import { blankOwn, blankSnapshot, OPCODE, readFrame } from "#/net/index.ts";
import type { Ask, Frame, Ticket, Told, Want } from "#/net/index.ts";
import { INTENT } from "#/rules/index.ts";
import type { HeroId, Intent } from "#/rules/index.ts";
import { Writer } from "#/wire/index.ts";
import { Teller } from "./host.ts";
import type { Host } from "./host.ts";

export async function seatFor(want: Want, from: string): Promise<Ticket> {
  const reply = await fetch(new URL("/api/play", from), {
    method: "POST",
    body: JSON.stringify(want),
  });
  if (!reply.ok) throw new Error(await reply.text());
  return (await reply.json()) as Ticket;
}

export class WireHost extends Teller implements Host {
  readonly #ticket: Ticket;
  readonly #from: string;
  #socket: WebSocket | undefined;
  #frame: Frame = { snapshot: blankSnapshot(), own: blankOwn() };
  #delay = 60;
  readonly #ping: ReturnType<typeof setInterval>;
  #closed = false;
  #tries = 0;

  constructor(ticket: Ticket, from: string) {
    super();
    this.#ticket = ticket;
    this.#from = from;
    this.#link();
    this.#ping = setInterval(() => {
      const out = new Writer(8);
      out.u8(OPCODE.ping);
      out.u32(Math.round(performance.now()) >>> 0);
      this.#post(out.done());
    }, 1000);
  }

  #link(): void {
    const at = new URL(`/api/table/${this.#ticket.table}`, this.#from);
    at.protocol = at.protocol === "https:" ? "wss:" : "ws:";
    at.searchParams.set("token", this.#ticket.token);
    const socket = new WebSocket(at);
    socket.binaryType = "arraybuffer";
    this.#socket = socket;
    socket.addEventListener("open", () => {
      this.#tries = 0;
    });
    socket.addEventListener("message", (event: MessageEvent<string | ArrayBuffer>) => {
      this.#hear(event.data);
    });
    socket.addEventListener("close", (event) => {
      if (this.#closed || socket !== this.#socket) return;
      if (event.code === 1000 || event.code === 4001 || event.code === 4002 || this.#tries > 12) {
        this.#leave(event.reason || "接続が切れた");
        return;
      }
      this.#tries += 1;
      setTimeout(
        () => {
          if (!this.#closed) this.#link();
        },
        Math.min(3000, 150 * this.#tries * this.#tries),
      );
    });
  }

  #leave(why: string): void {
    this.close();
    this.toGone(why);
  }

  #hear(data: string | ArrayBuffer): void {
    if (typeof data === "string") {
      const told = JSON.parse(data) as Told;
      if (told.kind === "gone") this.#leave(told.why);
      else {
        this.card = told;
        this.toRoom(told);
      }
      return;
    }
    const bytes = new Uint8Array(data);
    if (bytes[0] === OPCODE.pong) {
      const sent = new DataView(data).getUint32(1);
      this.#delay += (performance.now() - sent - this.#delay) * 0.3;
      return;
    }
    if (bytes[0] === OPCODE.whole) this.#frame = { snapshot: blankSnapshot(), own: blankOwn() };
    this.#frame = readFrame(bytes.subarray(1), this.#frame);
    if (bytes[0] === OPCODE.frame) this.toFrame(this.#frame, performance.now());
  }

  #post(data: string | Uint8Array<ArrayBuffer>): void {
    if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send(data);
  }

  #ask(ask: Ask): void {
    this.#post(JSON.stringify(ask));
  }

  choose(hero: HeroId): void {
    this.#ask({ kind: "hero", hero });
  }

  ready(): void {
    this.#ask({ kind: "ready" });
  }

  name(name: string): void {
    this.#ask({ kind: "name", name });
  }

  send(intent: Intent): void {
    const out = new Writer(16);
    out.u8(OPCODE.intent);
    INTENT.write(out, intent);
    this.#post(out.done());
  }

  delay(): number {
    return this.#delay;
  }

  cut(): void {
    this.#socket?.close(3000);
  }

  close(): void {
    this.#closed = true;
    clearInterval(this.#ping);
    this.#socket?.close(1000);
  }
}
