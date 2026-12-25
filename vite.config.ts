import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig(({ mode }) => ({
  plugins: mode === "test" ? [] : [cloudflare()],
  build: { target: "esnext", chunkSizeWarningLimit: 3000 },
  test: { include: ["src/**/*.test.ts"], testTimeout: 60_000 },
  fmt: { ignorePatterns: ["public/**", "LICENSE"] },
  staged: { "*": "vp fmt --no-error-on-unmatched-pattern" },
  lint: {
    ignorePatterns: [".cloudflare/**"],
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
}));
