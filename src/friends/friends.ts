import type { Ear, Link, Parcel } from "#/net/index.ts";
import { CREW } from "#/rules/index.ts";

const APP = "masseater.github.io/dombalda";
const CHANNEL = { negotiated: true, id: 77 } as const;
const LETTERS = "ACDEFHJKLMNPRTUVWXY3479";
const TOKEN = /^[0-9a-f-]{36}$/;
const PATIENCE = 25_000;
const KNOCK = 400;

export interface Door {
  readonly code: string;
  close(): void;
}

export const CODE = { length: 5, pattern: /^[A-Z0-9]{5}$/ } as const;

function codeOf(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE.length));
  return [...bytes].map((byte) => LETTERS[byte % LETTERS.length]).join("");
}

async function enter(code: string) {
  const { joinRoom } = await import("trystero");
  const relays = import.meta.env["VITE_RELAYS"] as string | undefined;
  return joinRoom(
    {
      appId: APP,
      password: code,
      identity: "none",
      maxUsers: CREW,
      relayConfig: relays ? { urls: relays.split(",") } : { warnOnRelayFailure: false },
    },
    code,
  );
}

function piped(connection: RTCPeerConnection, hear: (parcel: Parcel) => void) {
  const channel = connection.createDataChannel("pot", CHANNEL);
  channel.binaryType = "arraybuffer";
  channel.addEventListener("message", ({ data }: MessageEvent<string | ArrayBuffer>) => {
    hear(typeof data === "string" ? data : new Uint8Array(data));
  });
  const link: Link = {
    send: (parcel) => {
      if (channel.readyState !== "open") return;
      if (typeof parcel === "string") channel.send(parcel);
      else channel.send(parcel);
    },
    close: () => {
      channel.close();
    },
  };
  return { channel, link };
}

export async function openDoor(sit: (token: string, link: Link) => Ear): Promise<Door> {
  const code = codeOf();
  const room = await enter(code);
  room.onPeerJoin(
    ({ peerId }) => {
      const connection = room.getPeers()[peerId]?.connection;
      if (!connection) return;
      let ear: Ear | undefined;
      const { channel, link } = piped(connection, (parcel) => {
        if (ear) ear.hear(parcel);
        else if (typeof parcel === "string" && TOKEN.test(parcel)) ear = sit(parcel, link);
      });
      channel.addEventListener("close", () => {
        ear?.leave();
      });
    },
    { replay: true },
  );
  return {
    code,
    close: () => {
      void room.leave();
    },
  };
}

export interface Visitor {
  join(link: Link): void;
  hear(parcel: Parcel): void;
  leave(why: string): void;
}

export async function visit(code: string, token: string, visitor: Visitor): Promise<void> {
  const room = await enter(code);
  let waiting = 0;
  const wait = (why: string) => {
    window.clearTimeout(waiting);
    waiting = window.setTimeout(() => {
      void room.leave();
      visitor.leave(why);
    }, PATIENCE);
  };
  wait("その合言葉の鍋は見つからない");
  room.onPeerJoin(
    ({ peerId }) => {
      const connection = room.getPeers()[peerId]?.connection;
      if (!connection) return;
      let seated = false;
      const { channel, link } = piped(connection, (parcel) => {
        if (!seated) {
          seated = true;
          window.clearTimeout(waiting);
          visitor.join({
            send: (sent) => {
              link.send(sent);
            },
            close: () => {
              void room.leave();
            },
          });
        }
        visitor.hear(parcel);
      });
      const knocking = window.setInterval(() => {
        if (seated || channel.readyState === "closed") window.clearInterval(knocking);
        else link.send(token);
      }, KNOCK);
      channel.addEventListener("close", () => {
        if (seated) wait("鍋の主が席を立った");
      });
    },
    { replay: true },
  );
}
