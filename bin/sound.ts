import { parseArgs } from "node:util";
import { pressAlbum, pressDiscs } from "#/pressing/index.ts";
import { stock } from "#/studio/index.ts";

const { values } = parseArgs({
  options: {
    discs: { type: "string" },
    songs: { type: "string" },
    out: { type: "string", default: "out/soundtrack" },
  },
});

const namesIn = (text: string) => (text === "all" ? [] : text.split(","));
const everything = values.discs === undefined && values.songs === undefined;

await stock();
if (everything || values.discs !== undefined)
  console.table(pressDiscs(namesIn(values.discs ?? "all")));
if (everything || values.songs !== undefined)
  for (const { octaves, ...song } of pressAlbum(values.out, namesIn(values.songs ?? "all")))
    console.log(JSON.stringify(song), JSON.stringify(octaves));
