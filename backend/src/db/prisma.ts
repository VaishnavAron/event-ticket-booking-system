import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required.");
}

if (process.env.NODE_ENV === "production") {
  const target = URL.parse(databaseUrl);
  if (!target || !["postgresql:", "postgres:"].includes(target.protocol)) {
    throw new Error("Production DATABASE_URL must be a PostgreSQL URL.");
  }

  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname);
  const tlsModes = target.searchParams.getAll("sslmode");
  if (!isLoopback && (tlsModes.length !== 1 || tlsModes[0] !== "verify-full")) {
    throw new Error("Remote production DATABASE_URL requires sslmode=verify-full.");
  }
}

const adapter = new PrismaPg({ connectionString: databaseUrl });

export const prisma = new PrismaClient({ adapter });
