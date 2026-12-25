import { EDITION, goneFor, knockIn, knockWith } from "#/net/index.ts";
import type { Ear, Gone, Link, Parcel, Visitor } from "#/net/index.ts";

const APP = "masseater.github.io/dombalda";
const SURE = { negotiated: true, id: 77 } as const;
const FAST = { negotiated: true, id: 78, ordered: false, maxRetransmits: 0 } as const;
const CROWD = 8;
const CLOGGED = 16_384;
const LETTERS = "ACDEFHJKLMNPRTUVWXY3479";
const PATIENCE = 25_000;
const KNOCK_EVERY = 400;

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
      maxUsers: CROWD,
      relayConfig: relays ? { urls: relays.split(",") } : { warnOnRelayFailure: false },
    },
    code,
  );
}

function piped(connection: RTCPeerConnection, hear: (parcel: Parcel) => void) {
  const open = (name: string, how: RTCDataChannelInit) => {
    const channel = connection.createDataChannel(name, how);
    channel.binaryType = "arraybuffer";
    channel.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
      if (data instanceof ArrayBuffer) hear(new Uint8Array(data));
    });
    return channel;
  };
  const sure = open("sure", SURE);
  const fast = open("fast", FAST);
  const link: Link = {
    send: (parcel) => {
      if (sure.readyState === "open") sure.send(parcel);
    },
    toss: (parcel) => {
      if (fast.readyState === "open" && fast.bufferedAmount < CLOGGED) fast.send(parcel);
    },
    close: () => {
      sure.close();
      fast.close();
    },
  };
  return { sure, link };
}

export async function openDoor(sit: (token: string, link: Link) => Ear): Promise<Door> {
  const code = codeOf();
  const room = await enter(code);
  room.onPeerJoin(
    ({ peerId }) => {
      const connection = room.getPeers()[peerId]?.connection;
      if (!connection) return;
      let ear: Ear | undefined;
      const { sure, link } = piped(connection, (parcel) => {
        if (ear) {
          ear.hear(parcel);
          return;
        }
        const knock = knockIn(parcel);
        if (!knock) return;
        if (knock.edition === EDITION) ear = sit(knock.token, link);
        else link.send(goneFor("version"));
      });
      sure.addEventListener("close", () => {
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

export async function visit(code: string, token: string, visitor: Visitor): Promise<void> {
  const room = await enter(code);
  let waiting = 0;
  const wait = (why: Gone) => {
    window.clearTimeout(waiting);
    waiting = window.setTimeout(() => {
      void room.leave();
      visitor.leave(why);
    }, PATIENCE);
  };
  wait("unknown");
  room.onPeerJoin(
    ({ peerId }) => {
      const connection = room.getPeers()[peerId]?.connection;
      if (!connection) return;
      let seated = false;
      const { sure, link } = piped(connection, (parcel) => {
        if (knockIn(parcel)) return;
        if (!seated) {
          seated = true;
          window.clearTimeout(waiting);
          visitor.join({
            ...link,
            close: () => {
              void room.leave();
            },
          });
        }
        visitor.hear(parcel);
      });
      const knocking = window.setInterval(() => {
        if (seated || sure.readyState === "closed") window.clearInterval(knocking);
        else link.send(knockWith({ edition: EDITION, token }));
      }, KNOCK_EVERY);
      sure.addEventListener("close", () => {
        if (!seated) return;
        visitor.lose();
        wait("left");
      });
    },
    { replay: true },
  );
}
