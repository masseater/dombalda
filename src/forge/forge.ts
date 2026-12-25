import type { Head } from "#/parcel/index.ts";
import type { Draft } from "./blueprint.ts";
import { gleam } from "./gleam.ts";
import { hollow } from "./hollow.ts";
import { Kit } from "./kit.ts";
import { pack } from "./pack.ts";
import { shade } from "./shade.ts";

const FINE = { far: 3.2, least: 0.9, most: 9, step: 0.13, rounds: 3, rays: 40 };
const COARSE = { far: 3.2, least: 3, most: 14, step: 0.3, rounds: 1, rays: 40 };

export interface Forged {
  file: Uint8Array;
  head: Head;
  secs: number;
}

export async function forge(draft: Draft): Promise<Forged> {
  const from = performance.now();
  const kit = new Kit(0);
  const levels = [kit, new Kit(1, kit)].map((each) => {
    const plan = draft(each);
    if (plan.hollow) hollow(plan.body);
    const ao = shade(plan.body, { ...(each.fine ? FINE : COARSE), ...plan.shading });
    const shine = plan.lit ? gleam(plan.body, kit.paints) : [];
    return { plan, shaded: { piece: plan.body, ao, shine } };
  });
  return { ...(await pack(levels)), secs: (performance.now() - from) / 1000 };
}
