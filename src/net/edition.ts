import { kitOf } from "#/heroes/index.ts";
import * as rules from "#/rules/index.ts";
import { createWorld } from "#/sim/index.ts";
import { ASK, ROOM } from "./room.ts";

function shapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.length > 0 ? [shapeOf(value[0])] : [];
  if (typeof value !== "object" || value === null || ArrayBuffer.isView(value)) return typeof value;
  return Object.entries(value).map(([name, part]) => [name, shapeOf(part)]);
}

function hashOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193);
  return hash >>> 0;
}

export const EDITION = hashOf(
  JSON.stringify([
    rules,
    rules.HEROES.map(kitOf),
    ROOM.form,
    ASK.form,
    shapeOf(createWorld({ seed: 0, seats: [{ side: rules.AKA, hero: "ebi", human: false }] })),
  ]),
);
