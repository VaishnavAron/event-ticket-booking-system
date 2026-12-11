import { defineConfig } from "prisma/config";
import { getTestDatabaseUrl } from "./test/database-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: getTestDatabaseUrl(),
  },
});
