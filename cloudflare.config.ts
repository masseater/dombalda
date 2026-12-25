import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/server/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "dombalda",
    entrypoint,
    compatibilityDate: "2026-12-17",
    workersDev: true,
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: ["/api/*"] },
    limits: { cpuMs: 30_000 },
    observability: { logs: { enabled: true, invocationLogs: false } },
    exports: {
      Hall: exports.durableObject({ storage: "sqlite" }),
      Table: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
