let kept = new Map<string, string>();

export function tone(name: string): string {
  const known = kept.get(name);
  if (known !== undefined) return known;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue("--" + name)
    .trim();
  kept.set(name, value);
  return value;
}

export type Sight = "plain" | "clear";

export function see(sight: Sight): void {
  document.documentElement.dataset["sight"] = sight;
  kept = new Map();
}
