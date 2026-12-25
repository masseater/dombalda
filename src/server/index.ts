import { Hall } from "./hall.ts";
import { Table } from "./table.ts";

export { Hall, Table };

const TABLE = /^\/api\/table\/([a-z0-9-]{8,48})$/;

export default {
  async fetch(request, _env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/play" && request.method === "POST")
      return await ctx.exports.Hall.getByName("hall", { locationHint: "apac-ne" }).fetch(request);
    const table = TABLE.exec(url.pathname)?.[1];
    if (table && request.headers.get("upgrade") === "websocket") {
      const token = url.searchParams.get("token") ?? "";
      if (!/^[a-z0-9-]{16,64}$/.test(token)) return new Response("座席の札がない", { status: 400 });
      return await ctx.exports.Table.getByName(table, { locationHint: "apac-ne" }).fetch(request);
    }
    return new Response("ない", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
