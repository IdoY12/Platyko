/**
 * Composes the Express application: request ids, security headers, CORS, JSON, routers, errors.
 *
 * Responsibility: wire global middleware and mount versioned API routers.
 * Layer: backend HTTP entry (imported by index.ts)
 * Depends on: express, helmet, cors, @project/server-kit/cors, routers, middlewares
 * Consumers: index.ts
 */

import config from "config";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { resolveExpressCorsOrigin } from "@project/server-kit/cors";
import { authRouter } from "./routers/auth.js";
import { contentRouter } from "./routers/content.js";
import { leagueRouter } from "./routers/league.js";
import { progressRouter } from "./routers/progress.js";
import { pushRouter } from "./routers/push.js";
import { socialRouter } from "./routers/social.js";
import { badgeRouter } from "./routers/badge.js";
import { userRouter } from "./routers/user.js";
import { webhooksRouter } from "./routers/webhooks.js";
import { authMiddleware } from "./middlewares/auth.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import { requestId } from "./middlewares/requestId.js";
import { requestLogger } from "./middlewares/requestLogger.js";

const app = express();
app.disable("x-powered-by");
app.use(requestId);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

if (config.get<boolean>("app.trustProxy")) {
  app.set("trust proxy", 1);
}

app.use(
  cors({
    origin: resolveExpressCorsOrigin(),
    credentials: config.get<boolean>("app.cors.credentials"),
  }),
);
// Webhooks need the raw body for signature verification, so they mount before the JSON parser.
app.use("/api/webhooks", webhooksRouter);
// A guest's whole history arrives in one merge request (SPEC 3.2): it alone may be larger.
// Signed in first: an anonymous caller must not make the server buffer and parse 8 MB.
app.use("/api/progress/guest-merge", authMiddleware, express.json({ limit: config.get<string>("app.guestMergeJsonLimit") }));
app.use(express.json({ limit: config.get<string>("app.bodyParserJsonLimit") }));
app.use(requestLogger);

app.get("/health", (_req, res) => res.json({ ok: true, service: "platyko-backend" }));
app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/content", contentRouter);
app.use("/api/progress", progressRouter);
app.use("/api/social", socialRouter);
app.use("/api/league", leagueRouter);
app.use("/api/push", pushRouter);
app.use("/api/badge", badgeRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export { app };
