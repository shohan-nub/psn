import { config as loadEnv } from "dotenv";
import { closeDatabasePool, getDb } from "../src/db/client";
import { syncDefaultMediaSlots } from "../src/server/sections/registry";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

async function main() {
  const db = getDb();
  const count = await syncDefaultMediaSlots(db);
  console.log(`Synchronized ${count} default PSN Studio media slots in MariaDB.`);
}

main()
  .catch((err) => {
    console.error("Failed to seed media slots:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabasePool();
  });
