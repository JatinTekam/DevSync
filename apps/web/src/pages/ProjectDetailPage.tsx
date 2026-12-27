import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FolderGit2, Pencil, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  deleteProject,
  getOrganizations,
  getProject,
  getProjectPullRequestOverlaps,
  updateProject,
} from "../lib/auth-api";
import { useAuthStore } from "../stores/auth-store";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import {
  getAvailableGitHubRepositories,
  getProjectRepositories,
  linkGitHubRepository,
  getProjectActivity,
  syncProjectPullRequestSnapshots,
} from "../lib/auth-api";

export function ProjectDetailPage() {
  const { organizationId, projectId } = useParams();
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [selectedRepositoryId, setSelectedRepositoryId] = useState("");

  const projectQuery = useQuery({
    queryKey: ["project", organizationId, projectId],
    enabled: Boolean(accessToken && organizationId && projectId),
    queryFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.");
      }

      return getProject(accessToken, organizationId, projectId);
    },
  });

  const organizationsQuery = useQuery({
    queryKey: ["organizations"],
    enabled: Boolean(accessToken),
    queryFn: () => {
      if (!accessToken) {
        throw new Error("Your session is unavailable.");
      }

      return getOrganizations(accessToken);
    },
  });

  const role = organizationsQuery.data?.find(
    (item) => item.organization.id === organizationId,
  )?.role;
  const canManage = role === "OWNER" || role === "ADMIN";

  const linkedRepositoriesQuery = useQuery({
    queryKey: ["project-repositories", organizationId, projectId],
    enabled: Boolean(accessToken && organizationId && projectId),
    queryFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project repositories are unavailable.");
      }

      return getProjectRepositories(accessToken, organizationId, projectId);
    },
  });

  const activityQuery = useQuery({
    queryKey: ["project-activity", organizationId, projectId],
    enabled: Boolean(accessToken && organizationId && projectId),
    refetchInterval: 30_000,
    queryFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project activity is unavailable.");
      }

      return getProjectActivity(accessToken, organizationId, projectId);
    },
  });

  const pullRequestOverlapsQuery = useQuery({
    queryKey: ["project-pull-request-overlaps", organizationId, projectId],
    enabled: Boolean(accessToken && organizationId && projectId),
    queryFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Pull request overlap data is unavailable.");
      }

      return getProjectPullRequestOverlaps(
        accessToken,
        organizationId,
        projectId,
      );
    },
  });

  const syncPullRequestsMutation = useMutation({
    mutationFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.");
      }

      return syncProjectPullRequestSnapshots(
        accessToken,
        organizationId,
        projectId,
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["project-pull-request-overlaps", organizationId, projectId],
      });
    },
  });

  const availableRepositoriesQuery = useQuery({
    queryKey: ["github-repositories", organizationId],
    enabled: Boolean(accessToken && organizationId && canManage),
    queryFn: () => {
      if (!accessToken || !organizationId) {
        throw new Error("GitHub repositories are unavailable.");
      }

      return getAvailableGitHubRepositories(accessToken, organizationId);
    },
  });

  const linkRepositoryMutation = useMutation({
    mutationFn: (repositoryId: string) => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.");
      }

      return linkGitHubRepository(
        accessToken,
        organizationId,
        projectId,
        repositoryId,
      );
    },
    onSuccess: async () => {
      setSelectedRepositoryId("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["project-repositories", organizationId, projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["project-activity", organizationId, projectId],
        }),
      ]);
    },
  });

  const linkedRepositoryIds = new Set(
    linkedRepositoriesQuery.data?.map(
      (repository) => repository.providerRepositoryId,
    ) ?? [],
  );

  const repositoriesToAdd =
    availableRepositoriesQuery.data?.filter(
      (repository) => !linkedRepositoryIds.has(repository.id),
    ) ?? [];

  function handleLinkRepository(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (selectedRepositoryId) {
      linkRepositoryMutation.mutate(selectedRepositoryId);
    }
  }

  const updateMutation = useMutation({
    mutationFn: (input: { name: string; description: string | null }) => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.");
      }

      return updateProject(accessToken, organizationId, projectId, input);
    },
    onSuccess: async () => {
      setIsEditing(false);
      setFormError("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["project", organizationId, projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["projects", organizationId],
        }),
      ]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.");
      }

      return deleteProject(accessToken, organizationId, projectId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["projects", organizationId],
      });
      navigate("/workspace");
    },
  });

  function startEditing() {
    if (!projectQuery.data) return;

    setName(projectQuery.data.name);
    setDescription(projectQuery.data.description ?? "");
    setFormError("");
    setIsEditing(true);
  }

  function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormError("Project name must be at least 2 characters.");
      return;
    }

    updateMutation.mutate({
      name: trimmedName,
      description: description.trim() || null,
    });
  }

  return (
    <main className="min-h-screen bg-muted/30">
      <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <Button variant="ghost" render={<Link to="/workspace" />}>
          <ArrowLeft />
          Workspace
        </Button>

        {projectQuery.isPending && (
          <p className="mt-8 text-muted-foreground">Loading project...</p>
        )}

        {projectQuery.isError && (
          <p className="mt-8 text-sm text-destructive" role="alert">
            Could not load this project. Check your access and try again.
          </p>
        )}

        {projectQuery.isSuccess && (
          <>
            <header className="mt-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {projectQuery.data.slug}
                  </p>
                  <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                    {projectQuery.data.name}
                  </h1>
                  {projectQuery.data.description && (
                    <p className="mt-2 text-muted-foreground">
                      {projectQuery.data.description}
                    </p>
                  )}
                </div>

                {canManage && !isEditing && (
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={startEditing}>
                      <Pencil />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => setIsDeleteDialogOpen(true)}
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 />
                      {deleteMutation.isPending ? "Deleting..." : "Delete"}
                    </Button>
                  </div>
                )}
              </div>

              {organizationsQuery.isError && (
                <p className="mt-4 text-sm text-muted-foreground" role="status">
                  Could not verify your organization role, so project management
                  controls are unavailable.
                </p>
              )}
            </header>

            <Dialog
              open={isDeleteDialogOpen}
              onOpenChange={(open) => {
                if (!deleteMutation.isPending || open) {
                  setIsDeleteDialogOpen(open);
                }
              }}
            >
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete project?</DialogTitle>
                  <DialogDescription>
                    Delete “{projectQuery.data.name}”? This action cannot be
                    undone.
                  </DialogDescription>
                </DialogHeader>

                {deleteMutation.isError && (
                  <p className="text-sm text-destructive" role="alert">
                    {deleteMutation.error.message ||
                      "Could not delete this project."}
                  </p>
                )}

                <DialogFooter>
                  <DialogClose
                    render={
                      <Button
                        variant="outline"
                        disabled={deleteMutation.isPending}
                      />
                    }
                  >
                    Cancel
                  </DialogClose>

                  <Button
                    variant="destructive"
                    onClick={() => deleteMutation.mutate()}
                    disabled={deleteMutation.isPending}
                  >
                    {deleteMutation.isPending
                      ? "Deleting..."
                      : "Delete project"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {isEditing && (
              <Card className="mt-8">
                <CardHeader>
                  <CardTitle>Edit project</CardTitle>
                  <CardDescription>
                    Update the project name or description.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleUpdate} className="space-y-4">
                    <div className="space-y-2">
                      <label
                        htmlFor="project-name"
                        className="text-sm font-medium"
                      >
                        Project name
                      </label>
                      <Input
                        id="project-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        minLength={2}
                        maxLength={120}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor="project-description"
                        className="text-sm font-medium"
                      >
                        Description
                      </label>
                      <textarea
                        id="project-description"
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        maxLength={500}
                        rows={3}
                        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      />
                    </div>

                    {(formError || updateMutation.isError) && (
                      <p className="text-sm text-destructive" role="alert">
                        {formError ||
                          "Could not update this project. Please try again."}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <Button type="submit" disabled={updateMutation.isPending}>
                        {updateMutation.isPending
                          ? "Saving..."
                          : "Save changes"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsEditing(false)}
                        disabled={updateMutation.isPending}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            <Card className="mt-8">
              <CardHeader>
                <CardTitle>Recent activity</CardTitle>
                <CardDescription>
                  GitHub pushes and pull requests for linked repositories.
                </CardDescription>
              </CardHeader>

              <CardContent>
                {activityQuery.isPending && (
                  <p className="text-sm text-muted-foreground">
                    Loading activity...
                  </p>
                )}

                {activityQuery.isError && (
                  <p className="text-sm text-destructive" role="alert">
                    Could not load project activity.
                  </p>
                )}

                {activityQuery.isSuccess && activityQuery.data.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No repository activity has been received yet.
                  </p>
                )}

                {activityQuery.isSuccess && activityQuery.data.length > 0 && (
                  <ul className="max-h-96 space-y-3 overflow-y-auto pr-2">
                    {activityQuery.data.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium">{item.summary}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.repository.name}
                              {item.actorLogin ? ` · ${item.actorLogin}` : ""}
                              {item.action ? ` · ${item.action}` : ""}
                            </p>
                          </div>

                          {item.htmlUrl && (
                            <a
                              href={item.htmlUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-primary underline"
                            >
                              View
                            </a>
                          )}
                        </div>

                        <time
                          dateTime={item.occurredAt ?? item.receivedAt}
                          className="mt-2 block text-xs text-muted-foreground"
                        >
                          {new Date(
                            item.occurredAt ?? item.receivedAt,
                          ).toLocaleString()}
                        </time>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="mt-8">
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>Pull request overlaps</CardTitle>
                    <CardDescription className="mt-1">
                      Files changed by multiple open pull requests in the same
                      repository.
                    </CardDescription>
                    {pullRequestOverlapsQuery.isSuccess && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {pullRequestOverlapsQuery.data.lastSyncedAt
                          ? `Last synced ${new Date(
                              pullRequestOverlapsQuery.data.lastSyncedAt,
                            ).toLocaleString()}`
                          : "Pull-request data has not synced yet."}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void pullRequestOverlapsQuery.refetch()}
                      disabled={pullRequestOverlapsQuery.isFetching}
                    >
                      {pullRequestOverlapsQuery.isFetching
                        ? "Loading..."
                        : "Reload"}
                    </Button>

                    {canManage && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => syncPullRequestsMutation.mutate()}
                        disabled={
                          syncPullRequestsMutation.isPending ||
                          pullRequestOverlapsQuery.isFetching
                        }
                      >
                        {syncPullRequestsMutation.isPending
                          ? "Syncing..."
                          : "Sync now"}
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                {pullRequestOverlapsQuery.isPending && (
                  <p className="text-sm text-muted-foreground">
                    Checking open pull requests...
                  </p>
                )}

                {pullRequestOverlapsQuery.isError && (
                  <p className="text-sm text-destructive" role="alert">
                    {pullRequestOverlapsQuery.error.message ||
                      "Could not load pull request overlaps."}
                  </p>
                )}

                {syncPullRequestsMutation.isError && (
                  <p className="mb-4 text-sm text-destructive" role="alert">
                    {syncPullRequestsMutation.error.message ||
                      "Could not sync pull requests from GitHub."}
                  </p>
                )}

                {syncPullRequestsMutation.isSuccess && (
                  <p
                    className="mb-4 text-sm text-muted-foreground"
                    role="status"
                  >
                    Synced {syncPullRequestsMutation.data.pullRequestsSynced}{" "}
                    open pull request(s) across{" "}
                    {syncPullRequestsMutation.data.repositoriesSynced}{" "}
                    repository/repositories.
                  </p>
                )}

                {pullRequestOverlapsQuery.isSuccess &&
                  pullRequestOverlapsQuery.data.pullRequests.length === 0 &&
                  pullRequestOverlapsQuery.data.lastSyncedAt === null && (
                    <p className="text-sm text-muted-foreground">
                      Pull-request data has not synced yet. Open or update a
                      pull request to trigger the first sync.
                    </p>
                  )}

                {pullRequestOverlapsQuery.isSuccess &&
                  pullRequestOverlapsQuery.data.pullRequests.length === 0 &&
                  pullRequestOverlapsQuery.data.lastSyncedAt !== null && (
                    <p className="text-sm text-muted-foreground">
                      No open pull requests found in this project’s linked
                      GitHub repositories.
                    </p>
                  )}

                {pullRequestOverlapsQuery.isSuccess &&
                  pullRequestOverlapsQuery.data.pullRequests.length > 0 &&
                  pullRequestOverlapsQuery.data.overlaps.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No shared files found across{" "}
                      {pullRequestOverlapsQuery.data.pullRequests.length} open
                      pull request(s).
                    </p>
                  )}

                {pullRequestOverlapsQuery.isSuccess &&
                  pullRequestOverlapsQuery.data.overlaps.length > 0 && (
                    <ul className="max-h-96 space-y-3 overflow-y-auto pr-2">
                      {pullRequestOverlapsQuery.data.overlaps.map((overlap) => (
                        <li
                          key={`${overlap.repositoryId}:${overlap.filePath}`}
                          className="rounded-lg border border-border p-3"
                        >
                          <p className="font-medium">{overlap.filePath}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {overlap.repositoryName}
                          </p>

                          <ul className="mt-3 space-y-1">
                            {overlap.pullRequests.map((pullRequest) => (
                              <li key={pullRequest.number}>
                                <a
                                  href={pullRequest.htmlUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-sm text-primary underline"
                                >
                                  PR #{pullRequest.number}: {pullRequest.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  )}
                {pullRequestOverlapsQuery.isSuccess &&
                  pullRequestOverlapsQuery.data.pullRequests.length > 0 && (
                    <section className="mt-6 border-t pt-5">
                      <h3 className="mb-3 font-medium">
                        Open pull requests (
                        {pullRequestOverlapsQuery.data.pullRequests.length})
                      </h3>

                      <ul className="max-h-96 space-y-3 overflow-y-auto pr-2">
                        {pullRequestOverlapsQuery.data.pullRequests.map(
                          (pullRequest) => (
                            <li
                              key={`${pullRequest.repositoryId}:${pullRequest.number}`}
                              className="rounded-lg border border-border p-3"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <a
                                    href={pullRequest.htmlUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-medium text-primary underline"
                                  >
                                    PR #{pullRequest.number}:{" "}
                                    {pullRequest.title}
                                  </a>

                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {pullRequest.repositoryName}
                                    {pullRequest.author
                                      ? ` · ${pullRequest.author}`
                                      : ""}
                                  </p>

                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {pullRequest.headBranch} →{" "}
                                    {pullRequest.baseBranch}
                                    {" · "}
                                    {pullRequest.changedFileCount} changed{" "}
                                    {pullRequest.changedFileCount === 1
                                      ? "file"
                                      : "files"}
                                  </p>
                                </div>

                                <div className="flex shrink-0 gap-2">
                                  <Badge
                                    variant={
                                      pullRequest.draft
                                        ? "secondary"
                                        : "outline"
                                    }
                                  >
                                    {pullRequest.draft ? "Draft" : "Open"}
                                  </Badge>

                                  {pullRequest.overlappingFiles.length > 0 && (
                                    <Badge variant="destructive">
                                      {pullRequest.overlappingFiles.length}{" "}
                                      overlap
                                      {pullRequest.overlappingFiles.length === 1
                                        ? ""
                                        : "s"}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </li>
                          ),
                        )}
                      </ul>
                    </section>
                  )}
              </CardContent>
            </Card>

            <Card className="mt-8">
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <FolderGit2 className="size-5 text-muted-foreground" />
                    <CardTitle>Repositories</CardTitle>
                  </div>
                  <Badge variant="outline">
                    {linkedRepositoriesQuery.isPending
                      ? "Loading"
                      : linkedRepositoriesQuery.data?.length
                        ? `${linkedRepositoriesQuery.data.length} connected`
                        : "None connected"}
                  </Badge>
                </div>
                <CardDescription>
                  GitHub repositories linked to this project.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {linkedRepositoriesQuery.isError && (
                  <p className="text-sm text-destructive" role="alert">
                    Could not load project repositories.
                  </p>
                )}

                {linkedRepositoriesQuery.isSuccess &&
                  linkedRepositoriesQuery.data.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No repositories are linked to this project yet.
                    </p>
                  )}

                {linkedRepositoriesQuery.isSuccess &&
                  linkedRepositoriesQuery.data.length > 0 && (
                    <ul className="space-y-2">
                      {linkedRepositoriesQuery.data.map((repository) => (
                        <li
                          key={repository.id}
                          className="rounded-lg bg-muted/50 p-3"
                        >
                          <p className="font-medium">{repository.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {repository.provider}
                            {repository.defaultBranch
                              ? ` · default branch: ${repository.defaultBranch}`
                              : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}

                {canManage && (
                  <>
                    {availableRepositoriesQuery.isError && (
                      <p className="text-sm text-destructive" role="alert">
                        {availableRepositoriesQuery.error.message ||
                          "Could not load available GitHub repositories."}
                      </p>
                    )}

                    {availableRepositoriesQuery.isSuccess &&
                      (repositoriesToAdd.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          No additional GitHub repositories are available to
                          add.
                        </p>
                      ) : (
                        <form
                          onSubmit={handleLinkRepository}
                          className="flex flex-col gap-3 sm:flex-row"
                        >
                          <label
                            htmlFor="github-repository"
                            className="sr-only"
                          >
                            Select a GitHub repository
                          </label>
                          <select
                            id="github-repository"
                            value={selectedRepositoryId}
                            onChange={(event) =>
                              setSelectedRepositoryId(event.target.value)
                            }
                            required
                            className="min-h-9 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
                          >
                            <option value="">Select a repository</option>
                            {repositoriesToAdd.map((repository) => (
                              <option key={repository.id} value={repository.id}>
                                {repository.fullName}
                                {repository.isPrivate ? " (private)" : ""}
                              </option>
                            ))}
                          </select>

                          <Button
                            type="submit"
                            disabled={
                              !selectedRepositoryId ||
                              linkRepositoryMutation.isPending
                            }
                          >
                            {linkRepositoryMutation.isPending
                              ? "Adding..."
                              : "Add repository"}
                          </Button>
                        </form>
                      ))}

                    {linkRepositoryMutation.isError && (
                      <p className="text-sm text-destructive" role="alert">
                        {linkRepositoryMutation.error.message ||
                          "Could not link this repository."}
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </main>
  );
}
