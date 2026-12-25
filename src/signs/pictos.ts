import type { HeroId, Slot } from "#/rules/index.ts";

const BODIES: Record<HeroId, string> = {
  futo: `<path d="M12 66 17 47 34 31 55 21 72 20 83 27 80 45 62 52 44 60 30 70Z"/>
    <path d="M77 26 91 29 97 38 94 47 83 49 74 42Z"/>
    <path d="M55 45h20l3 20-2 23H55l-3-22Z"/><path d="M80 52h11l4 17-1 19H81l-3-18Z"/>
    <path d="M13 64l19 4 1 20H14Z"/>`,
  kanjo: `<path d="M5 83c14 9 33 6 40-6 8-14-6-25 3-39 6-9 17-13 28-11" fill="none" stroke="currentColor"
    stroke-width="17" stroke-dasharray="17 2.4"/>
    <path d="M70 12h20l8 9v17l-7 5H70Z"/><path d="M92 20l-13-1v10h14Z" fill="var(--hole)"/>
    <path d="M44 70l12 5 6 14H50l-9-10Z"/>`,
  kaitai: `<path d="M2 36 31 41 34 55 27 57Z"/><path d="M27 38 57 33 67 48 58 60 36 62Z"/>
    <path d="M52 37 66 13 78 17 67 47Z"/><path d="M66 11 88 10 99 20 93 22 90 19 87 24 82 20 75 24Z"/>
    <path d="M74 27 82 26 85 30 89 28 92 33 97 31 90 41 77 38Z"/>
    <path d="M38 55 58 53 61 68 54 80 69 82 70 90H41L44 72Z"/>`,
};

const HOLES = 'stroke="var(--hole)" stroke-width="3"';
const thick = (wide: number) => `fill="none" stroke="currentColor" stroke-width="${wide}"`;

const leaping = (hero: HeroId): string =>
  `<g transform="translate(13 0) rotate(-17 50 50) scale(.76)">${BODIES[hero]}</g>
    <path d="M14 90h52v5H14Z"/>`;

type Deed = Exclude<Slot, "leap" | "attack">;

const DEEDS: Record<HeroId, Record<Deed, string>> = {
  futo: {
    a: `<path d="M46 13 90 27 80 58 36 44Z"/>
      <path d="M53 22l-6 19M62 25l-6 19M71 28l-6 19M80 31l-6 19" ${HOLES}/>
      <path d="M8 76 30 58M10 58 27 45M20 88 41 66" ${thick(6)}/>`,
    b: `<g transform="translate(20 -2) rotate(180 32 24) scale(.62)">${BODIES.kaitai}</g>
      <path d="M12 94V60l12-10 8 5-9 10v29ZM88 94V60L76 50l-8 5 9 10v29Z"/>`,
    ult: `<path d="M38 6h24v26h15L50 60 23 32h15Z"/>
      <path d="M8 62l17-6 5 14-17 6ZM92 62l-17-6-5 14 17 6ZM30 76l14-3 2 14-14 3ZM70 76l-14-3-2 14 14 3Z"/>
      <path d="M4 93h92v5H4Z"/>`,
  },
  kanjo: {
    a: `<path d="M44 18h34l14 17v30l-9 9H44Z"/><path d="M86 38 74 24H60v20h26Z" fill="var(--hole)"/>
      <path d="M52 80h10v7H52ZM74 80h10v7H74Z"/><path d="M4 28h32M12 46h24M4 64h32" ${thick(7)}/>`,
    b: `<path d="M50 14a36 36 0 0 1 35 28" ${thick(13)}/><path d="M96 36 85 59 71 41Z"/>
      <path d="M81 68a36 36 0 0 1-43 16" ${thick(13)}/><path d="M43 96 22 82l21-12Z"/>
      <path d="M17 66a36 36 0 0 1 11-43" ${thick(13)}/><path d="M17 20l25-6-6 23Z"/>`,
    ult: `<path d="M32 8h36l12 12v44l-8 8H28l-8-8V20Z"/><path d="M30 22h40v20H30Z" fill="var(--hole)"/>
      <path d="M27 52h11v8H27ZM62 52h11v8H62Z" fill="var(--hole)"/>
      <path d="M30 76 14 97M70 76l16 21M22 87h56" ${thick(6)}/>`,
  },
  kaitai: {
    a: `<path d="M4 38h30v24H4Z"/><path d="M32 34 62 12l30 16-7 8-22-9-19 18Z"/>
      <path d="M32 66l30 22 30-16-7-8-22 9-19-18Z"/><path d="M96 45H66v-9L50 50l16 14v-9h30Z"/>`,
    b: `<path d="M50 32a18 18 0 1 1-.1 0Z"/><path d="M14 58a37 37 0 0 1 64-34" ${thick(11)}/>
      <path d="M90 34 69 33l15-18Z"/><path d="M86 42a37 37 0 0 1-64 34" ${thick(11)}/>
      <path d="M10 66l21 1-15 18Z"/>`,
    ult: `<path d="M50 3 58 27 79 13 73 37 98 38 78 53 95 72 70 70 71 95 52 78 34 96 33 71 7 75 24 55 3 40 28 37 20 14 42 28Z"/>
      <path d="M50 36 54 46 64 43 60 52 69 58 58 60 57 70 50 62 41 69 42 59 31 57 40 51 36 42 46 46Z" fill="var(--hole)"/>`,
  },
};

const FIST = `<path d="M22 34h12v-8h13v-4h13v4h13v6h8v30L70 74H34L22 62Z"/>
  <path d="M34 34v16M47 28v20M60 28v20M73 32v16" ${HOLES}/><path d="M38 78h28v14H38Z"/>`;

export const drawn = (inside: string): string =>
  `<svg class="picto" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${inside}</svg>`;

export const bodyIn = (hero: HeroId): string => BODIES[hero];

export function deedOf(hero: HeroId, slot: Slot): string {
  if (slot === "attack") return drawn(FIST);
  return drawn(slot === "leap" ? leaping(hero) : DEEDS[hero][slot]);
}

export function bodyOf(hero: HeroId): string {
  return drawn(BODIES[hero]);
}
