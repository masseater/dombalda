interface Timer {
  at: number;
  every: number | undefined;
  run: () => void;
}

interface Birth {
  id: string;
  now: number;
  held: number | undefined;
}

type Word =
  | { kind: "ready" | "done"; id: string; to: number }
  | { kind: "hold" | "advance"; to: number };

export interface HeldTime {
  hold(): void;
  advance(span: number, step: number): Promise<void>;
}

export function keepTime(birth?: Birth | null): void {
  const realNow = performance.now.bind(performance);
  const realRest = setTimeout.bind(globalThis);
  const air = new BroadcastChannel("held-time");
  const timers = new Map<number, Timer>();
  const shift = (birth?.now ?? realNow()) - realNow();
  const wall = Date.now() - realNow() - shift;
  let held = birth?.held;
  let count = 1e6;
  const now = () => held ?? realNow() + shift;

  const arm = (id: number) => {
    const timer = timers.get(id);
    if (!timer || held !== undefined) return;
    const { at } = timer;
    realRest(() => {
      if (held === undefined && timers.get(id)?.at === at) fire(id);
    }, at - now());
  };
  const fire = (id: number) => {
    const timer = timers.get(id)!;
    if (timer.every === undefined) timers.delete(id);
    else timer.at = Math.max(now(), timer.at + timer.every);
    timer.run();
    arm(id);
  };
  const start = (repeats: boolean) => {
    return (run: (...given: unknown[]) => void, wait = 0, ...given: unknown[]) => {
      const every = Math.max(1, wait);
      count += 1;
      timers.set(count, {
        at: now() + every,
        every: repeats ? every : undefined,
        run: () => {
          run(...given);
        },
      });
      arm(count);
      return count;
    };
  };
  const stop = (id: number) => {
    timers.delete(id);
  };
  const turn = async (to: number) => {
    for (;;) {
      const [next] = [...timers]
        .filter(([, { at }]) => at <= to)
        .toSorted(([, a], [, b]) => a.at - b.at);
      if (!next) break;
      held = Math.max(now(), next[1].at);
      fire(next[0]);
      await Promise.resolve();
    }
    held = to;
  };

  const born = birth ? birth.now : 0;
  performance.now = () => now() - born;
  Date.now = () => wall + now();
  Object.assign(globalThis, {
    setTimeout: start(false),
    setInterval: start(true),
    clearTimeout: stop,
    clearInterval: stop,
  });

  if (birth) {
    const { id } = birth;
    air.addEventListener("message", ({ data }: MessageEvent<Word>) => {
      if (data.kind === "hold") held = data.to;
      if (data.kind === "advance")
        void turn(data.to).then(() => {
          air.postMessage({ kind: "done", id, to: data.to } satisfies Word);
        });
    });
    air.postMessage({ kind: "ready", id, to: 0 } satisfies Word);
    return;
  }

  const realFrame = requestAnimationFrame.bind(globalThis);
  const frames = new Map<number, FrameRequestCallback>();
  const crew = new Set<string>();
  const NativeWorker = Worker;

  air.addEventListener("message", ({ data }: MessageEvent<Word>) => {
    if (data.kind !== "ready") return;
    crew.add(data.id);
    if (held !== undefined) air.postMessage({ kind: "hold", to: held } satisfies Word);
  });

  class HeldWorker extends NativeWorker {
    readonly #id: string;

    constructor(url: string | URL, options?: WorkerOptions) {
      const id = crypto.randomUUID();
      const child: Birth = { id, now: now(), held };
      const code = [
        "const early = [];",
        "const keep = ({ data, ports }) => { early.push({ data, ports }); };",
        'addEventListener("message", keep);',
        "(" + keepTime.toString() + ")(" + JSON.stringify(child) + ");",
        "await import(" + JSON.stringify(new URL(url, location.href).href) + ");",
        'removeEventListener("message", keep);',
        'for (const mail of early) dispatchEvent(new MessageEvent("message", mail));',
      ];
      const blob = new Blob([code.join("\n")], { type: "text/javascript" });
      super(URL.createObjectURL(blob), { ...options, type: "module" });
      this.#id = id;
    }

    override terminate(): void {
      crew.delete(this.#id);
      super.terminate();
    }
  }

  const everyone = async (to: number) => {
    const awaited = new Set(crew);
    await new Promise<void>((resolve) => {
      const hear = ({ data }: MessageEvent<Word>) => {
        if (data.kind === "done" && data.to === to) awaited.delete(data.id);
        if (awaited.size === 0) finish();
      };
      const finish = () => {
        air.removeEventListener("message", hear);
        resolve();
      };
      if (awaited.size === 0) {
        resolve();
        return;
      }
      air.addEventListener("message", hear);
      air.postMessage({ kind: "advance", to } satisfies Word);
      realRest(finish, 3000);
    });
  };
  const move = (step: number) => {
    for (const each of document.getAnimations()) {
      const end = Number(each.effect?.getComputedTiming().endTime ?? 0);
      const at = Number(each.currentTime ?? 0) + step;
      if (at >= end) {
        each.finish();
        continue;
      }
      each.pause();
      each.currentTime = at;
    }
  };
  let draft = false;
  const shapes = new WeakMap<GPUTextureView, GPUTexture>();
  const idle = new WeakSet<GPURenderPassEncoder>();
  const restBrush = () => {
    const [sheets, tables, brushes] = [
      GPUTexture.prototype,
      GPUCommandEncoder.prototype,
      GPURenderPassEncoder.prototype,
    ];
    const createView = Reflect.get(sheets, "createView") as (
      this: GPUTexture,
      ...given: Parameters<GPUTexture["createView"]>
    ) => GPUTextureView;
    sheets.createView = function (this: GPUTexture, ...given) {
      const view = createView.apply(this, given);
      shapes.set(view, this);
      return view;
    };
    const beginRenderPass = Reflect.get(tables, "beginRenderPass") as (
      this: GPUCommandEncoder,
      ...given: Parameters<GPUCommandEncoder["beginRenderPass"]>
    ) => GPURenderPassEncoder;
    tables.beginRenderPass = function (this: GPUCommandEncoder, pass) {
      const brush = beginRenderPass.call(this, pass);
      const [sheet] = [...pass.colorAttachments].map((each) =>
        shapes.get(each?.view as GPUTextureView),
      );
      if (draft && sheet && sheet.width !== sheet.height) idle.add(brush);
      return brush;
    };
    for (const stroke of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"] as const) {
      const native = brushes[stroke] as (...given: unknown[]) => undefined;
      Object.assign(brushes, {
        [stroke](this: GPURenderPassEncoder, ...given: unknown[]) {
          if (!idle.has(this)) native.apply(this, given);
        },
      });
    }
  };
  if ("GPUTexture" in globalThis) restBrush();

  const freeze = () => {
    for (const each of document.getAnimations()) if (each.playState === "running") each.pause();
    realFrame(freeze);
  };

  const heldTime: HeldTime = {
    hold: () => {
      held = now();
      air.postMessage({ kind: "hold", to: held } satisfies Word);
      freeze();
    },
    advance: async (span, step) => {
      const end = now() + span;
      while (now() < end) {
        const to = Math.min(end, now() + step);
        draft = to < end;
        move(to - now());
        await everyone(to);
        await turn(to);
        await new Promise((resolve) => {
          realRest(resolve, 0);
        });
        const due = [...frames.values()];
        frames.clear();
        for (const draw of due) draw(to);
        await new Promise(realFrame);
      }
    },
  };
  Object.assign(globalThis, {
    heldTime,
    Worker: HeldWorker,
    requestAnimationFrame: (draw: FrameRequestCallback) => {
      count += 1;
      const id = count;
      frames.set(id, draw);
      if (held === undefined)
        realFrame(() => {
          if (held === undefined && frames.delete(id)) draw(now());
        });
      return id;
    },
    cancelAnimationFrame: (id: number) => {
      frames.delete(id);
    },
  });
}
