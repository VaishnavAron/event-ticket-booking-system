import { Client } from "pg";
import { getTestDatabaseUrl } from "./database-url";

test("the test connection reaches the dedicated PostgreSQL database", async () => {
  const client = new Client({
    connectionString: getTestDatabaseUrl(),
    connectionTimeoutMillis: 5000,
  });

  try {
    await client.connect();
    const { rows } = await client.query(
      "SELECT current_database() AS database, current_user AS username",
    );

    expect(rows).toEqual([{ database: "tickets_test", username: "tickets_test" }]);
  } finally {
    await client.end();
  }
});
