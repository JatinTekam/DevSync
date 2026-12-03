import type { RequestHandler } from "express";
import { logger } from "../shared/logger.js";

export const requestLogger: RequestHandler = (req, res, next) => {
  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const responseTimeMs = Math.round(
      Number(process.hrtime.bigint() - startedAt) / 1_000_000,
    );

    const { userId, username, usernameAttempt } = res.locals;

    logger.info(
      {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        responseTimeMs,
        ...(typeof userId === "string" ? { userId } : {}),
        ...(typeof username === "string" ? { username } : {}),
        ...(typeof usernameAttempt === "string" ? { usernameAttempt } : {}),
      },
      "HTTP request",
    );
  });

  next();
};