import { parseArgs } from "node:util";
import { pressAlbum, pressDiscs, saveCredits } from "#/pressing/index.ts";
import { stock } from "#/studio/index.ts";

const { values } = parseArgs({
  options: {
    discs: { type: "string" },
    songs: { type: "string" },
    credits: { type: "string" },
    out: { type: "string", default: "out/soundtrack" },
  },
});

const namesIn = (text: string) => (text === "all" ? [] : text.split(","));
const { discs, songs, credits, out } = values;
const everything = [discs, songs, credits].every((asked) => asked === undefined);

if (credits !== undefined) saveCredits(credits);
if (everything || discs !== undefined || songs !== undefined) await stock();
if (everything || discs !== undefined) console.table(pressDiscs(namesIn(discs ?? "all")));
if (everything || songs !== undefined)
  for (const { octaves, ...song } of pressAlbum(out, namesIn(songs ?? "all")))
    console.log(JSON.stringify(song), JSON.stringify(octaves));
