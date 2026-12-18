import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, FolderGit2, Plus, RefreshCw } from "lucide-react";
import {
  createProject,
  getProjects,
  type UserOrganization,
} from "../../lib/auth-api";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Input } from "../ui/input";
import { Link } from "react-router-dom";

type OrganizationProjectsProps = {
  organization: UserOrganization["organization"];
  role: UserOrganization["role"];
  accessToken: string;
};

export function OrganizationProjects({
  organization,
  role,
  accessToken,
}: OrganizationProjectsProps) {
  const [name, setName] = useState("");
  const queryClient = useQueryClient();
  const canManageProjects = role === "OWNER" || role === "ADMIN";

  const projectsQuery = useQuery({
    queryKey: ["projects", organization.id],
    queryFn: () => getProjects(accessToken, organization.id),
  });

  const createMutation = useMutation({
    mutationFn: (projectName: string) =>
      createProject(accessToken, organization.id, { name: projectName }),
    onSuccess: async () => {
      setName("");
      await queryClient.invalidateQueries({
        queryKey: ["projects", organization.id],
      });
    },
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();

    if (trimmedName.length >= 2) {
      createMutation.mutate(trimmedName);
    }
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Building2 className="size-5" />
          </span>
          <Badge variant="outline">{role.toLowerCase()}</Badge>
        </div>
        <CardTitle className="mt-3 text-lg">{organization.name}</CardTitle>
        <CardDescription>{organization.slug}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between border-t pt-4">
          <h3 className="font-medium">Projects</h3>
          {projectsQuery.isSuccess && (
            <Badge variant="secondary">{projectsQuery.data.length}</Badge>
          )}
        </div>

        {projectsQuery.isPending && (
          <p className="text-sm text-muted-foreground">Loading projects...</p>
        )}

        {projectsQuery.isError && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-destructive" role="alert">
              Could not load projects.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void projectsQuery.refetch()}
            >
              <RefreshCw />
              Retry
            </Button>
          </div>
        )}

        {projectsQuery.isSuccess && projectsQuery.data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No projects yet. Create one to get started.
          </p>
        )}

        {projectsQuery.isSuccess && projectsQuery.data.length > 0 && (
          <ul className="space-y-2">
            {projectsQuery.data.map((project) => (
              <li key={project.id}>
                <Link
                  to={`/workspace/organizations/${organization.id}/projects/${project.id}`}
                  className="flex items-start gap-3 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
                >
                  <FolderGit2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {project.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {project.slug}
                    </p>
                    {project.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {project.description}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {canManageProjects && (
          <form onSubmit={handleCreate} className="flex gap-2">
            <label
              htmlFor={`project-name-${organization.id}`}
              className="sr-only"
            >
              New project name
            </label>
            <Input
              id={`project-name-${organization.id}`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="New project name"
              minLength={2}
              maxLength={120}
              required
            />
            <Button
              type="submit"
              disabled={createMutation.isPending || name.trim().length < 2}
              aria-label="Create project"
            >
              <Plus />
            </Button>
          </form>
        )}

        {createMutation.isError && (
          <p className="text-sm text-destructive" role="alert">
            {createMutation.error.message || "Could not create project."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
