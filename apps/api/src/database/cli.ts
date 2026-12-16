import { env } from "../config/env";
import { maintain } from "./maintenance";
try {
  console.log(await maintain(env.DATA_DIR, process.argv.slice(2)));
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Database operation failed",
  );
  process.exitCode = 1;
}
