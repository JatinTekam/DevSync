import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, FolderGit2 } from "lucide-react"
import { Link, useParams } from "react-router-dom"
import { getProject } from "../lib/auth-api"
import { useAuthStore } from "../stores/auth-store"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card"

export function ProjectDetailPage() {
  const { organizationId, projectId } = useParams()
  const accessToken = useAuthStore((state) => state.accessToken)

  const projectQuery = useQuery({
    queryKey: ["project", organizationId, projectId],
    enabled: Boolean(accessToken && organizationId && projectId),
    queryFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.")
      }

      return getProject(accessToken, organizationId, projectId)
    },
  })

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
            </header>

            <Card className="mt-8">
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <FolderGit2 className="size-5 text-muted-foreground" />
                    <CardTitle>Repositories</CardTitle>
                  </div>
                  <Badge variant="outline">Not connected</Badge>
                </div>
                <CardDescription>
                  Repository data and activity aren’t synced yet.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  GitLab connection is deferred. Once OAuth is configured, this
                  project can show its connected repositories here.
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </main>
  )
}