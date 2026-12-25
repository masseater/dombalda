import type { WebSocketRoute } from "playwright-core";

interface Told {
  id: string;
  kind: number;
  created_at: number;
  tags: string[][];
}

type Wanted = { kinds?: number[]; since?: number } & Record<`#${string}`, string[] | undefined>;

const KEPT = 500;

function fits(wanted: Wanted, { kind, created_at: at, tags }: Told): boolean {
  if (wanted.kinds && !wanted.kinds.includes(kind)) return false;
  if (wanted.since && at < wanted.since) return false;
  return Object.entries(wanted)
    .filter(([key]) => key.startsWith("#"))
    .every(([key, values]) =>
      tags.some(([name, value]) => name === key.slice(1) && (values as string[]).includes(value!)),
    );
}

export function relay(): (socket: WebSocketRoute) => void {
  const kept: Told[] = [];
  const open = new Map<WebSocketRoute, Map<string, Wanted[]>>();
  const tell = (socket: WebSocketRoute, ...words: unknown[]) => {
    socket.send(JSON.stringify(words));
  };
  return (socket) => {
    const asked = new Map<string, Wanted[]>();
    open.set(socket, asked);
    socket.onClose(() => open.delete(socket));
    socket.onMessage((text) => {
      const [kind, ...rest] = JSON.parse(text.toString()) as [string, ...unknown[]];
      if (kind === "CLOSE") asked.delete(rest[0] as string);
      if (kind === "REQ") {
        const [id, ...wanted] = rest as [string, ...Wanted[]];
        asked.set(id, wanted);
        for (const told of kept)
          if (wanted.some((each) => fits(each, told))) tell(socket, "EVENT", id, told);
        tell(socket, "EOSE", id);
      }
      if (kind !== "EVENT") return;
      const [told] = rest as [Told];
      kept.push(told);
      if (kept.length > KEPT) kept.shift();
      tell(socket, "OK", told.id, true, "");
      for (const [other, wishes] of open)
        for (const [id, wanted] of wishes)
          if (wanted.some((each) => fits(each, told))) tell(other, "EVENT", id, told);
    });
  };
}
