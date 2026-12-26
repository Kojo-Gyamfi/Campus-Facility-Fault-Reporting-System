import { defineConfig } from "vitest/config";

// Access-rules tests: run firestore.rules in the Firestore emulator.
// Run with `npm run test:rules`, which starts the emulator through `firebase emulators:exec`
// (Java 21+ and the Firebase CLI are needed). The unit tests use vitest.config.mts instead.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts"],
    // Every test talks to the emulator, and test files share its data: run them one at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    teardownTimeout: 30_000,
  },
});
