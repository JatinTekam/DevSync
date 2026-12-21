import { Router, type RequestHandler } from "express";
import { z } from "zod";
import {
  requireOrganization,
  requireOrganizationManager,
} from "../../middleware/require-organization.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { AppError } from "../../shared/errors/app-error.js";
import { env } from "../../config/env.js";
import {
  beginGitHubConnection,
  completeGitHubConnection,
  listOrganizationGitHubRepositories,
} from "./github.service.js";

function getLocalString(value: unknown): string {
  if (typeof value !== "string") {
    throw new AppError(500, "INTERNAL_SERVER_ERROR", "Unexpected server error");
  }
  return value;
}

export const githubOrganizationRouter = Router({ mergeParams: true });
githubOrganizationRouter.use(requireAuth, requireOrganization);

githubOrganizationRouter.post(
  "/connect",
  requireOrganizationManager,
  async (_req, res) => {
    const authorizationUrl = await beginGitHubConnection(
      getLocalString(res.locals.organizationId),
      getLocalString(res.locals.userId),
    );
    res.status(200).json({ authorizationUrl });
  },
);

githubOrganizationRouter.get("/repositories", async (_req, res) => {
  const repositories = await listOrganizationGitHubRepositories(
    getLocalString(res.locals.organizationId),
  );
  res.status(200).json({ repositories });
});

export const githubCallbackRouter = Router();

const callbackController: RequestHandler = async (req, res) => {
  if (typeof req.query.error === "string") {
    throw new AppError(400, "GITHUB_AUTHORIZATION_DENIED", "GitHub authorization was cancelled");
  }

  const parsed = z.object({
    code: z.string().min(1),
    state: z.string().min(40),
  }).safeParse({
    code: req.query.code,
    state: req.query.state,
  });

  if (!parsed.success) {
    throw new AppError(400, "GITHUB_CALLBACK_INVALID", "Invalid GitHub callback");
  }

  await completeGitHubConnection(parsed.data.state, parsed.data.code);

  const destination = new URL("/workspace", env.WEB_ORIGIN);
  destination.searchParams.set("github", "connected");
  res.redirect(destination.toString());
};

githubCallbackRouter.get("/callback", callbackController);