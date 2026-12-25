import { config as loadEnv } from "dotenv";
import { closeDatabasePool, getDb } from "../src/db/client";
import {
  processNextMediaJob,
  recoverStaleProcessingJobs,
} from "../src/server/media/videoWorker";
import { cleanupStaleTempFiles } from "../src/server/media/storage";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

const runOnce = process.argv.includes("--once");
const pollMs = 2500;

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const db = getDb();
  let stopped = false;

  const stop = () => {
    stopped = true;
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  console.log(
    `[PSN Media Worker] Started (${runOnce ? "single-pass mode" : `polling every ${pollMs}ms`}).`,
  );

  const recovered = await recoverStaleProcessingJobs(db);
  if (recovered.requeued > 0 || recovered.failed > 0) {
    console.log(
      `[PSN Media Worker] Recovered stale jobs — requeued: ${recovered.requeued}, failed: ${recovered.failed}.`,
    );
  }
  await cleanupStaleTempFiles();

  let processedCount = 0;

  while (!stopped) {
    const worked = await processNextMediaJob(db);
    if (worked) {
      processedCount += 1;
      continue;
    }
    if (runOnce) {
      break;
    }
    await sleep(pollMs);
  }

  console.log(
    `[PSN Media Worker] Stopped cleanly. Jobs processed: ${processedCount}.`,
  );
}

main()
  .catch((err) => {
    console.error("[PSN Media Worker] Fatal error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabasePool();
  });
