import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const { default: react } = await import("@vitejs/plugin-react");

  return {
    plugins: [react()],
    resolve: {
      tsconfigPaths: true,
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./tests/setup.ts"],
      include: [
        "packages/**/*.test.ts",
        "apps/web/**/*.test.{ts,tsx}",
        "tests/unit/**/*.test.{ts,tsx}",
      ],
      coverage: {
        provider: "v8",
        reporter: ["text", "json-summary", "html"],
        thresholds: {
          statements: 80,
          branches: 75,
          functions: 80,
          lines: 80,
        },
      },
    },
  };
});
