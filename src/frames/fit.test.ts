import { describe, expect, it } from "vite-plus/test";
import { Fit } from "./fit.ts";

const QHD = 2560 * 1440;
interface Machine {
  gpu: number;
  base?: number;
  cpu?: number;
  cap?: number;
  strict?: boolean;
  seconds?: number;
  load?: (ms: number) => number;
}

function play(fit: Fit, machine: Machine): number[] {
  const { gpu, base = 0, cpu = 4, cap = 1000 / 60, strict = false, seconds = 20 } = machine;
  const { load = () => 1 } = machine;
  const steps: number[] = [];
  for (let clock = 0, back = 0; clock < seconds * 1000;) {
    const scale = fit.scale(QHD);
    if (steps.at(-1) !== scale) steps.push(scale);
    back += Math.max(cpu, load(clock) * (base + gpu * scale * scale), cap);
    const gap = Math.max(1, strict ? Math.ceil(back / cap - 0.001) : Math.round(back / cap)) * cap;
    back = strict ? 0 : back - gap;
    clock += gap;
    fit.feed(gap, cpu);
  }
  return steps;
}

describe("描く細かさを、間に合う所まで下げる", () => {
  it("間に合っていれば、100% のまま変えない", () => {
    expect(play(new Fit(0), { gpu: 12 })).toEqual([1]);
    expect(play(new Fit(0), { gpu: 6, cap: 1000 / 144 })).toEqual([1]);
  });

  it("描くのが間に合わなければ、間に合う所まで下げて止まる", () => {
    expect(play(new Fit(0), { gpu: 21 }).at(-1)).toBe(0.85);
    expect(play(new Fit(0), { gpu: 40 }).at(-1)).toBe(0.6);
    expect(play(new Fit(0), { gpu: 90 }).at(-1)).toBe(0.5);
  });

  it("コマが丸ごと遅れる機械でも止まり、次に開けばその 1 段上から試す", () => {
    const first = new Fit(0);
    expect(play(first, { gpu: 21, strict: true })).toEqual([1, 0.7]);
    expect(play(new Fit(first.kept), { gpu: 21, strict: true })).toEqual([0.85]);
  });

  it("始まって 5 秒のうちに決まり、そのあと上げない", () => {
    for (const gpu of [21, 30, 40, 60]) {
      const fit = new Fit(0);
      const steps = play(fit, { gpu, base: 2, seconds: 5 });
      expect(play(fit, { gpu, base: 2, seconds: 60 })).toEqual([steps.at(-1)]);
    }
  });

  it("計算が間に合わないだけなら下げない", () => {
    expect(play(new Fit(0), { gpu: 5, cpu: 25 })).toEqual([1]);
  });

  it("下げても速くならなければ、元に戻して、もう試さない", () => {
    expect(play(new Fit(0), { gpu: 10, cap: 1000 / 30, seconds: 60 })).toEqual([1, 0.7, 1]);
    expect(play(new Fit(0), { gpu: 2, base: 28, seconds: 60 })).toEqual([1, 0.7, 1]);
  });

  it("下げた直後に場面が重くなっても、効いていないと取り違えない", () => {
    for (const rise of [1.4, 1.6, 2]) {
      const steps = play(new Fit(0), { gpu: 24, seconds: 60, load: (t) => (t < 1600 ? 1 : rise) });
      expect(steps.at(-1), `${rise}倍`).toBeLessThan(0.85);
    }
  });

  it("開いただけで遊ばなければ、覚えた所を変えない", () => {
    expect(new Fit(1_300_000).kept).toBe(1_300_000);
    expect(new Fit(0).kept).toBe(0);
  });
});
