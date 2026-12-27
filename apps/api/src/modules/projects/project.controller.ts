import type { RequestHandler } from "express";
import { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";
import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "./project.schema.js";
import {
  createProject,
  deleteProject,
  getProject,
  listProjectPullRequestOverlaps,
  listProjects,
  updateProject,
} from "./project.service.js";
import type { LinkGitHubRepositoryInput } from "./project.schema.js";
import {
  linkGitHubRepositoryToProject,
  listProjectRepositories,
  listProjectActivity,
  syncProjectPullRequestSnapshots 
} from "./project.service.js";


function getOrganizationId(value: unknown): string {
  if (typeof value !== "string") {
    throw new AppError(
      500,
      "INTERNAL_SERVER_ERROR",
      "An unexpected error occurred",
    );
  }

  return value;
}

function getProjectId(value: unknown): string {
  return z.uuid().parse(value);
}

export const listProjectsController: RequestHandler = async (_req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const projects = await listProjects(organizationId);

  res.status(200).json({ projects });
};

export const getProjectController: RequestHandler = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const projectId = getProjectId(req.params.projectId);
  const project = await getProject(organizationId, projectId);

  res.status(200).json({ project });
};

export const createProjectController: RequestHandler<
  Record<string, string>,
  unknown,
  CreateProjectInput
> = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const project = await createProject(organizationId, req.body);

  res.status(201).json({ project });
};

export const updateProjectController: RequestHandler<
  Record<string, string>,
  unknown,
  UpdateProjectInput
> = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const projectId = getProjectId(req.params.projectId);
  const project = await updateProject(organizationId, projectId, req.body);

  res.status(200).json({ project });
};

export const deleteProjectController: RequestHandler = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const projectId = getProjectId(req.params.projectId);

  await deleteProject(organizationId, projectId);

  res.status(204).end();
};

export const listProjectRepositoriesController: RequestHandler = async (
  req,
  res,
) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const projectId = getProjectId(req.params.projectId);
  const repositories = await listProjectRepositories(
    organizationId,
    projectId,
  );

  res.status(200).json({ repositories });
};

export const linkGitHubRepositoryController: RequestHandler<
  Record<string, string>,
  unknown,
  LinkGitHubRepositoryInput
> = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const projectId = getProjectId(req.params.projectId);
  const repository = await linkGitHubRepositoryToProject(
    organizationId,
    projectId,
    req.body.providerRepositoryId,
  );

  res.status(201).json({ repository });
};


export const listProjectActivityController: RequestHandler = async (req, res) => {
  const organizationId = getOrganizationId(res.locals.organizationId);
  const projectId = getProjectId(req.params.projectId);

  const limitResult = z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .safeParse(req.query.limit ?? "50");

  if (!limitResult.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Activity limit must be between 1 and 100",
    );
  }

  const activity = await listProjectActivity(
    organizationId,
    projectId,
    limitResult.data,
  );

  res.status(200).json({ activity });
};


export const listProjectPullRequestOverlapsController: RequestHandler =
  async (req, res) => {
    const organizationId = getOrganizationId(res.locals.organizationId);
    const projectId = getProjectId(req.params.projectId);

    const result = await listProjectPullRequestOverlaps(
      organizationId,
      projectId,
    );

    res.status(200).json(result);
  };

  export const syncProjectPullRequestSnapshotsController: RequestHandler =
  async (req, res) => {
    const organizationId = getOrganizationId(res.locals.organizationId);
    const projectId = getProjectId(req.params.projectId);

    const result = await syncProjectPullRequestSnapshots(
      organizationId,
      projectId,
    );

    res.status(200).json(result);
  };