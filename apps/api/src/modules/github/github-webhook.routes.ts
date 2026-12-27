import { createHmac, timingSafeEqual } from "node:crypto";
import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { prisma } from "../../db/prisma.js";
import { AppError } from "../../shared/errors/app-error.js";
import { syncGitHubRepositoryPullRequestSnapshots } from "../projects/project.service.js";

type NormalizedEvent = {
  installationId: bigint;
  providerRepositoryId: string;
  eventType: "push" | "pull_request";
  action: string | null;
  summary: string;
  actorLogin: string | null;
  htmlUrl: string | null;
  occurredAt: Date | null;
  pullRequestAction: string | null;
};

const pushPayloadSchema = z.object({
  repository: z.object({
    id: z.number().int().positive(),
  }),
  installation: z.object({
    id: z.number().int().positive(),
  }),
  sender: z
    .object({
      login: z.string().min(1).max(255),
    })
    .nullable()
    .optional(),
  ref: z.string().min(1).max(255),
  commits: z.array(z.object({ id: z.string() })).optional(),
  created: z.boolean().optional(),
  deleted: z.boolean().optional(),
  compare: z.string().url().max(500).nullable().optional(),
  head_commit: z
    .object({
      timestamp: z.string().datetime({ offset: true }).nullable().optional(),
    })
    .nullable()
    .optional(),
});

const pullRequestPayloadSchema = z.object({
  repository: z.object({
    id: z.number().int().positive(),
  }),
  installation: z.object({
    id: z.number().int().positive(),
  }),
  sender: z
    .object({
      login: z.string().min(1).max(255),
    })
    .nullable()
    .optional(),
  action: z.string().min(1).max(100),
  pull_request: z.object({
    number: z.number().int().positive(),
    title: z.string().max(500),
    html_url: z.string().url().max(500),
    updated_at: z.string().datetime({ offset: true }).optional(),
  }),
});

function normalizeEvent(event: string, payload: unknown): NormalizedEvent {
  if (event === "push") {
    const parsed = pushPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      throw new AppError(
        400,
        "GITHUB_WEBHOOK_PAYLOAD_INVALID",
        "Invalid push webhook payload",
      );
    }

    const data = parsed.data;
    const branch = data.ref.replace(/^refs\/heads\//, "");
    const commitCount = data.commits?.length ?? 0;

    let summary: string;
    if (data.deleted) {
      summary = `Deleted branch ${branch}`;
    } else if (data.created) {
      summary = `Created branch ${branch}`;
    } else {
      const noun = commitCount === 1 ? "commit" : "commits";
      summary = `Pushed ${commitCount} ${noun} to ${branch}`;
    }

    return {
      installationId: BigInt(data.installation.id),
      providerRepositoryId: String(data.repository.id),
      eventType: "push",
      action: null,
      summary,
      actorLogin: data.sender?.login ?? null,
      htmlUrl: data.compare ?? null,
      occurredAt: data.head_commit?.timestamp
        ? new Date(data.head_commit.timestamp)
        : null,
      pullRequestAction: null,
    };
  }

  if (event === "pull_request") {
    const parsed = pullRequestPayloadSchema.safeParse(payload);

    if (!parsed.success) {
      throw new AppError(
        400,
        "GITHUB_WEBHOOK_PAYLOAD_INVALID",
        "Invalid pull request webhook payload",
      );
    }

    const data = parsed.data;

    return {
      installationId: BigInt(data.installation.id),
      providerRepositoryId: String(data.repository.id),
      eventType: "pull_request",
      action: data.action,
      summary:
        `Pull request #${data.pull_request.number}: ${data.pull_request.title}`.slice(
          0,
          500,
        ),
      actorLogin: data.sender?.login ?? null,
      htmlUrl: data.pull_request.html_url,
      occurredAt: data.pull_request.updated_at
        ? new Date(data.pull_request.updated_at)
        : null,
      pullRequestAction: data.action,
    };
  }

  throw new AppError(
    501,
    "GITHUB_WEBHOOK_EVENT_NOT_IMPLEMENTED",
    "This GitHub webhook event is not implemented yet",
  );
}

