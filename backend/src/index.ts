/**
 * HTTP server bootstrap: env validation, DB connect, listen on configured host/port.
 *
 * Responsibility: process-level error hooks and start listening for the REST API.
 * Layer: backend process entry
 * Depends on: config, @project/db, @project/server-kit, ./app.js
 * Consumers: node dist/index.js
 */

import config from "config";
import http from "http";
import { connectDatabase, prisma } from "@project/db";
import { configurePushNotifications } from "@project/push-notifications";
import { validateBackendProductionSecuritySettings } from "@project/server-kit/validateBackendSecurity";
import { app } from "./app.js";
import { scheduleItemAnalysis } from "./services/content/itemAnalysis.js";
import { scheduleRetentionPushes } from "./services/push/retentionPushes.js";
import { logError, logInfo } from "./utils/logger.js";

process.on("unhandledRejection", (reason) => {
  logError("[APP]", reason, { type: "unhandledRejection" });
  process.exit(1);
});
process.on("uncaughtException", (error) => {
  logError("[APP]", error, { type: "uncaughtException" });
  process.exit(1);
});

validateBackendProductionSecuritySettings();
// Server push (SPEC 5.2); a no-op until PUSH_ENABLED is set.
configurePushNotifications({ enabled: config.get<boolean>("push.enabled"), accessToken: config.get<string>("push.expoAccessToken") });

await connectDatabase();

const server = http.createServer(app);

const port = Number(config.get<number | string>("app.port"));
const host = config.get<string>("app.host");
server.listen(port, host, () => {
  logInfo("[APP]", "server-started", {
    port,
    host,
    localUrl: `http://localhost:${port}`,
  });
});
scheduleItemAnalysis();
if (config.get<boolean>("push.enabled")) scheduleRetentionPushes();

/** Stop accepting connections, let in-flight requests finish (10 s cap), then release the DB. */
async function shutdown() {
  const forceExit = setTimeout(() => process.exit(1), 10_000).unref();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
  clearTimeout(forceExit);
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
