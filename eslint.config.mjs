import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    settings: {
      next: {
        rootDir: "apps/web/",
      },
    },
  },
  globalIgnores([
    "**/.next/**",
    "**/node_modules/**",
    "**/.pnpm-store/**",
    "**/.git/**",
    "**/coverage/**",
    "**/playwright-report/**",
    "**/test-results/**",
    "apps/web/next-env.d.ts",
    "packages/database/src/database.generated.ts",
  ]),
]);
