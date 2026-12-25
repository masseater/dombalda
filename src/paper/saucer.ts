import type { Spice } from "#/rules/index.ts";
import { drawing } from "./signs.ts";

const POOL = "M20 8.5c7 0 11.5 4.7 11.5 11.3S27 31.5 20 31.5 8.5 27 8.5 20 13 8.5 20 8.5Z";
const HEAP = "M9 25c1-3 2.5-3.2 3.5-6s3-6.5 7-7.5 6.5 2.5 8 5.5 3.8 4.5 3.5 8-5 6-11 6-12-2-11-6Z";
const GLINT = '<path d="M12.5 14.5 17 11" stroke="#fffdf4" stroke-width="2.2"/>';

function pool(tone: string, more = GLINT): string {
  return `<path d="${POOL}" fill="${tone}"/>${more}`;
}

function heap(tone: string, shade: string, more = ""): string {
  return `<path d="${HEAP}" fill="${tone}"/><path d="M12 25.5c4 2 11 2.4 16-.5l-1 3.5c-4 2-10 2-14 0Z" fill="${shade}"/>${more}`;
}

function specks(tones: readonly string[], count: number): string {
  return Array.from({ length: count }, (_, at) => {
    const turn = at * 2.399;
    const far = 1.8 + Math.sqrt(at) * 2.3;
    const x = (20 + Math.cos(turn) * far).toFixed(1);
    const y = (20.5 + Math.sin(turn) * far).toFixed(1);
    return `<rect x="${x}" y="${y}" width="2.6" height="1.8" transform="rotate(${(at * 47) % 180} ${x} ${y})" fill="${tones[at % tones.length]!}"/>`;
  }).join("");
}

const FILLED: Record<Spice, string> = {
  none: "",
  ponzu: pool("#4a2310", `${GLINT}<circle cx="24.5" cy="24" r="2.6" fill="#c8d46a"/>`),
  goma: pool("#d9b27c", specks(["#8a5a2b", "#fbf0d8"], 12)),
  rayu: pool("#c22a12", specks(["#f0a030", "#7c1409"], 9)),
  oroshi: heap("#f8f6ec", "#d5d6c8"),
  shichimi: specks(["#c4260f", "#1c1f1a", "#e08a1e", "#5d8a34", "#c4260f"], 24),
  yuzu: heap("#8fae3a", "#64801f", specks(["#e8d44a"], 5)),
  tamago: pool("#f5b921", `${GLINT}<circle cx="21" cy="21" r="6" fill="#ea8f12"/>`),
  momiji: heap("#ee7a5a", "#b93a20", specks(["#b3200f"], 6)),
};

export function saucer(spice: Spice): SVGSVGElement {
  return drawing(
    "0 0 40 40",
    "saucer",
    `<circle cx="20" cy="20" r="19.5" fill="#8d8c82"/><circle cx="20" cy="19.4" r="18.6" fill="#fffdf4"/><circle cx="20" cy="19.6" r="14.2" fill="#ece5d0"/>${FILLED[spice]}`,
  );
}
