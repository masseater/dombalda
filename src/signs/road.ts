import type { HeroId, TemperId } from "#/rules/index.ts";
import { bodyIn, drawn } from "./pictos.ts";

const OUTLINES: Record<TemperId, string> = {
  easy: `<path d="M8 13H92L50 87Z" stroke-width="13" stroke-linejoin="round"/>`,
  plain: `<circle cx="50" cy="50" r="42" stroke-width="13"/>`,
  keen: `<path d="M50 8 92 50 50 92 8 50Z" stroke-width="13" stroke-linejoin="round"/>`,
};

const at = (hero: HeroId, x: number, y: number, scale: number): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${bodyIn(hero)}</g>`;

const FACES: Record<TemperId, (hero: HeroId) => string> = {
  easy: (hero) => `<g fill="#fff" stroke="#fff">${OUTLINES.easy}</g>
    <path d="M11 15H89L50 84Z" fill="#fff" stroke="#c4161c" stroke-width="9" stroke-linejoin="round"/>
    <g style="--hole:#fff">${at(hero, 31, 19, 0.38)}</g>`,
  plain: (hero) => `<circle cx="50" cy="50" r="48" fill="#fff"/>
    <circle cx="50" cy="50" r="45" fill="#0b4ea2"/>
    <g fill="#fff" color="#fff" style="--hole:#0b4ea2">${at(hero, 37, 12, 0.46)}${at(hero, 16, 41, 0.46)}</g>`,
  keen: (hero) => `<g fill="#ffc800" stroke="#ffc800">${OUTLINES.keen}</g>
    <path d="M50 11 89 50 50 89 11 50Z" fill="none" stroke="#17191b" stroke-width="3.4" stroke-linejoin="round"/>
    <g style="--hole:#ffc800"><g transform="rotate(-14 50 40)">${at(hero, 28, 13, 0.45)}</g>
    <path d="M36 62c12 4-9 8 3 13M55 62c12 4-9 8 3 13" fill="none" stroke="currentColor" stroke-width="5"/></g>`,
};

export function limitOf(temper: TemperId, hero: HeroId): string {
  return drawn(FACES[temper](hero));
}

export function backOf(temper: TemperId): string {
  return drawn(`<g fill="#8d9396" stroke="#8d9396">${OUTLINES[temper]}</g>
    <path d="M27 32h46v6H27ZM27 54h46v6H27Z" fill="#6d7376"/>
    <path d="M46 22h8v48h-8Z" fill="#565c5f"/>`);
}

export const ARROW = drawn(`<path d="M50 8 88 50H66v42H34V50H12Z"/>`);

export const PAIR = drawn(`<path d="M30 14a11 11 0 1 1-.1 0ZM70 14a11 11 0 1 1-.1 0Z"/>
  <path d="M13 42q0-6 6-6h22q6 0 6 6v24h-7v24H20V66h-7ZM53 42q0-6 6-6h22q6 0 6 6v24h-7v24H60V66h-7Z"/>`);

export const WRENCH =
  drawn(`<path d="M70 9a23 23 0 0 0-28 30L10 71a10 10 0 0 0 0 14l5 5a10 10 0 0 0 14 0l32-32
  a23 23 0 0 0 30-28L76 45 60 40 55 24Z"/>`);
