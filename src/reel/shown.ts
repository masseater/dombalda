import type { Session } from "#/play/index.ts";
import type { Side } from "#/rules/index.ts";

export interface Shown {
  readonly session: Session;
  readonly side: Side;
  beat(now: number): void;
}
