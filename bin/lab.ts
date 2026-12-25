import { execFile } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as rest } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    machine: { type: "string", default: "ubuntu-latest" },
    parts: { type: "string", default: "1" },
    commit: { type: "string" },
    ref: { type: "string", default: "main" },
    out: { type: "string", default: "out/lab" },
  },
});
const run = positionals.join(" ");
if (!run) throw new Error("動かす命令を書く。例：node bin/lab.ts --parts 8 -- node bin/bout.ts");

const call = promisify(execFile);
const TRIES = 12;

async function api(path: string, ...more: string[]): Promise<Buffer> {
  const { stdout } = await call(
    "gh",
    [
      "api",
      "-H",
      "X-GitHub-Api-Version: 2026-03-10",
      `repos/masseater/dombalda/actions/${path}`,
      ...more,
    ],
    { encoding: "buffer", maxBuffer: 2 ** 31 - 1 },
  );
  return stdout;
}

async function read<T>(path: string, ...more: string[]): Promise<T> {
  return JSON.parse((await api(path, ...more)).toString()) as T;
}

const head = (await call("git", ["rev-parse", values.commit ?? "HEAD"])).stdout.trim();
const inputs = { run, machine: values.machine, parts: values.parts, commit: head };
const { workflow_run_id: id } = await read<{ workflow_run_id: number }>(
  "workflows/lab.yml/dispatches",
  "-f",
  `ref=${values.ref}`,
  ...Object.entries(inputs).flatMap(([key, value]) => ["-f", `inputs[${key}]=${value}`]),
);
console.log(`https://github.com/masseater/dombalda/actions/runs/${id}`);

async function finished(): Promise<string> {
  for (;;) {
    await rest(15_000);
    const run = await read<{ status: string; conclusion: string }>(`runs/${id}`);
    if (run.status === "completed") return run.conclusion;
  }
}

async function unserved(): Promise<boolean> {
  const { jobs } = await read<{ jobs: { conclusion: string; runner_name: string }[] }>(
    `runs/${id}/jobs?per_page=100`,
  );
  return jobs.some((job) => job.conclusion === "cancelled" && !job.runner_name);
}

let conclusion = await finished();
for (let left = TRIES; left > 0 && (await unserved()); left--) {
  console.log("機械が空かなかったので、もう一度並ぶ");
  await api(`runs/${id}/rerun-failed-jobs`, "-X", "POST");
  conclusion = await finished();
}
const { artifacts } = await read<{ artifacts: { id: number; name: string }[] }>(
  `runs/${id}/artifacts?per_page=100`,
);
mkdirSync(values.out, { recursive: true });
for (const { id: artifact, name } of artifacts) {
  const zip = join(values.out, `${name}.zip`);
  writeFileSync(zip, await api(`artifacts/${artifact}/zip`));
  await call("unzip", ["-oq", zip, "-d", join(values.out, name)]);
  rmSync(zip);
}
console.log(`${conclusion} ${values.out} ${artifacts.map(({ name }) => name).join(" ")}`);
process.exitCode = conclusion === "success" ? 0 : 1;
