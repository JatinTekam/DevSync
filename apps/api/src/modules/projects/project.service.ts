import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../db/prisma.js";
import { AppError } from "../../shared/errors/app-error.js";
import { listOrganizationGitHubRepositories, listOpenGitHubPullRequestsWithFiles,type GitHubPullRequestWithFiles,} from "../github/github.service.js";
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

type PullRequestSnapshotUpdate = {
  repositoryId: string;
  pullRequests: GitHubPullRequestWithFiles[];
};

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

function getGitHubOwnerAndRepository(remoteUrl: string) {
  let url: URL;

  try {
    url = new URL(remoteUrl);
  } catch {
    throw new AppError(
      500,
      "GITHUB_REPOSITORY_URL_INVALID",
      "A linked GitHub repository has an invalid URL",
    );
  }

  const parts = url.pathname
    .replace(/\.git$/, "")
    .split("/")
    .filter(Boolean);

  if (url.hostname !== "github.com" || parts.length !== 2) {
    throw new AppError(
      500,
      "GITHUB_REPOSITORY_URL_INVALID",
      "A linked GitHub repository has an invalid URL",
    );
  }

  return { owner: parts[0]!, repositoryName: parts[1]! };
}


async function persistPullRequestSnapshots(
  updates: PullRequestSnapshotUpdate[],
  syncedAt: Date,
) {
  await prisma.$transaction(async (tx) => {
    for (const update of updates) {
      await tx.gitHubPullRequestSnapshot.deleteMany({
        where: { repositoryId: update.repositoryId },
      });

      if (update.pullRequests.length > 0) {
        await tx.gitHubPullRequestSnapshot.createMany({
          data: update.pullRequests.map((pullRequest) => ({
            repositoryId: update.repositoryId,
            number: pullRequest.number,
            title: pullRequest.title.slice(0, 500),
            htmlUrl: pullRequest.htmlUrl,
            author: pullRequest.author,
            baseBranch: pullRequest.baseBranch.slice(0, 255),
            headBranch: pullRequest.headBranch.slice(0, 255),
            draft: pullRequest.draft,
            providerUpdatedAt: new Date(pullRequest.updatedAt),
            files: pullRequest.files,
            syncedAt,
          })),
        });
      }

      await tx.repository.update({
        where: { id: update.repositoryId },
        data: { lastPullRequestSyncedAt: syncedAt },
      });
    }
  });
}

export async function syncGitHubRepositoryPullRequestSnapshots(
  organizationId: string,
  providerRepositoryId: string,
  installationId: bigint,
) {
  const repositories = await prisma.repository.findMany({
    where: {
      provider: "GITHUB",
      providerRepositoryId,
      project: { is: { organizationId } },
    },
    select: { id: true, remoteUrl: true },
  });

  if (repositories.length === 0) {
    return 0;
  }

  const { owner, repositoryName } = getGitHubOwnerAndRepository(
    repositories[0]!.remoteUrl,
  );

  const pullRequests = await listOpenGitHubPullRequestsWithFiles(
    installationId,
    owner,
    repositoryName,
  );

  if (pullRequests === null) {
    throw new AppError(
      502,
      "GITHUB_REPOSITORY_ACCESS_LOST",
      "The GitHub installation cannot access this repository",
    );
  }

  const syncedAt = new Date();

  await persistPullRequestSnapshots(
    repositories.map((repository) => ({
      repositoryId: repository.id,
      pullRequests,
    })),
    syncedAt,
  );

  return pullRequests.length;
}

export async function syncProjectPullRequestSnapshots(
  organizationId: string,
  projectId: string,
) {
  await getProject(organizationId, projectId);

  const repositories = await prisma.repository.findMany({
    where: { projectId, provider: "GITHUB" },
    select: { id: true, remoteUrl: true },
  });

  if (repositories.length === 0) {
    return {
      repositoriesSynced: 0,
      pullRequestsSynced: 0,
      syncedAt: null,
    };
  }

  const installations = await prisma.gitHubInstallation.findMany({
    where: { organizationId },
    select: { installationId: true },
  });

  if (installations.length === 0) {
    throw new AppError(
      404,
      "GITHUB_NOT_CONNECTED",
      "No GitHub installation is connected to this organization",
    );
  }

  const updates: PullRequestSnapshotUpdate[] = [];

  for (const repository of repositories) {
    const { owner, repositoryName } = getGitHubOwnerAndRepository(
      repository.remoteUrl,
    );

    let pullRequests: GitHubPullRequestWithFiles[] | null = null;

    for (const installation of installations) {
      pullRequests = await listOpenGitHubPullRequestsWithFiles(
        installation.installationId,
        owner,
        repositoryName,
      );

      if (pullRequests !== null) {
        break;
      }
    }

    if (pullRequests === null) {
      throw new AppError(
        502,
        "GITHUB_REPOSITORY_ACCESS_LOST",
        `No connected GitHub installation can access ${owner}/${repositoryName}`,
      );
    }

    updates.push({ repositoryId: repository.id, pullRequests });
  }

  const syncedAt = new Date();
  await persistPullRequestSnapshots(updates, syncedAt);

  return {
    repositoriesSynced: updates.length,
    pullRequestsSynced: updates.reduce(
      (count, update) => count + update.pullRequests.length,
      0,
    ),
    syncedAt: syncedAt.toISOString(),
  };
}



