// Starts `next dev` with the settings in .env.emulators, so the app talks to the local
// Firebase emulators instead of a real project. Run `npm run emulators` first.
//
// Variables already set in your shell win over the file (for example EMAIL_MODE=smtp).
// `node --env-file` cannot be used here because Next.js passes Node options on to its
// worker processes, and Node does not allow --env-file there.

import { spawn } from "node:child_process";
import { createRequire } from "node:module";

process.loadEnvFile(".env.emulators");

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");

const child = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
