import { behind } from "#/pair/index.ts";

await behind(Number(process.argv[2] ?? 0));
