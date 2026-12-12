import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

function runServer(script: string, jwtSecret: string) {
  return spawnSync(process.execPath, ["--import", "tsx", "--eval", script], {
    cwd: resolve(__dirname, ".."),
    env: { ...process.env, JWT_SECRET: jwtSecret, PORT: "0" },
    encoding: "utf8",
    timeout: 8_000,
  });
}

test("refuses to start listening with an invalid JWT secret", () => {
  const invalidSecret = "short-jwt-test-value";
  const result = runServer(
    'require("./src/server.ts"); setTimeout(() => process.exit(process.exitCode ?? 0), 300).unref();',
    invalidSecret,
  );

  expect(result.error).toBeUndefined();
  expect(result.status).toBe(1);
  expect(result.stdout).not.toContain("Listening");
  expect(result.stderr).toContain("JWT_SECRET");
  expect(result.stderr).not.toContain(invalidSecret);
});
