import type { Mover } from "./motion.ts";
import { Plain } from "./plain.ts";

export const kanjo: Mover = (rig, effects) => new Plain(rig, effects);
