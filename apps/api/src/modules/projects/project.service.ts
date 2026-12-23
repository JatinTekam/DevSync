import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../db/prisma.js";
import { AppError } from "../../shared/errors/app-error.js";
import { listOrganizationGitHubRepositories } from "../github/github.service.js";
import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "./project.schema.js";

export class ProjectNotFoundError extends AppError {
  constructor() {
    super(404, "PROJECT_NOT_FOUND", "Project not found");
  }
}

export class ProjectSlugConflictError extends AppError {
  constructor() {
    super(409, "PROJECT_SLUG_CONFLICT", "A project with this slug already exists in the organization");
  }
}

function createSlug(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 63)
    .replace(/-+$/g, "");

  return slug || "project";
}

function rethrowProjectError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    throw new ProjectSlugConflictError();
  }

  throw error;
}

const projectSelection = {
  id: true,
  organizationId: true,
  name: true,
  slug: true,
  description: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listProjects(organizationId: string) {
  return prisma.project.findMany({
    where: { organizationId },
    select: projectSelection,
    orderBy: { createdAt: "desc" },
  });
}

export async function getProject(
  organizationId: string,
  projectId: string,
) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
    select: projectSelection,
  });

  if (!project) {
    throw new ProjectNotFoundError();
  }

  return project;
}

export async function createProject(
  organizationId: string,
  input: CreateProjectInput,
) {
  try {
    return await prisma.project.create({
      data: {
        organizationId,
        name: input.name,
        slug: input.slug ?? createSlug(input.name),
        description: input.description ?? null,
      },
      select: projectSelection,
    });
  } catch (error) {
    rethrowProjectError(error);
  }
}

export async function updateProject(
  organizationId: string,
  projectId: string,
  input: UpdateProjectInput,
) {
  const existingProject = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
    select: { id: true },
  });

  if (!existingProject) {
    throw new ProjectNotFoundError();
  }

  try {
    return await prisma.project.update({
      where: { id: existingProject.id },
      data: input,
      select: projectSelection,
    });
  } catch (error) {
    rethrowProjectError(error);
  }
}

export async function deleteProject(
  organizationId: string,
  projectId: string,
) {
  const result = await prisma.project.deleteMany({
    where: { id: projectId, organizationId },
  });

  if (result.count === 0) {
    throw new ProjectNotFoundError();
  }
}

export async function listProjectRepositories(
  organizationId: string,
  projectId: string,
) {
  await getProject(organizationId, projectId);

  return prisma.repository.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
  });
}

export async function linkGitHubRepositoryToProject(
  organizationId: string,
  projectId: string,
  providerRepositoryId: string,
) {
  await getProject(organizationId, projectId);

  const availableRepositories =
    await listOrganizationGitHubRepositories(organizationId);

  const githubRepository = availableRepositories.find(
    (repository) => repository.id === providerRepositoryId,
  );

  if (!githubRepository) {
    throw new AppError(
      404,
      "GITHUB_REPOSITORY_NOT_ACCESSIBLE",
      "That repository is not accessible through this organization's GitHub installation",
    );
  }

  const name = githubRepository.fullName.slice(
    githubRepository.fullName.lastIndexOf("/") + 1,
  );

  return prisma.repository.create({
    data: {
      projectId,
      provider: "GITHUB",
      providerRepositoryId: githubRepository.id,
      name,
      remoteUrl: githubRepository.cloneUrl,
      defaultBranch: githubRepository.defaultBranch,
    },
  });
}

export async function listProjectActivity(
  organizationId: string,
  projectId: string,
  limit = 50,
) {
  await getProject(organizationId, projectId);

  return prisma.gitHubWebhookEvent.findMany({
    where: {
      repository: {
        projectId,
      },
    },
    select: {
      id: true,
      eventType: true,
      action: true,
      summary: true,
      actorLogin: true,
      htmlUrl: true,
      occurredAt: true,
      receivedAt: true,
      repository: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: {
      receivedAt: "desc",
    },
    take: limit,
  });
}