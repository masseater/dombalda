function tagged(_: string, value: unknown): unknown {
  if (value instanceof Map) return { Map: [...(value as Map<unknown, unknown>)] };
  if (value instanceof Set) return { Set: [...(value as Set<unknown>)] };
  return value;
}

function untagged(_: string, value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  if ("Map" in value) return new Map(value.Map as [unknown, unknown][]);
  if ("Set" in value) return new Set(value.Set as unknown[]);
  return value;
}

export function written(value: unknown): string {
  return JSON.stringify(value, tagged);
}

export function reread(text: string): unknown {
  return JSON.parse(text, untagged);
}
