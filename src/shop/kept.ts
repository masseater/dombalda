import type { Taste } from "#/menus/index.ts";

const TASTE = "dombalda.taste";
const TOKEN = "dombalda.token";
const PLAIN: Taste = { music: 0.8, effects: 0.8, grade: "auto" };

export function tasteLeft(): Taste {
  const kept = localStorage.getItem(TASTE);
  return kept ? { ...PLAIN, ...(JSON.parse(kept) as Partial<Taste>) } : PLAIN;
}

export function keepTaste(taste: Taste): void {
  localStorage.setItem(TASTE, JSON.stringify(taste));
}

export function tokenLeft(): string {
  const token = sessionStorage.getItem(TOKEN) ?? crypto.randomUUID();
  sessionStorage.setItem(TOKEN, token);
  return token;
}
