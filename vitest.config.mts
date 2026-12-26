import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests: pure TypeScript, no Firebase, no network. Run with `npm test`.
// Access-rules tests live in tests/rules and run with `npm run test:rules`.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
