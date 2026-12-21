import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { listOrganizationsController } from "./organization.controller.js";
import { projectRouter } from "../projects/project.routes.js";
import { memberRouter } from "../members/member.routes.js";
import { githubOrganizationRouter } from "../github/github.routes.js";

export const organizationRouter = Router();

organizationRouter.get("/", requireAuth, listOrganizationsController);
organizationRouter.use("/:organizationId/projects",projectRouter);
organizationRouter.use("/:organizationId/members",memberRouter);
organizationRouter.use("/:organizationId/github",githubOrganizationRouter);