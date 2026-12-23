import {
  createHash,
  createPrivateKey,
  randomBytes,
} from "node:crypto";
import { SignJWT } from "jose";
import { z } from "zod";
import { env } from "../../config/env.js";
import { prisma } from "../../db/prisma.js";
import { AppError } from "../../shared/errors/app-error.js";

const githubApiVersion = "2022-11-28";

function requireGitHubConfig() {
  const {
    GITHUB_APP_ID: appId,
    GITHUB_APP_PRIVATE_KEY: privateKeyText,
    GITHUB_CLIENT_ID: clientId,
    GITHUB_CLIENT_SECRET: clientSecret,
    GITHUB_CALLBACK_URL: callbackUrl,
  } = env;

  if (!appId || !privateKeyText || !clientId || !clientSecret || !callbackUrl) {
    throw new AppError(
      500,
      "GITHUB_NOT_CONFIGURED",
      "GitHub App configuration is incomplete",
    );
  }

  return {
    appId,
    clientId,
    clientSecret,
    callbackUrl,
    privateKey: createPrivateKey(privateKeyText.replace(/\\n/g, "\n")),
  };
}

export async function beginGitHubConnection(
  organizationId: string,
  userId: string,
) {
  const { clientId, callbackUrl } = requireGitHubConfig();
  const rawState = randomBytes(32).toString("base64url");
  const stateHash = createHash("sha256").update(rawState).digest("hex");
  const now = new Date();

  await prisma.gitHubConnectState.deleteMany({
    where: { expiresAt: { lte: now } },
  });

  await prisma.gitHubConnectState.create({
    data: {
      stateHash,
      userId,
      organizationId,
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
    },
  });

  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("redirect_uri", callbackUrl);
  authorizeUrl.searchParams.set("state", rawState);
  authorizeUrl.searchParams.set("allow_signup", "false");

  return authorizeUrl.toString();
}

const oauthResponseSchema = z.object({
  access_token: z.string().optional(),
  error: z.string().optional(),
});

const installationsResponseSchema = z.object({
  installations: z.array(
    z.object({
      id: z.number().int().positive(),
      account: z.object({
        login: z.string(),
        type: z.string(),
      }),
    }),
  ),
});

async function exchangeCodeForUserToken(code: string): Promise<string> {
  const { clientId, clientSecret, callbackUrl } = requireGitHubConfig();

  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: callbackUrl,
    }),
  });

  if (!response.ok) {
    throw new AppError(
      502,
      "GITHUB_TOKEN_EXCHANGE_FAILED",
      "GitHub authorization could not be completed",
    );
  }

  const result = oauthResponseSchema.parse(await response.json());

  if (!result.access_token) {
    throw new AppError(
      401,
      "GITHUB_AUTHORIZATION_FAILED",
      "GitHub authorization was denied or expired",
    );
  }

  return result.access_token;
}

async function listInstallationsForUser(userToken: string) {
  const installations: z.infer<
    typeof installationsResponseSchema
  >["installations"] = [];

  for (let page = 1; page <= 50; page += 1) {
    const response = await fetch(
      `https://api.github.com/user/installations?per_page=100&page=${page}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${userToken}`,
          "X-GitHub-Api-Version": githubApiVersion,
        },
      },
    );

    if (!response.ok) {
      throw new AppError(
        502,
        "GITHUB_INSTALLATIONS_UNAVAILABLE",
        "GitHub installations could not be verified",
      );
    }

    const result = installationsResponseSchema.parse(await response.json());
    installations.push(...result.installations);

    if (result.installations.length < 100) {
      return installations;
    }
  }

  throw new AppError(
    502,
    "GITHUB_TOO_MANY_INSTALLATIONS",
    "Too many GitHub installations to verify",
  );
}

async function createAppJwt(): Promise<string> {
  const { appId, privateKey } = requireGitHubConfig();
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({})
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(appId)
    .setIssuedAt(now - 60)
    .setExpirationTime(now + 9 * 60)
    .sign(privateKey);
}

