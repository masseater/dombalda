const KEPT = "dombalda.learned";

export class Learned {
  readonly #times: Record<string, number>;

  constructor() {
    const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? "{}");
    this.#times =
      typeof kept === "object" && kept !== null && !Array.isArray(kept)
        ? (kept as Record<string, number>)
        : {};
  }

  times(id: string): number {
    return this.#times[id] ?? 0;
  }

  add(id: string): void {
    this.#times[id] = this.times(id) + 1;
    localStorage.setItem(KEPT, JSON.stringify(this.#times));
  }
}
