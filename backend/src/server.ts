import "dotenv/config";
import { app } from "./app";

const jwtSecret = process.env.JWT_SECRET ?? "";
if (!/^[a-f0-9]{64}$/i.test(jwtSecret)) {
  console.error("JWT_SECRET must be a 64-character hexadecimal string generated from 32 random bytes.");
  process.exitCode = 1;
} else {
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => {
    console.log(`Listening on port ${port}`);
  });
}
