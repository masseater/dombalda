import feedCode from "./feed.wgsl?raw";
import fluidCode from "./fluid.wgsl?raw";
import gridCode from "./grid.wgsl?raw";
import lightCode from "./light.wgsl?raw";
import { BOOKS, poseAt, type Book, type BookName } from "./books.ts";

type Bound = Readonly<Record<number, GPUBuffer>>;
type Size = readonly [number, number, number];
type Part = "feed" | "fluid" | "grid" | "light";

interface Job {
  pipeline: GPUComputePipeline;
  group: GPUBindGroup;
  times: Size;
}

interface Level {
  size: Size;
  at: number;
}

const FLOAT = 4;
const SWEEPS = 6;
const CYCLES = 2;
const SMOOTHED = 2;
const DEEPEST = 24;
const WHIRLED = 0.3;

const cellsOf = (size: Size): number => size[0] * size[1] * size[2];

function levelsOf(size: Size): Level[] {
  const levels: Level[] = [{ size, at: 0 }];
  for (;;) {
    const last = levels.at(-1)!;
    if (last.size.some((n) => n % 2 || n < 8)) return levels;
    const half = last.size.map((n) => n / 2) as unknown as Size;
    levels.push({ size: half, at: last.at + cellsOf(last.size) });
  }
}

export class Kiln {
  readonly #device: GPUDevice;
  readonly #name: BookName;
  readonly #book: Book;
  readonly #gazed: GPUBuffer;
  readonly #size: Size;
  readonly #res: number;
  readonly #law: GPUBuffer;
  readonly #shot: GPUBuffer;
  readonly #copy: GPUBuffer;
  readonly #turns: readonly (readonly Job[])[];
  readonly #sweeps: readonly Job[];
  readonly #looks: readonly Job[];
  readonly #modules: Record<Part, GPUShaderModule>;
  #time = 0;

