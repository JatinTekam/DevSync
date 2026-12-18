import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { listOrganizationsController } from "./organization.controller.js";
import { projectRouter } from "../projects/project.routes.js";

export const organizationRouter = Router();

organizationRouter.get("/", requireAuth, listOrganizationsController);
organizationRouter.use("/:organizationId/projects",projectRouter);