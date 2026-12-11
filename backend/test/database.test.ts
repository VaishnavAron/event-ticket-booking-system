import "dotenv/config";
import { Client } from "pg";

test("the test connection reaches the dedicated PostgreSQL database", async () => {
  const connectionString = process.env.TEST_DATABASE_URL;

  if (!connectionString) {
    throw new Error("Set TEST_DATABASE_URL in backend/.env.");
  }

  const client = new Client({ connectionString, connectionTimeoutMillis: 5000 });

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
