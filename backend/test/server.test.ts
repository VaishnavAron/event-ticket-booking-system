import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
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

test("drains the listener and disconnects Prisma on shutdown", () => {
  const result = runServer(`
    const { prisma } = require("./src/db/prisma.ts");
    const disconnect = prisma.$disconnect.bind(prisma);
    prisma.$disconnect = async () => {
      await disconnect();
      console.log("Prisma disconnected");
    };
    require("./src/server.ts");
    prisma.event.count().then(() => {
      setTimeout(() => process.exit(2), 1500).unref();
      process.emit("SIGTERM", "SIGTERM");
    }).catch(() => {
      console.error("Could not query the test database.");
      process.exitCode = 3;
    });
  `, randomBytes(32).toString("hex"));

  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stdout).toContain("Listening");
  expect(result.stdout).toContain("Prisma disconnected");
});
