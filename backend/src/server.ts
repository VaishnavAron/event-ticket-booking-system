import "dotenv/config";
import { app } from "./app";
import { prisma } from "./db/prisma";

const jwtSecret = process.env.JWT_SECRET ?? "";
if (!/^[a-f0-9]{64}$/i.test(jwtSecret)) {
  console.error("JWT_SECRET must be a 64-character hexadecimal string generated from 32 random bytes.");
  process.exitCode = 1;
} else {
  const port = Number(process.env.PORT ?? 3000);
  const server = app.listen(port, () => {
    console.log(`Listening on port ${port}`);
  });

  let stopping = false;
  function stopServer(): void {
    if (stopping) {
      return;
    }
    stopping = true;

    server.close((error) => {
      if (error) {
        console.error("Could not close the HTTP server cleanly.");
        process.exitCode = 1;
      }

      void prisma.$disconnect().catch(() => {
        console.error("Could not disconnect the database cleanly.");
        process.exitCode = 1;
      });
    });
  }

  process.once("SIGINT", stopServer);
  process.once("SIGTERM", stopServer);
}
