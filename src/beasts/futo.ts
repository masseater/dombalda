import type { Mover } from "./motion.ts";
import { Plain } from "./plain.ts";

export const futo: Mover = (rig, effects) => new Plain(rig, effects);
