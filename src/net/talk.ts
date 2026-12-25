import { readable, text, Writer } from "#/wire/index.ts";
import type { Codec } from "#/wire/index.ts";
import { EDITION } from "./edition.ts";
import { CLAIM, OPCODE, parcelOf, TALK } from "./room.ts";
import type { Claim, Parcel, Talk } from "./room.ts";

const TOKEN = text(36);

function heard<T>(parcel: Parcel, codec: Codec<T>): T | undefined {
  return readable(parcel, (from) => {
    from.uint(1);
    return codec.read(from);
  });
}

export function claimWith(claim: Claim, edition = EDITION): Parcel {
  const out = new Writer(16);
  out.uint(1, OPCODE.claim);
  out.uint(4, edition);
  CLAIM.write(out, claim);
  return out.done();
}

export function claimIn(parcel: Parcel): Claim | "version" | undefined {
  return readable(parcel, (from) => {
    from.uint(1);
    if (from.uint(4) === EDITION) return CLAIM.read(from);
    from.bytes(from.left);
    return "version";
  });
}

export function knockWith(token: string): Parcel {
  return parcelOf(OPCODE.knock, TOKEN, token);
}

export function knockIn(parcel: Parcel): string | undefined {
  return heard(parcel, TOKEN);
}

export function talkWith(talk: Talk): Parcel {
  return parcelOf(OPCODE.talk, TALK, talk);
}

export function talkIn(parcel: Parcel): Talk | undefined {
  return heard(parcel, TALK);
}
