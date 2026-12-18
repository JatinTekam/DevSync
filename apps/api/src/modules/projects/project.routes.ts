import { Router } from "express";
import {
  requireOrganization,
  requireOrganizationManager,
} from "../../middleware/require-organization.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { validateBody } from "../../middleware/validate-body.js";
import {
  createProjectSchema,
  updateProjectSchema,
} from "./project.schema.js";
import {
  createProjectController,
  deleteProjectController,
  getProjectController,
  listProjectsController,
  updateProjectController,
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