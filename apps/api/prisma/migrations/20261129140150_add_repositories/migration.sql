-- CreateEnum
CREATE TYPE "GitProvider" AS ENUM ('GITLAB', 'GITHUB');

-- CreateTable
CREATE TABLE "Repository" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "provider" "GitProvider" NOT NULL,
    "providerRepositoryId" VARCHAR(255) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "remoteUrl" VARCHAR(500) NOT NULL,
    "defaultBranch" VARCHAR(255),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Repository_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Repository_projectId_createdAt_idx" ON "Repository"("projectId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Repository_projectId_provider_providerRepositoryId_key" ON "Repository"("projectId", "provider", "providerRepositoryId");

-- AddForeignKey
ALTER TABLE "Repository" ADD CONSTRAINT "Repository_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
