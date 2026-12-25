import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { CLERK, LINES, mannerOf } from "./lines.ts";
import type { LineId } from "./lines.ts";

const PORT = 50121;
const COUNTER = `http://127.0.0.1:${PORT}/`;
const PATIENCE = 240;

interface Phrase {
  moras: { consonant_length: number | null; vowel_length: number }[];
}

async function unpacked(root: string): Promise<string> {
  const home = join(root, "voicevox");
  const seal = join(home, "sealed");
  if (existsSync(seal)) return home;
  rmSync(home, { recursive: true, force: true });
  mkdirSync(home, { recursive: true });
  const answer = await fetch(CLERK.url);
  if (!answer.ok || !answer.body) throw new Error(`声のエンジンを取れない ${answer.status}`);
  const chest = spawn("tar", ["-xz", "-C", home], { stdio: ["pipe", "ignore", "inherit"] });
  const hash = createHash("sha256");
  for await (const piece of answer.body) {
    hash.update(piece as Uint8Array);
    if (!chest.stdin.write(piece)) await once(chest.stdin, "drain");
  }
  chest.stdin.end();
  await once(chest, "close");
  const digest = hash.digest("hex");
  if (digest !== CLERK.sha256) {
    rmSync(home, { recursive: true, force: true });
    throw new Error(`声のエンジンの要約値が違う ${digest}`);
  }
  writeFileSync(seal, digest);
  return home;
}

async function ask(path: string, words: Record<string, string>, body = ""): Promise<Response> {
  const answer = await fetch(new URL(`${path}?${new URLSearchParams(words)}`, COUNTER), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  if (!answer.ok) throw new Error(`声を作れない ${answer.status} ${await answer.text()}`);
  return answer;
}

async function said(id: LineId): Promise<Uint8Array> {
  const text = LINES[id];
  const { speed, tone, bite = 1, open, hold, pause: gap, lead, rest } = mannerOf(id);
  const speaker = CLERK.speaker.toString();
  const answer = await ask("accent_phrases", { text, speaker, is_kana: "true" });
  const phrases = (await answer.json()) as Phrase[];
  const first = phrases[0]!.moras[0]!;
  const start = (first.consonant_length ?? 0) * bite;
  if (first.consonant_length !== null) first.consonant_length = start;
  first.vowel_length *= open;
  phrases.at(-1)!.moras.at(-1)!.vowel_length *= hold;
  const query = {
    accent_phrases: phrases,
    speedScale: speed,
    pitchScale: 0,
    intonationScale: tone,
    volumeScale: 1,
    prePhonemeLength: lead * speed - start,
    postPhonemeLength: rest,
    pauseLength: null,
    pauseLengthScale: gap,
    outputSamplingRate: 24_000,
    outputStereo: false,
    kana: text,
  };
  const voice = await ask("synthesis", { speaker }, JSON.stringify(query));
  return new Uint8Array(await voice.arrayBuffer());
}

async function awake(): Promise<void> {
  for (let tries = 0; tries < PATIENCE; tries++) {
    const answered = await fetch(new URL("version", COUNTER)).then(
      ({ ok }) => ok,
      () => false,
    );
    if (answered) return;
    await pause(500);
  }
  throw new Error("声のエンジンが起きない");
}

export function linePath(root: string, id: LineId): string {
  const manner = JSON.stringify([CLERK.sha256, CLERK.speaker, mannerOf(id), LINES[id]]);
  const seal = createHash("sha256").update(manner).digest("hex").slice(0, 10);
  return join(root, "lines", [id, seal, "wav"].join("."));
}

export async function record(root: string): Promise<void> {
  const missing = (Object.keys(LINES) as LineId[]).filter((id) => !existsSync(linePath(root, id)));
  if (missing.length === 0) return;
  mkdirSync(join(root, "lines"), { recursive: true });
  const home = await unpacked(root);
  const words = ["--host", "127.0.0.1", "--port", PORT.toString(), "--cpu_num_threads", "2"];
  const engine = spawn(join(home, "opt/voicevox_engine/run"), words, { stdio: "ignore" });
  try {
    await awake();
    for (const id of missing) writeFileSync(linePath(root, id), await said(id));
  } finally {
    engine.kill();
  }
}
