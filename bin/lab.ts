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

const head = values.commit ?? (await call("git", ["rev-parse", "HEAD"])).stdout.trim();
const inputs = { run, machine: values.machine, parts: values.parts, commit: head };
const { workflow_run_id: id } = await read<{ workflow_run_id: number }>(
  "workflows/lab.yml/dispatches",
  "-f",
  `ref=${values.ref}`,
  ...Object.entries(inputs).flatMap(([key, value]) => ["-f", `inputs[${key}]=${value}`]),
);
console.log(`https://github.com/masseater/dombalda/actions/runs/${id}`);

let state = { status: "queued", conclusion: "" };
while (state.status !== "completed") {
  await rest(15_000);
  state = await read<typeof state>(`runs/${id}`);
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
console.log(`${state.conclusion} ${values.out} ${artifacts.map(({ name }) => name).join(" ")}`);
process.exitCode = state.conclusion === "success" ? 0 : 1;
