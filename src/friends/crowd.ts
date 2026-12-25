import type { Parcel } from "#/net/index.ts";

const APP = "masseater.github.io/dombalda";
const SURE = { negotiated: true, id: 77 } as const;
const FAST = { negotiated: true, id: 78, ordered: false, maxRetransmits: 0 } as const;
const MOST = 8;
const CLOGGED = 16_384;
const HELLO = 0;
const HELLO_EVERY = 200;

export interface Peer {
  readonly id: number;
  readonly send: (parcel: Parcel) => void;
  readonly toss: (parcel: Parcel) => void;
}

export interface Meeting {
  readonly came: (peer: Peer) => void;
  readonly told: (peer: Peer, parcel: Parcel) => void;
  readonly went: (peer: Peer) => void;
}

export type Sight = "calling" | "alone" | "meeting" | "met";

export interface Crowd {
  readonly id: number;
  readonly sight: Sight;
  close(): void;
}

function hello(id: number): Parcel {
  const parcel = new Uint8Array(5);
  new DataView(parcel.buffer).setUint32(1, id);
  return parcel;
}

function shake(connection: RTCPeerConnection, id: number, meeting: Meeting): () => void {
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
  const send = (parcel: Parcel) => {
    if (sure.readyState === "open") sure.send(parcel);
  };
  const toss = (parcel: Parcel) => {
    if (fast.readyState === "open" && fast.bufferedAmount < CLOGGED) fast.send(parcel);
  };
  let peer: Peer | undefined;
  const greeting = setInterval(() => {
    send(hello(id));
  }, HELLO_EVERY);
  const hear = (parcel: Parcel) => {
    if (parcel[0] !== HELLO) {
      if (peer) meeting.told(peer, parcel);
    } else if (!peer && parcel.length === 5) {
      clearInterval(greeting);
      send(hello(id));
      peer = { id: new DataView(parcel.buffer).getUint32(1), send, toss };
      meeting.came(peer);
    }
  };
  const part = () => {
    clearInterval(greeting);
    const gone = peer;
    peer = undefined;
    if (gone) meeting.went(gone);
  };
  sure.addEventListener("close", part);
  return part;
}

export function meet(code: string, meeting: Meeting): Crowd {
  const id = crypto.getRandomValues(new Uint32Array(1))[0]!;
  const partings = new Map<string, () => void>();
  let present = 0;
  let found = false;
  let reached = () => false;
  let leave: (() => void) | undefined;
  const counted: Meeting = {
    ...meeting,
    came: (peer) => {
      present += 1;
      meeting.came(peer);
    },
    went: (peer) => {
      present -= 1;
      meeting.went(peer);
    },
  };

  class Finding extends RTCPeerConnection {
    override async setRemoteDescription(told?: RTCSessionDescriptionInit): Promise<void> {
      found = true;
      await super.setRemoteDescription(told!);
    }
  }

  async function enter(): Promise<void> {
    const { clearUserIdentity: forget, getRelaySockets, joinRoom } = await import("trystero");
    if (leave) return;
    forget(APP).catch(() => {});
    const relays = import.meta.env["VITE_RELAYS"] as string | undefined;
    const room = joinRoom(
      {
        appId: APP,
        password: code,
        identity: "none",
        maxUsers: MOST,
        rtcPolyfill: Finding,
        relayConfig: relays ? { urls: relays.split(",") } : { warnOnRelayFailure: false },
      },
      code,
    );
    leave = () => void room.leave();
    reached = () => Object.values(getRelaySockets()).some((socket) => socket.readyState === 1);
    room.onPeerJoin(
      ({ peerId }) => {
        const connection = room.getPeers()[peerId]?.connection;
        partings.get(peerId)?.();
        if (connection) partings.set(peerId, shake(connection, id, counted));
      },
      { replay: true },
    );
    room.onPeerLeave(({ peerId }) => {
      partings.get(peerId)?.();
      partings.delete(peerId);
    });
  }

  enter().catch(() => {});
  return {
    id,
    get sight() {
      if (present > 0) return "met";
      if (found) return "meeting";
      return reached() ? "alone" : "calling";
    },
    close: () => {
      const go = leave;
      leave = () => {};
      go?.();
    },
  };
}
