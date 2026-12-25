import { draftNames, forgeOne } from "#/forge/index.ts";

const names = process.argv.slice(2);
for (const name of names.length ? names : draftNames()) console.log(await forgeOne(name));
