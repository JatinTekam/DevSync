import { Router } from "express";
import {
  requireOrganization,
  requireOrganizationManager,
} from "../../middleware/require-organization.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { validateBody } from "../../middleware/validate-body.js";
import {
  createProjectSchema,
  linkGitHubRepositorySchema,
  updateProjectSchema,
} from "./project.schema.js";
import {
  listProjectActivityController,
  createProjectController,
  deleteProjectController,
  getProjectController,
  linkGitHubRepositoryController,
  listProjectRepositoriesController,
  listProjectsController,
  updateProjectController,
  listProjectPullRequestOverlapsController,
  syncProjectPullRequestSnapshotsController,
} from "./project.controller.js";

export const projectRouter = Router({ mergeParams: true });

projectRouter.use(requireAuth, requireOrganization);

projectRouter.get("/", listProjectsController);
projectRouter.get("/:projectId", getProjectController);

projectRouter.post(
  "/",
  requireOrganizationManager,
  validateBody(createProjectSchema),
  createProjectController,
);

projectRouter.get(
  "/:projectId/repositories",
  listProjectRepositoriesController,
);

projectRouter.post(
  "/:projectId/repositories",
  requireOrganizationManager,
  validateBody(linkGitHubRepositorySchema),
  linkGitHubRepositoryController,
);

projectRouter.get(
  "/:projectId/activity",
  listProjectActivityController,
);

projectRouter.patch(
  "/:projectId",
  requireOrganizationManager,
  validateBody(updateProjectSchema),
  updateProjectController,
);

projectRouter.delete(
  "/:projectId",
  requireOrganizationManager,
  deleteProjectController,
);

projectRouter.get(
  "/:projectId/pull-request-overlaps",
  listProjectPullRequestOverlapsController,
);

projectRouter.post(
  "/:projectId/pull-request-overlaps/sync",
  requireOrganizationManager,
  syncProjectPullRequestSnapshotsController,
);