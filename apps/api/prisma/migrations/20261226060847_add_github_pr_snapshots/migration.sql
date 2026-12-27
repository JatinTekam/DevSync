-- AlterTable
ALTER TABLE "Repository" ADD COLUMN     "lastPullRequestSyncedAt" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "GitHubPullRequestSnapshot" (
    "id" UUID NOT NULL,
    "repositoryId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "htmlUrl" VARCHAR(500) NOT NULL,
    "author" VARCHAR(255),
    "baseBranch" VARCHAR(255) NOT NULL,
    "headBranch" VARCHAR(255) NOT NULL,
    "draft" BOOLEAN NOT NULL,
    "providerUpdatedAt" TIMESTAMPTZ(6) NOT NULL,
    "files" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "syncedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "GitHubPullRequestSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GitHubPullRequestSnapshot_repositoryId_syncedAt_idx" ON "GitHubPullRequestSnapshot"("repositoryId", "syncedAt");

-- CreateIndex
CREATE UNIQUE INDEX "GitHubPullRequestSnapshot_repositoryId_number_key" ON "GitHubPullRequestSnapshot"("repositoryId", "number");

-- AddForeignKey
ALTER TABLE "GitHubPullRequestSnapshot" ADD CONSTRAINT "GitHubPullRequestSnapshot_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
