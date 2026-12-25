import { DurableObject } from "cloudflare:workers";
import { Brain, TEMPERS } from "#/brains/index.ts";
import { blankOwn, OPCODE, packFrame, SideFeed } from "#/net/index.ts";
import type { Ask, RoomCard, SeatCard, Stage, Told } from "#/net/index.ts";
import { AKA, arenaOf, HEROES, idle, INTENT, OWN, SHIRO, TICKS } from "#/rules/index.ts";
import type { Intent, OwnState } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import { Reader, Writer } from "#/wire/index.ts";

interface Chair {
  card: SeatCard;
  token: string;
  socket: WebSocket | undefined;
  brain: Brain;
  queue: Intent[];
  last: Intent;
  base: OwnState;
  fresh: boolean;
  away: number;
}

const ARENA = "straight";
const GATHER = { quick: 14_000, solo: 60_000, room: 180_000 } as const;
const LINGER = 90_000;
const DESERTED = 30_000;
const GRACE = 1500;

function rounded(own: OwnState): OwnState {
  const out = new Writer(96);
  OWN.write(out, own);
  return OWN.read(new Reader(out.done()));
}

function framed(code: number, body: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(body.length + 1);
  bytes[0] = code;
  bytes.set(body, 1);
  return bytes;
}

function askOf(text: string): Ask | undefined {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof body !== "object" || body === null || !("kind" in body)) return undefined;
  if (body.kind === "ready") return { kind: "ready" };
  if (body.kind === "hero" && "hero" in body) {
    const hero = HEROES.find((each) => each === body.hero);
    return hero ? { kind: "hero", hero } : undefined;
  }
  if (body.kind === "name" && "name" in body && typeof body.name === "string")
    return { kind: "name", name: Array.from(body.name.trim()).slice(0, 12).join("") };
  return undefined;
}

export class Table extends DurableObject<Env> {
  #chairs: Chair[] = [];
  #stage: Stage = "gather";
  #mode: keyof typeof GATHER = "quick";
  #code = "";
  #until = 0;
  #bout: Bout | undefined;
  #feeds = [new SideFeed(AKA), new SideFeed(SHIRO)] as const;
  #began = 0;
  #ticked = 0;
  #timer: ReturnType<typeof setInterval> | undefined;