type ProjectPullRequest = {
  repositoryId: string;
  repositoryName: string;
  number: number;
  title: string;
  htmlUrl: string;
  author: string | null;
  baseBranch: string;
  headBranch: string;
  draft: boolean;
  updatedAt: string;
  files: string[];
};

export async function listProjectPullRequestOverlaps(
  organizationId: string,
  projectId: string,
) {
  await getProject(organizationId, projectId);

  const repositories = await prisma.repository.findMany({
    where: {
      projectId,
      provider: "GITHUB",
    },
    select: {
      id: true,
      name: true,
      lastPullRequestSyncedAt: true,
      pullRequestSnapshots: {
        select: {
          number: true,
          title: true,
          htmlUrl: true,
          author: true,
          baseBranch: true,
          headBranch: true,
          draft: true,
          providerUpdatedAt: true,
          files: true,
        },
        orderBy: { providerUpdatedAt: "desc" },
      },
    },
  });

  const pullRequests: ProjectPullRequest[] = repositories.flatMap(
    (repository) =>
      repository.pullRequestSnapshots.map((snapshot) => ({
        repositoryId: repository.id,
        repositoryName: repository.name,
        number: snapshot.number,
        title: snapshot.title,
        htmlUrl: snapshot.htmlUrl,
        author: snapshot.author,
        baseBranch: snapshot.baseBranch,
        headBranch: snapshot.headBranch,
        draft: snapshot.draft,
        updatedAt: snapshot.providerUpdatedAt.toISOString(),
        files: snapshot.files,
      })),
  );

  const syncedTimes = repositories.flatMap((repository) =>
    repository.lastPullRequestSyncedAt
      ? [repository.lastPullRequestSyncedAt.getTime()]
      : [],
  );

  // Report a project sync time only when every linked GitHub repo has synced.
  const lastSyncedAt =
    repositories.length > 0 && syncedTimes.length === repositories.length
      ? new Date(Math.min(...syncedTimes)).toISOString()
      : null;

  const pullRequestsByFile = new Map<
    string,
    {
      repositoryId: string;
      repositoryName: string;
      filePath: string;
      pullRequests: Array<{
        number: number;
        title: string;
        htmlUrl: string;
      }>;
    }
  >();

  for (const pullRequest of pullRequests) {
    for (const filePath of pullRequest.files) {
      const key = `${pullRequest.repositoryId}:${filePath}`;
      const entry = pullRequestsByFile.get(key) ?? {
        repositoryId: pullRequest.repositoryId,
        repositoryName: pullRequest.repositoryName,
        filePath,
        pullRequests: [],
      };

      entry.pullRequests.push({
        number: pullRequest.number,
        title: pullRequest.title,
        htmlUrl: pullRequest.htmlUrl,
      });

      pullRequestsByFile.set(key, entry);
    }
  }

  const overlaps = [...pullRequestsByFile.values()]
    .filter((entry) => entry.pullRequests.length > 1)
    .sort((a, b) => a.filePath.localeCompare(b.filePath));

  const overlappingFilesByPullRequest = new Map<string, Set<string>>();

  for (const overlap of overlaps) {
    for (const pullRequest of overlap.pullRequests) {
      const key = `${overlap.repositoryId}:${pullRequest.number}`;
      const files = overlappingFilesByPullRequest.get(key) ?? new Set<string>();
      files.add(overlap.filePath);
      overlappingFilesByPullRequest.set(key, files);
    }
  }

  return {
    lastSyncedAt,
    pullRequests: pullRequests.map(({ files, ...pullRequest }) => ({
      ...pullRequest,
      changedFileCount: files.length,
      overlappingFiles: [
        ...(overlappingFilesByPullRequest.get(
          `${pullRequest.repositoryId}:${pullRequest.number}`,
        ) ?? new Set<string>()),
      ].sort(),
    })),
    overlaps,
  };
}

