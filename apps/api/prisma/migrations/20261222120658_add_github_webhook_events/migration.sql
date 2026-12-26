-- CreateTable
CREATE TABLE "GitHubWebhookEvent" (
    "id" UUID NOT NULL,
    "deliveryId" VARCHAR(100) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "action" VARCHAR(100),
    "summary" VARCHAR(500) NOT NULL,
    "actorLogin" VARCHAR(255),
    "htmlUrl" VARCHAR(500),
    "occurredAt" TIMESTAMPTZ(6),
    "receivedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "repositoryId" UUID NOT NULL,

    CONSTRAINT "GitHubWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GitHubWebhookEvent_repositoryId_receivedAt_idx" ON "GitHubWebhookEvent"("repositoryId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "GitHubWebhookEvent_repositoryId_deliveryId_key" ON "GitHubWebhookEvent"("repositoryId", "deliveryId");

-- AddForeignKey
ALTER TABLE "GitHubWebhookEvent" ADD CONSTRAINT "GitHubWebhookEvent_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