  override fetch(request: Request): Response {
    const url = new URL(request.url);
    const token = url.searchParams.get("token") ?? "";
    if (this.#chairs.length === 0) this.#open(url.pathname.split("/").at(-1) ?? "");
    const chair =
      this.#chairs.find((each) => each.token === token) ??
      (this.#stage === "gather" ? this.#chairs.find((each) => each.token === "") : undefined);
    const pair = new WebSocketPair();
    const socket = pair[1];
    socket.accept();
    socket.binaryType = "arraybuffer";
    if (chair) this.#sit(chair, socket, token);
    else {
      const told: Told = { kind: "gone", why: this.#stage === "gather" ? "満席" : "終わった試合" };
      socket.send(JSON.stringify(told));
      socket.close(4001, "gone");
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  #sit(chair: Chair, socket: WebSocket, token: string): void {
    chair.socket?.close(4002, "別の画面で開いた");
    chair.token = token;
    chair.socket = socket;
    chair.card.human = true;
    chair.card.linked = true;
    chair.fresh = true;
    chair.queue = [];
    socket.addEventListener("message", (event) => {
      this.#hear(chair, socket, event.data);
    });
    const leave = () => {
      if (chair.socket !== socket) return;
      chair.socket = undefined;
      chair.card.linked = false;
      chair.away = Date.now();
      if (this.#stage === "gather") {
        chair.token = "";
        chair.card.human = false;
        chair.card.ready = false;
      }
      this.#tellAll();
    };
    socket.addEventListener("close", leave);
    socket.addEventListener("error", leave);
    this.#timer ??= setInterval(() => {
      this.#beat();
    }, 1000 / TICKS);
    this.#tellAll();
  }

  #open(name: string): void {
    this.#mode = name.startsWith("solo") ? "solo" : name.startsWith("room") ? "room" : "quick";
    this.#code = this.#mode === "room" ? (name.split("-")[1] ?? "").toUpperCase() : "";
    this.#until = Date.now() + GATHER[this.#mode];
    const seats = arenaOf(ARENA).seats;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    this.#chairs = Array.from({ length: seats * 2 }, (_, id) => ({
      card: {
        id,
        side: id % 2 === 0 ? AKA : SHIRO,
        hero: HEROES[(id + seed) % HEROES.length]!,
        name: "",
        human: false,
        ready: false,
        linked: false,
      },
      token: "",
      socket: undefined,
      brain: new Brain(TEMPERS.plain, ARENA, seed + id * 7919),
      queue: [],
      last: idle(),
      base: blankOwn(),
      fresh: true,
      away: 0,
    }));
  }

  #tellAll(): void {
    for (const chair of this.#chairs) {
      if (!chair.socket) continue;
      const card: RoomCard = {
        kind: "room",
        stage: this.#stage,
        arena: ARENA,
        code: this.#code,
        you: chair.card.id,
        left: Math.max(0, this.#until - Date.now()) / 1000,
        seats: this.#chairs.map((each) => each.card),
      };
      chair.socket.send(JSON.stringify(card));
    }
  }

  #hear(chair: Chair, socket: WebSocket, data: unknown): void {
    if (typeof data === "string") {
      const ask = data.length < 400 ? askOf(data) : undefined;
      if (ask) this.#grant(chair, ask);
      return;
    }
    if (!(data instanceof ArrayBuffer) || data.byteLength === 0 || data.byteLength > 64) return;
    const bytes = new Uint8Array(data);
    if (bytes[0] === OPCODE.ping) {
      const reply = bytes.slice();
      reply[0] = OPCODE.pong;
      socket.send(reply);
      return;
    }
    if (bytes[0] !== OPCODE.intent || this.#stage !== "play") return;
    try {
      chair.queue.push(INTENT.read(new Reader(bytes.subarray(1))));
    } catch {
      return;
    }
    while (chair.queue.length > 5) {
      const dropped = chair.queue.shift()!;
      chair.queue[0]!.keys |= dropped.keys;
      chair.queue[0]!.pick ||= dropped.pick;
    }
  }

  #grant(chair: Chair, ask: Ask): void {
    if (ask.kind === "name") chair.card.name = ask.name;
    if (this.#stage === "gather") {
      if (ask.kind === "hero") chair.card.hero = ask.hero;
      if (ask.kind === "ready") chair.card.ready = true;
    }
    this.#tellAll();
  }

  #beat(): void {
    const now = Date.now();
    const linked = this.#chairs.filter((chair) => chair.socket);
    if (this.#stage === "gather") {
      const all = linked.length > 0 && linked.every((chair) => chair.card.ready);
      const full = linked.length === this.#chairs.length || this.#mode === "solo";
      if (linked.length === 0) this.#stop();
      else if ((all && full) || now >= this.#until) this.#start(now);
      return;
    }
    if (this.#stage === "over") {
      if (linked.length === 0 || now >= this.#until) this.#stop();
      return;
    }
    if (linked.length === 0 && this.#chairs.every((chair) => now - chair.away > DESERTED)) {
      this.#stop();
      return;
    }
    const due = Math.floor(((now - this.#began) * TICKS) / 1000);
    if (due - this.#ticked > 15) this.#ticked = due - 1;
    while (this.#ticked < due && this.#stage === "play") {
      this.#ticked += 1;
      this.#step(now);
    }
  }

  #start(now: number): void {
    this.#stage = "play";
    this.#began = now;
    this.#ticked = 0;
    this.#bout = new Bout({
      arena: ARENA,
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
      seats: this.#chairs.map((chair) => ({
        side: chair.card.side,
        hero: chair.card.hero,
        human: chair.card.human,
      })),
    });
    this.#tellAll();
  }

  #intentOf(bout: Bout, chair: Chair, now: number): Intent {
    const playing = chair.socket !== undefined || (chair.card.human && now - chair.away < GRACE);
    if (!playing) {
      const intent = chair.brain.decide(bout.world, bout.world.heroes[chair.card.id]!);
      return { ...intent, seq: chair.last.seq };
    }
    const next = chair.queue.shift();
    if (!next) return { ...chair.last, keys: chair.last.keys & 1, pick: 0 };
    chair.last = next;
    return next;
  }

  #step(now: number): void {
    const bout = this.#bout!;
    bout.step(this.#chairs.map((chair) => this.#intentOf(bout, chair, now)));
    const own = (chair: Chair) => bout.world.heroes[chair.card.id]!;
    for (const side of [AKA, SHIRO] as const) {
      const crew = this.#chairs.filter((chair) => chair.card.side === side && chair.socket);
      const feed = this.#feeds[side];
      for (const chair of crew) {
        if (!chair.fresh) continue;
        chair.fresh = false;
        chair.base = blankOwn();
        chair.socket!.send(framed(OPCODE.whole, packFrame(feed.whole(), chair.base, chair.base)));
      }
      const shared = feed.next(bout.world);
      for (const chair of crew) {
        chair.socket!.send(framed(OPCODE.frame, packFrame(shared, own(chair), chair.base)));
        chair.base = rounded(own(chair));
      }
    }
    if (bout.world.flow.phase !== "over") return;
    this.#stage = "over";
    this.#until = now + LINGER;
    this.#tellAll();
  }

  #stop(): void {
    if (this.#timer !== undefined) clearInterval(this.#timer);
    this.#timer = undefined;
    for (const chair of this.#chairs) chair.socket?.close(1000, "おしまい");
    this.#chairs = [];
    this.#bout = undefined;
    this.#stage = "gather";
    this.#feeds = [new SideFeed(AKA), new SideFeed(SHIRO)];
  }
}
