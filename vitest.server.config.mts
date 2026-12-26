import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Server tests: call the API route handlers against the Auth and Firestore emulators.
// Run with `npm run test:server`, which starts the emulators on their own ports
// (firebase.server-tests.json), so it can run next to `npm run test:rules` or a dev session.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/server/**/*.test.ts"],
    // Test files share the emulators' data: run them one at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      FIREBASE_PROJECT_ID: "demo-campus-fault-server",
      EMAIL_MODE: "log",
      APP_BASE_URL: "http://localhost:3000",
    },
  },
});
