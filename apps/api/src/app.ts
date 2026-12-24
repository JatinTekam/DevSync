import cors from "cors";
import express from "express";
import { corsOptions } from "./config/cors.js";
import { errorHandler } from "./middleware/error-handler.js";
import { AppError } from "./shared/errors/app-error.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { organizationRouter } from "./modules/organizations/organization.routes.js";
import { requestLogger } from "./middleware/request-logger.js";
import { githubCallbackRouter } from "./modules/github/github.routes.js";
import { githubWebhookRouter } from "./modules/github/github-webhook.routes.js";

export function createApp() {
  const app = express();

  app.use(requestLogger);
  app.use(cors(corsOptions));

  app.use(
  "/api/v1/github/webhook",
  express.raw({ type: "application/json", limit: "25mb" }),
  githubWebhookRouter,
);

  app.use(express.json());

  //Routes
  app.get("/api/v1/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      service: "devsync-api",
    });
  });

  //Auth-Routes
  app.use("/api/v1/auth",authRouter)

  //Organization-Routes
  app.use("/api/v1/organizations",organizationRouter);
  app.use("/api/v1/github",githubCallbackRouter);

  app.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "Route not found"));
  });

  app.use(errorHandler);

  return app;
}
