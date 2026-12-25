import { readable, struct, text, u32, u8, union, Writer } from "#/wire/index.ts";
import type { Codec, TypeOf } from "#/wire/index.ts";
import { EDITION } from "./edition.ts";
import { OPCODE, parcelOf } from "./room.ts";
import type { Parcel } from "./room.ts";

const TOKEN = text(36);

const CLAIM = struct({ company: u8, tick: u32 });
export type Claim = TypeOf<typeof CLAIM>;

const TALK = union({
  lost: struct({ seat: u8 }),
  here: struct({}),
  rest: struct({}),
  yield: struct({}),
});
export type Talk = TypeOf<typeof TALK>;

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
