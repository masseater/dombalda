import { defineConfig } from "vite-plus";

const UNEVEN =
  "sin cos tan asin acos atan atan2 sinh cosh tanh exp expm1 pow hypot log log1p log2 log10 cbrt";

export default defineConfig({
  base: "/dombalda/",
  build: { target: "esnext", chunkSizeWarningLimit: 3000 },
  test: { include: ["src/**/*.test.ts"], testTimeout: 60_000 },
  fmt: { ignorePatterns: ["public/**", "LICENSE"] },
  staged: { "*": "vp fmt --no-error-on-unmatched-pattern" },
  lint: {
    options: { typeAware: true, typeCheck: true, denyWarnings: true },
    rules: { "typescript/restrict-template-expressions": ["error", { allowNumber: true }] },
    overrides: [
      {
        files: ["src/{rules,sim,heroes,brains}/**"],
        excludeFiles: ["**/*.test.ts"],
        rules: {
          "no-restricted-globals": ["error", "Date", "performance"],
          "no-restricted-properties": [
            "error",
            {
              object: "Math",
              property: "random",
              message: "試合を同じ種から再現できなくなる。world.dice を使う",
            },
            ...UNEVEN.split(" ").map((property) => ({
              object: "Math",
              property,
              message: "ブラウザごとに値が違い、同じ種の試合が分かれる。#/math.ts か四則で書く",
            })),
          ],
        },
      },
    ],
  },
  run: {
    tasks: {
      verify: { command: "vp check", dependsOn: ["fallow"] },
      fallow:
        "fallow --only-analyses dead-code,architecture,duplication --quiet --fail-on-findings",
      ci: "vp test run",
    },
  },
});