async function createInstallationToken(installationId: bigint) {
  const jwt = await createAppJwt();

  const response = await fetch(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${jwt}`,
        "X-GitHub-Api-Version": githubApiVersion,
      },
    },
  );

  if (!response.ok) {
    throw new AppError(
      502,
      "GITHUB_INSTALLATION_TOKEN_FAILED",
      "A GitHub installation token could not be created",
    );
  }

  const result = z
    .object({ token: z.string() })
    .parse(await response.json());

  return result.token;
}

export async function listOpenGitHubPullRequestsWithFiles(
  installationId: bigint,
  owner: string,
  repositoryName: string,
): Promise<GitHubPullRequestWithFiles[] | null> {
  const token = await createInstallationToken(installationId);
  const repositoryPath = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repositoryName)}`;

  const pullRequests: z.infer<typeof openPullRequestSchema>[] = [];

  for (let page = 1; page <= 50; page += 1) {
    const response = await fetch(
      `${repositoryPath}/pulls?state=open&per_page=100&page=${page}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": githubApiVersion,
        },
      },
    );

    // A GitHub App installation without access to this repository gets a 404.
    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new AppError(
        502,
        "GITHUB_PULL_REQUESTS_UNAVAILABLE",
        "Open pull requests could not be loaded from GitHub",
      );
    }

    const pagePullRequests = z
      .array(openPullRequestSchema)
      .parse(await response.json());

    pullRequests.push(...pagePullRequests);

    if (pagePullRequests.length < 100) {
      break;
    }

    if (page === 50) {
      throw new AppError(
        502,
        "GITHUB_TOO_MANY_PULL_REQUESTS",
        "Too many open pull requests to load",
      );
    }
  }

  const result: GitHubPullRequestWithFiles[] = [];

  for (const pullRequest of pullRequests) {
    const files: string[] = [];

    for (let page = 1; page <= 30; page += 1) {
      const response = await fetch(
        `${repositoryPath}/pulls/${pullRequest.number}/files?per_page=100&page=${page}`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "X-GitHub-Api-Version": githubApiVersion,
          },
        },
      );

      if (!response.ok) {
        throw new AppError(
          502,
          "GITHUB_PULL_REQUEST_FILES_UNAVAILABLE",
          "Changed files for an open pull request could not be loaded",
        );
      }

      const pageFiles = pullRequestFilesSchema.parse(await response.json());
      files.push(...pageFiles.map((file) => file.filename));

      if (pageFiles.length < 100) {
        break;
      }
    }

    result.push({
      number: pullRequest.number,
      title: pullRequest.title,
      htmlUrl: pullRequest.html_url,
      author: pullRequest.user?.login ?? null,
      baseBranch: pullRequest.base.ref,
      headBranch: pullRequest.head.ref,
      draft: pullRequest.draft,
      updatedAt: pullRequest.updated_at,
      files: [...new Set(files)],
    });
  }

  return result;
}

export async function completeGitHubConnection(
  rawState: string,
  code: string,
) {
  const stateHash = createHash("sha256").update(rawState).digest("hex");
  const connectState = await prisma.gitHubConnectState.findUnique({
    where: { stateHash },
  });

  if (!connectState || connectState.expiresAt <= new Date()) {
    throw new AppError(
      400,
      "GITHUB_STATE_INVALID",
      "GitHub connection request expired; start again",
    );
  }

  const userToken = await exchangeCodeForUserToken(code);
  const installations = await listInstallationsForUser(userToken);

  if (installations.length !== 1) {
    throw new AppError(
      409,
      "GITHUB_INSTALLATION_SELECTION_REQUIRED",
      "This first version requires exactly one accessible GitHub App installation",
    );
  }

  const installation = installations[0];

  if (!installation) {
  throw new AppError(
    409,
    "GITHUB_INSTALLATION_SELECTION_REQUIRED",
    "No accessible GitHub App installation was found",
  );
}

  const installationId = BigInt(installation.id);

  await prisma.$transaction(async (tx) => {
    const membership = await tx.membership.findUnique({
      where: {
        organizationId_userId: {
          organizationId: connectState.organizationId,
          userId: connectState.userId,
        },
      },
      select: { role: true },
    });

    if (!membership || !["OWNER", "ADMIN"].includes(membership.role)) {
      throw new AppError(
        403,
        "ORGANIZATION_PERMISSION_REQUIRED",
        "You no longer have permission to connect GitHub",
      );
    }

    const existing = await tx.gitHubInstallation.findUnique({
      where: { installationId },
    });

    if (existing && existing.organizationId !== connectState.organizationId) {
      throw new AppError(
        409,
        "GITHUB_INSTALLATION_ALREADY_LINKED",
        "This GitHub installation is already linked to another organization",
      );
    }

    await tx.gitHubInstallation.upsert({
      where: { installationId },
      create: {
        installationId,
        organizationId: connectState.organizationId,
        accountLogin: installation.account.login,
        accountType: installation.account.type,
      },
      update: {
        accountLogin: installation.account.login,
        accountType: installation.account.type,
      },
    });

    await tx.gitHubConnectState.delete({
      where: { id: connectState.id },
    });
  });
}

const repositoriesResponseSchema = z.object({
  repositories: z.array(
    z.object({
      id: z.number().int().positive(),
      full_name: z.string(),
      html_url: z.string().url(),
      clone_url: z.string().url(),
      private: z.boolean(),
      default_branch: z.string().nullable(),
    }),
  ),
});

const openPullRequestSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  html_url: z.string().url(),
  user: z.object({ login: z.string() }).nullish(),
  base: z.object({ ref: z.string() }),
  head: z.object({ ref: z.string() }),
  draft: z.boolean(),
  updated_at: z.string().datetime({ offset: true }),
});

const pullRequestFilesSchema = z.array(
  z.object({
    filename: z.string().min(1),
  }),
);

export type GitHubPullRequestWithFiles = {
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

export async function listOrganizationGitHubRepositories(
  organizationId: string,
) {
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

  const repositories = new Map<
    string,
    {
      id: string;
      fullName: string;
      htmlUrl: string;
      cloneUrl: string;
      isPrivate: boolean;
      defaultBranch: string | null;
    }
  >();

  for (const installation of installations) {
    const token = await createInstallationToken(installation.installationId);

    for (let page = 1; page <= 50; page += 1) {
      const response = await fetch(
        `https://api.github.com/installation/repositories?per_page=100&page=${page}`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "X-GitHub-Api-Version": githubApiVersion,
          },
        },
      );

      if (!response.ok) {
        throw new AppError(
          502,
          "GITHUB_REPOSITORIES_UNAVAILABLE",
          "GitHub repositories could not be loaded",
        );
      }

      const result = repositoriesResponseSchema.parse(await response.json());

      for (const repo of result.repositories) {
        repositories.set(String(repo.id), {
          id: String(repo.id),
          fullName: repo.full_name,
          htmlUrl: repo.html_url,
          cloneUrl: repo.clone_url,
          isPrivate: repo.private,
          defaultBranch: repo.default_branch,
        });
      }

      if (result.repositories.length < 100) {
        break;
      }

      if (page === 50) {
        throw new AppError(
          502,
          "GITHUB_TOO_MANY_REPOSITORIES",
          "Too many GitHub repositories to load",
        );
      }
    }
  }

  return [...repositories.values()];
}