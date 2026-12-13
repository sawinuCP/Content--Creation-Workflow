import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts", "apps/*/src/**/*.test.ts"],
    environment: "node",
    testTimeout: 60000,
    env: {
      CONTENT_WORKFLOW_FORCE_PLACEHOLDER: "1",
    },
  },
});
