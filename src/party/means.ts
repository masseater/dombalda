import { meet } from "#/friends/index.ts";
import { EDITION } from "#/net/index.ts";
import { apart } from "#/play/index.ts";
import type { Kept, Means } from "./party.ts";

const TOKEN = "dombalda.token";
const KEPT = "dombalda.kept";

interface Stored {
  edition: number;
  code?: string;
  alone: boolean;
  save: string;
}

function tokenLeft(): string {
  const token = sessionStorage.getItem(TOKEN) ?? crypto.randomUUID();
  sessionStorage.setItem(TOKEN, token);
  return token;
}

export function keptLeft(): Kept | undefined {
  const text = sessionStorage.getItem(KEPT);
  if (!text) return undefined;
  const { edition, code, alone, save } = JSON.parse(text) as Stored;
  if (edition !== EDITION) return undefined;
  return { code, alone, save: Uint8Array.from(atob(save), (letter) => letter.charCodeAt(0)) };
}

export function browserMeans(): Means {
  return {
    token: tokenLeft(),
    clock: () => performance.now(),
    every: (beat) => {
      const pulse = new Worker(new URL("./pulse.worker.ts", import.meta.url), { type: "module" });
      pulse.addEventListener("message", beat);
      return () => {
        pulse.terminate();
      };
    },
    parting: (part) => {
      addEventListener("pagehide", part);
      return () => {
        removeEventListener("pagehide", part);
      };
    },
    stove: apart,
    meet,
    keep: (kept) => {
      if (kept) {
        const save = btoa(String.fromCharCode(...kept.save));
        const { code, alone } = kept;
        const stored: Stored = { edition: EDITION, ...(code && { code }), alone, save };
        sessionStorage.setItem(KEPT, JSON.stringify(stored));
      } else sessionStorage.removeItem(KEPT);
    },
  };
}
