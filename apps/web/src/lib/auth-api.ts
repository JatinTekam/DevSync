const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export type AuthUser = {
  id: string;
  email: string;
};

type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
  };
};

export type RegisterInput = {
  email: string;
  password: string;
  organizationName: string;
};

type RegistrationResponse = {
  user: AuthUser;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  membership: {
    id: string;
    role: "OWNER" | "ADMIN" | "MEMBER";
  };
};

export type UserOrganization = {
  role: "OWNER" | "ADMIN" | "MEMBER";
  organization: {
    id: string;
    name: string;
    slug: string;
  };
};

export type Project = {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateProjectInput = {
  name: string;
  slug?: string;
  description?: string | null;
};

export type UpdateProjectInput = {
  name?: string
  slug?: string
  description?: string | null
}

export type OrganizationMember = {
  id: string
  role: "OWNER" | "ADMIN" | "MEMBER"
  createdAt: string
  user: {
    id: string
    email: string
  }
}

export type AvailableGitHubRepository = {
  id: string;
  fullName: string;
  htmlUrl: string;
  cloneUrl: string;
  isPrivate: boolean;
  defaultBranch: string | null;
};

export type ProjectRepository = {
  id: string;
  projectId: string;
  provider: "GITHUB" | "GITLAB";
  providerRepositoryId: string;
  name: string;
  remoteUrl: string;
  defaultBranch: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectActivity = {
  id: string;
  eventType: "push" | "pull_request";
  action: string | null;
  summary: string;
  actorLogin: string | null;
  htmlUrl: string | null;
  occurredAt: string | null;
  receivedAt: string;
  repository: {
    id: string;
    name: string;
  };
};

export type ProjectPullRequestOverlaps = {
  pullRequests: Array<{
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
    changedFileCount: number;
    overlappingFiles: string[];
  }>;
  overlaps: Array<{
    repositoryId: string;
    repositoryName: string;
    filePath: string;
    pullRequests: Array<{
      number: number;
      title: string;
      htmlUrl: string;
    }>;
  }>;
  lastSyncedAt: string | null;
};



export class AuthApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "AuthApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  if (!response.ok) {
    let body: ApiErrorBody = {};
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      // Use the fallback message if the response isn't JSON.
    }

    throw new AuthApiError(
      body.error?.code ?? "REQUEST_FAILED",
      body.error?.message ?? "The request could not be completed.",
    );
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function register(input: RegisterInput) {
  return request<RegistrationResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function login(input: { email: string; password: string }) {
  return request<{ user: AuthUser; accessToken: string }>(
    "/api/v1/auth/login",
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function refreshSession() {
  return request<{ user: AuthUser; accessToken: string }>(
    "/api/v1/auth/refresh",
    { method: "POST" },
  );
}

export function logout() {
  return request<void>("/api/v1/auth/logout", { method: "POST" });
}

export async function getOrganizations(accessToken: string) {
  const result = await request<{ organizations: UserOrganization[] }>(
    "/api/v1/organizations",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  return result.organizations;
}

export async function getOrganizationMembers(
  accessToken: string,
  organizationId: string,
) {
  const result = await request<{ members: OrganizationMember[] }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/members`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )

  return result.members
}

export async function addOrganizationMember(
  accessToken: string,
  organizationId: string,
  email: string,
) {
  const result = await request<{ member: OrganizationMember }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/members`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ email }),
    },
  )

  return result.member
}

export async function removeOrganizationMember(
  accessToken: string,
  organizationId: string,
  userId: string,
) {
  return request<void>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(userId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )
}


export async function getProjects(accessToken: string, organizationId: string) {
  const result = await request<{ projects: Project[] }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  return result.projects;
}

export async function createProject(
  accessToken: string,
  organizationId: string,
  input: CreateProjectInput,
) {
  const result = await request<{ project: Project }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    },
  );

  return result.project;
}

export async function getProject(
  accessToken: string,
  organizationId: string,
  projectId: string,
) {
  const result = await request<{ project: Project }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )

  return result.project
}

export async function updateProject(
  accessToken: string,
  organizationId: string,
  projectId: string,
  input: UpdateProjectInput,
) {
  const result = await request<{ project: Project }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    },
  )

  return result.project
}

export async function deleteProject(
  accessToken: string,
  organizationId: string,
  projectId: string,
) {
  return request<void>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )
}

export async function getAvailableGitHubRepositories(
  accessToken: string,
  organizationId: string,
) {
  const result = await request<{ repositories: AvailableGitHubRepository[] }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/github/repositories`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  return result.repositories;
}

export async function getProjectRepositories(
  accessToken: string,
  organizationId: string,
  projectId: string,
) {
  const result = await request<{ repositories: ProjectRepository[] }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}/repositories`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  return result.repositories;
}

export async function getProjectActivity(
  accessToken: string,
  organizationId: string,
  projectId: string,
) {
  const result = await request<{ activity: ProjectActivity[] }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}/activity?limit=50`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  return result.activity;
}

export async function linkGitHubRepository(
  accessToken: string,
  organizationId: string,
  projectId: string,
  providerRepositoryId: string,
) {
  const result = await request<{ repository: ProjectRepository }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}/repositories`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ providerRepositoryId }),
    },
  );

  return result.repository;
}


export async function getProjectPullRequestOverlaps(
  accessToken: string,
  organizationId: string,
  projectId: string,
) {
  return request<ProjectPullRequestOverlaps>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}/pull-request-overlaps`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
}

export async function syncProjectPullRequestSnapshots(
  accessToken: string,
  organizationId: string,
  projectId: string,
) {
  return request<{
    repositoriesSynced: number;
    pullRequestsSynced: number;
    syncedAt: string | null;
  }>(
    `/api/v1/organizations/${encodeURIComponent(organizationId)}/projects/${encodeURIComponent(projectId)}/pull-request-overlaps/sync`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
}