  constructor(device: GPUDevice, name: BookName, n: number, res: number) {
    const book: Book = BOOKS[name];
    const size = book.shape.map((k) => Math.round(n * k)) as unknown as Size;
    this.#device = device;
    this.#name = name;
    this.#book = book;
    this.#size = size;
    this.#res = res;
    const code = (text: string) => device.createShaderModule({ code: text });
    this.#modules = {
      feed: code(feedCode),
      fluid: code(fluidCode),
      grid: code(gridCode),
      light: code(lightCode),
    };
    const cells = cellsOf(size);
    const levels = levelsOf(size);
    const field = (planes: number) => this.#store(cells * planes);
    const [flowA, flowB, flowC] = [field(3), field(3), field(3)];
    const [stuffA, stuffB, stuffC] = [field(2), field(2), field(2)];
    const [whirl, onward, push, lit] = [field(4), field(4), field(1), field(6)];
    const all = levels.reduce((sum, level) => sum + cellsOf(level.size), 0);
    const [press, goal] = [this.#store(all), this.#store(all)];
    this.#law = device.createBuffer({
      size: 64,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const law = this.#law;
    const times = size.map((k) => Math.ceil(k / 4)) as unknown as Size;
    const turn = (flow: GPUBuffer, stuff: GPUBuffer, to: GPUBuffer, full: GPUBuffer): Job[] => {
      const fluid = (entry: string, bound: Bound) => this.#job("fluid", entry, bound, times);
      return [
        fluid("drift", { 1: flow, 8: whirl, 9: onward }),
        fluid("guess", { 1: flow, 2: stuff, 3: flowC, 4: stuffC, 8: whirl }),
        fluid("carry", {
          1: flow,
          2: stuff,
          3: to,
          4: full,
          5: flowC,
          6: stuffC,
          8: whirl,
          9: onward,
        }),
        this.#job("feed", name, { 0: law, 3: to, 4: full, 7: push }, times),
        fluid("urge", { 0: law, 3: to, 4: full }),
        fluid("wane", { 0: law, 4: full }),
        fluid("soak", { 0: law, 4: full, 8: whirl }),
        fluid("dried", { 4: full, 8: whirl }),
        fluid("turnings", { 3: to, 8: whirl }),
        fluid("curl", { 0: law, 3: to, 8: whirl }),
        ...this.#settle(levels, { press, goal, flow: to, push }),
      ];
    };
    this.#turns = [turn(flowA, stuffA, flowB, stuffB), turn(flowB, stuffB, flowA, stuffA)];
    this.#shot = this.#store(res * res * 2);
    this.#copy = device.createBuffer({
      size: this.#shot.size,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    const wide = Math.max(...size);
    const rays = [this.#store(wide * wide * 2), this.#store(wide * wide * 2)] as const;
    this.#sweeps = [stuffB, stuffA].flatMap((stuff) => this.#shine(stuff, lit, rays));
    this.#gazed = this.#fixed(this.#beam(0, 0, 0));
    this.#looks = [stuffB, stuffA].map((stuff) =>
      this.#job("light", "look", { 0: this.#gazed, 1: stuff, 5: lit, 6: this.#shot }, [
        Math.ceil(res / 8),
        Math.ceil(res / 8),
        1,
      ]),
    );
  }

  get #unit(): number {
    return this.#size[0] / this.#book.wide;
  }

  #store(floats: number): GPUBuffer {
    return this.#device.createBuffer({
      size: floats * FLOAT,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    });
  }

  #fixed(data: ArrayBuffer): GPUBuffer {
    const buffer = this.#device.createBuffer({
      size: data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.#device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  }

  readonly #pipelines = new Map<string, GPUComputePipeline>();

  #pipeline(from: Part, entryPoint: string): GPUComputePipeline {
    const key = `${from}.${entryPoint}`;
    const known = this.#pipelines.get(key);
    if (known) return known;
    const [NX, NY, NZ] = this.#size;
    const constants: Record<string, number> = from === "grid" ? {} : { NX, NY, NZ };
    const made = this.#device.createComputePipeline({
      layout: "auto",
      compute: { module: this.#modules[from], entryPoint, constants },
    });
    this.#pipelines.set(key, made);
    return made;
  }

  #job(from: Part, entry: string, bound: Bound, times: Size): Job {
    const pipeline = this.#pipeline(from, entry);
    const entries = Object.entries(bound).map(([binding, buffer]) => ({
      binding: Number(binding),
      resource: { buffer },
    }));
    const layout = pipeline.getBindGroupLayout(0);
    return { pipeline, group: this.#device.createBindGroup({ layout, entries }), times };
  }

  #settle(levels: readonly Level[], { press, goal, flow, push }: Record<string, GPUBuffer>): Job[] {
    const shut = this.#book.law.shut ? 1 : 0;
    const told = (at: number, color: number): GPUBuffer => {
      const { size, at: start } = levels[at]!;
      const below = levels[at + 1] ?? levels[at]!;
      const data = new ArrayBuffer(48);
      new Int32Array(data).set([...size, start, ...below.size, below.at, color, shut]);
      new Float32Array(data).set([2 ** at], 10);
      return this.#fixed(data);
    };
    const times = (size: Size) => size.map((k) => Math.ceil(k / 4)) as unknown as Size;
    const relax = (at: number, count: number): Job[] => {
      const { size } = levels[at]!;
      const [x, y, z] = times([size[0] / 2, size[1], size[2]]);
      const both = [0, 1].map((color) =>
        this.#job("grid", "relax", { 0: told(at, color), 1: press!, 2: goal! }, [x, y, z]),
      );
      return Array.from({ length: count }, () => both).flat();
    };
    const cycle = (at: number): Job[] => {
      const below = levels[at + 1];
      if (!below) return relax(at, DEEPEST);
      const bound = { 0: told(at, 0), 1: press! };
      return [
        ...relax(at, SMOOTHED),
        this.#job("grid", "fall", { ...bound, 2: goal! }, times(below.size)),
        ...cycle(at + 1),
        this.#job("grid", "climb", bound, times(levels[at]!.size)),
        ...relax(at, SMOOTHED),
      ];
    };
    const whole = times(levels[0]!.size);
    const top = told(0, 0);
    const once = cycle(0);
    return [
      this.#job("grid", "part", { 0: top, 2: goal!, 3: flow!, 4: push! }, whole),
      ...Array.from({ length: CYCLES }, () => once).flat(),
      this.#job("grid", "free", { 0: top, 1: press!, 3: flow! }, whole),
    ];
  }

  #beam(slice: number, axis: number, way: number): ArrayBuffer {
    const { thick, shade, spread, tilt, flat, fire, side } = this.#book.gaze;
    const { scope, heart } = poseAt(this.#name, Math.max(0, this.#time - 1));
    const data = new ArrayBuffer(64);
    new Int32Array(data).set([slice, axis, way, this.#res]);
    const unit = this.#unit;
    new Float32Array(data).set(
      [thick / unit, shade, spread, 1 / scope, side, heart, 0.5, tilt, fire / unit, flat],
      4,
    );
    return data;
  }

  #shine(stuff: GPUBuffer, lit: GPUBuffer, rays: readonly [GPUBuffer, GPUBuffer]): Job[] {
    const size = this.#size;
    return Array.from({ length: SWEEPS }, (_, sweep) => {
      const [axis, way] = [sweep % 3, Math.floor(sweep / 3)];
      const [a, b] = size.filter((_n, i) => i !== axis) as [number, number];
      return Array.from({ length: size[axis]! }, (_step, k) => {
        const slice = way === 0 ? size[axis]! - 1 - k : k;
        const bound = {
          0: this.#fixed(this.#beam(slice, axis, way)),
          1: stuff,
          2: lit,
          3: rays[k % 2]!,
          4: rays[(k + 1) % 2]!,
        };
        return this.#job("light", "shine", bound, [Math.ceil(a / 8), Math.ceil(b / 8), 1]);
      });
    }).flat();
  }

  async #run(jobs: readonly Job[], last?: (encoder: GPUCommandEncoder) => void): Promise<void> {
    const encoder = this.#device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    for (const { pipeline, group, times } of jobs) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(...times);
    }
    pass.end();
    last?.(encoder);
    this.#device.queue.submit([encoder.finish()]);
    await this.#device.queue.onSubmittedWorkDone();
  }

  async advance(): Promise<void> {
    const { law, seed } = this.#book;
    const unit = this.#unit;
    const curl = Math.min(WHIRLED, law.curl * unit);
    const told = [law.lift * unit, law.weigh * unit, curl, law.cool, law.chill];
    told.push(law.thin, law.fade, law.drag, law.shut ? 1 : 0);
    told.push(this.#time, seed, Math.min(0.16, law.bleed * unit * unit));
    told.push(this.#book.wide);
    this.#device.queue.writeBuffer(this.#law, 0, new Float32Array(told));
    await this.#run(this.#turns[this.#time % 2]!);
    this.#time++;
  }

  async picture(): Promise<Uint8Array<ArrayBuffer>> {
    const side = (this.#time - 1) % 2;
    const half = this.#sweeps.length / 2;
    this.#device.queue.writeBuffer(this.#gazed, 0, this.#beam(0, 0, 0));
    await this.#run(this.#sweeps.slice(side * half, (side + 1) * half));
    await this.#run([this.#looks[side]!], (encoder) => {
      encoder.copyBufferToBuffer(this.#shot, 0, this.#copy, 0, this.#shot.size);
    });
    await this.#copy.mapAsync(GPUMapMode.READ);
    const taken = new Uint8Array(this.#copy.getMappedRange().slice(0));
    this.#copy.unmap();
    return taken;
  }
}

export async function openDevice(): Promise<GPUDevice> {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error("WebGPU が使えない");
  const { maxBufferSize, maxStorageBufferBindingSize } = adapter.limits;
  return await adapter.requestDevice({
    requiredLimits: { maxBufferSize, maxStorageBufferBindingSize },
  });
}