const webhookController: RequestHandler = async (req, res) => {
  const secret = env.GITHUB_WEBHOOK_SECRET;

  if (!secret) {
    throw new AppError(
      500,
      "GITHUB_WEBHOOK_NOT_CONFIGURED",
      "GitHub webhook is not configured",
    );
  }

  if (!Buffer.isBuffer(req.body)) {
    throw new AppError(
      400,
      "GITHUB_WEBHOOK_BODY_INVALID",
      "Expected a raw JSON request body",
    );
  }

  const signature = req.get("x-hub-signature-256");

  if (!signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
    throw new AppError(
      401,
      "GITHUB_WEBHOOK_SIGNATURE_INVALID",
      "Invalid GitHub webhook signature",
    );
  }

  const expectedSignature = createHmac("sha256", secret)
    .update(req.body)
    .digest();
  const receivedSignature = Buffer.from(signature.slice(7), "hex");

  if (
    expectedSignature.length !== receivedSignature.length ||
    !timingSafeEqual(expectedSignature, receivedSignature)
  ) {
    throw new AppError(
      401,
      "GITHUB_WEBHOOK_SIGNATURE_INVALID",
      "Invalid GitHub webhook signature",
    );
  }

  const event = req.get("x-github-event");
  const deliveryId = req.get("x-github-delivery");

  if (!event || !deliveryId) {
    throw new AppError(
      400,
      "GITHUB_WEBHOOK_HEADERS_INVALID",
      "Required GitHub webhook headers are missing",
    );
  }

  let payload: unknown;

  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    throw new AppError(
      400,
      "GITHUB_WEBHOOK_PAYLOAD_INVALID",
      "Webhook body is not valid JSON",
    );
  }

  if (
    payload === null ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    throw new AppError(
      400,
      "GITHUB_WEBHOOK_PAYLOAD_INVALID",
      "Webhook payload must be a JSON object",
    );
  }

  if (event === "ping") {
    res.status(200).json({ received: true });
    return;
  }

  const normalized = normalizeEvent(event, payload);

  const installation = await prisma.gitHubInstallation.findUnique({
    where: { installationId: normalized.installationId },
    select: { organizationId: true },
  });

  if (!installation) {
    res.status(200).json({
      received: true,
      ignored: "installation_not_connected",
    });
    return;
  }

  const repositories = await prisma.repository.findMany({
    where: {
      provider: "GITHUB",
      providerRepositoryId: normalized.providerRepositoryId,
      project: {
        is: { organizationId: installation.organizationId },
      },
    },
    select: { id: true },
  });

  if (repositories.length === 0) {
    res.status(200).json({
      received: true,
      ignored: "repository_not_linked",
    });
    return;
  }

  const result = await prisma.gitHubWebhookEvent.createMany({
    data: repositories.map((repository) => ({
      repositoryId: repository.id,
      deliveryId,
      eventType: normalized.eventType,
      action: normalized.action,
      summary: normalized.summary,
      actorLogin: normalized.actorLogin,
      htmlUrl: normalized.htmlUrl,
      occurredAt: normalized.occurredAt,
    })),
    skipDuplicates: true,
  });

  const snapshotSyncActions = new Set([
    "opened",
    "reopened",
    "synchronize",
    "edited",
    "ready_for_review",
    "converted_to_draft",
    "closed",
  ]);

  if (
    normalized.eventType === "pull_request" &&
    normalized.pullRequestAction &&
    snapshotSyncActions.has(normalized.pullRequestAction)
  ) {
    await syncGitHubRepositoryPullRequestSnapshots(
      installation.organizationId,
      normalized.providerRepositoryId,
      normalized.installationId,
    );
  }

  res.status(200).json({ received: true, stored: result.count });
};

export const githubWebhookRouter = Router();

githubWebhookRouter.post("/", webhookController);
