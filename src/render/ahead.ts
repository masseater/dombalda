import type { WebGPURenderer } from "three/webgpu";

type Waits = Promise<void>[];

interface Reckoning {
  computeProgram: object;
}

interface Backend {
  createRenderPipeline: (this: Backend, drawn: unknown, waits: Waits | null) => void;
  createComputePipeline: (
    this: Backend,
    pipeline: Reckoning,
    bindings: unknown,
    waits: Waits | null,
  ) => void;
  compute: (
    this: Backend,
    group: unknown,
    node: unknown,
    bindings: unknown,
    pipeline: object,
    size: unknown,
  ) => void;
  get(pipeline: object): { pipeline?: unknown };
}

interface Load {
  waits: Waits;
  draws: (() => void)[];
  sweeps: (() => void)[];
}

const loads = new WeakMap<WebGPURenderer, Load>();
const firsts = new WeakMap<object, Promise<object>>();

function withoutWaiting<T>(backend: Backend, waits: Waits, draw: () => T): T {
  const { createRenderPipeline, createComputePipeline, compute } = backend;
  const patient: Omit<Backend, "get"> = {
    createRenderPipeline: (drawn, to) => createRenderPipeline.call(backend, drawn, to ?? waits),
    createComputePipeline(pipeline, bindings, to) {
      const { computeProgram } = pipeline;
      const first = firsts.get(computeProgram);
      if (first)
        return void (to ?? waits).push(
          first.then((same) => void Object.assign(backend.get(pipeline), same)),
        );
      const own: Waits = [];
      createComputePipeline.call(backend, pipeline, bindings, own);
      firsts.set(
        computeProgram,
        Promise.all(own).then(() => ({ ...backend.get(pipeline) })),
      );
      (to ?? waits).push(...own);
    },
    compute(group, node, bindings, pipeline, size) {
      if (backend.get(pipeline).pipeline)
        compute.call(backend, group, node, bindings, pipeline, size);
    },
  };
  Object.assign(backend, patient);
  try {
    return draw();
  } finally {
    for (const k of Object.keys(patient)) Reflect.deleteProperty(backend, k);
  }
}

export function sketch(renderer: WebGPURenderer, draw: () => void): Waits {
  const waits: Waits = [];
  withoutWaiting(renderer.backend as unknown as Backend, waits, draw);
  renderer.updateFrame();
  return waits;
}

export function drawAhead<T>(
  renderer: WebGPURenderer,
  draw: (drawn: T | null) => T,
  sweep?: () => void,
): T {
  const load = loads.get(renderer) ?? { waits: [], draws: [], sweeps: [] };
  loads.set(renderer, load);
  const drawn = withoutWaiting(renderer.backend as unknown as Backend, load.waits, () =>
    draw(null),
  );
  load.draws.push(() => void draw(drawn));
  if (sweep) load.sweeps.push(sweep);
  return drawn;
}

export async function finishDraws(renderer: WebGPURenderer): Promise<void> {
  const load = loads.get(renderer);
  if (!load) return;
  loads.delete(renderer);
  await Promise.all(load.waits);
  renderer.updateFrame();
  for (const f of [...load.draws, ...load.sweeps]) f();
}
