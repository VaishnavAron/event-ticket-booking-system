import "dotenv/config";

export function getTestDatabaseUrl(): string {
  const connectionString = process.env.TEST_DATABASE_URL;

  if (!connectionString) {
    throw new Error("Set TEST_DATABASE_URL in backend/.env.");
  }

  const url = new URL(connectionString);
  const localHosts = ["127.0.0.1", "localhost", "[::1]"];

  if (
    url.protocol !== "postgresql:" ||
    !localHosts.includes(url.hostname) ||
    url.pathname !== "/tickets_test" ||
    url.username !== "tickets_test" ||
    url.search !== ""
  ) {
    throw new Error("TEST_DATABASE_URL must target the local tickets_test database and role without query options.");
  }

  return connectionString;
}
