import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, FolderGit2, Pencil, Trash2 } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  deleteProject,
  getOrganizations,
  getProject,
  updateProject,
} from "../lib/auth-api"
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
import { Input } from "../components/ui/input"

export function ProjectDetailPage() {
  const { organizationId, projectId } = useParams()
  const accessToken = useAuthStore((state) => state.accessToken)
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [formError, setFormError] = useState("")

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

  const organizationsQuery = useQuery({
    queryKey: ["organizations"],
    enabled: Boolean(accessToken),
    queryFn: () => {
      if (!accessToken) {
        throw new Error("Your session is unavailable.")
      }

      return getOrganizations(accessToken)
    },
  })

  const role = organizationsQuery.data?.find(
    (item) => item.organization.id === organizationId,
  )?.role
  const canManage = role === "OWNER" || role === "ADMIN"

  const updateMutation = useMutation({
    mutationFn: (input: { name: string; description: string | null }) => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.")
      }

      return updateProject(accessToken, organizationId, projectId, input)
    },
    onSuccess: async () => {
      setIsEditing(false)
      setFormError("")
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["project", organizationId, projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["projects", organizationId],
        }),
      ])
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!accessToken || !organizationId || !projectId) {
        throw new Error("Project details are unavailable.")
      }

      return deleteProject(accessToken, organizationId, projectId)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["projects", organizationId],
      })
      navigate("/workspace")
    },
  })

  function startEditing() {
    if (!projectQuery.data) return

    setName(projectQuery.data.name)
    setDescription(projectQuery.data.description ?? "")
    setFormError("")
    setIsEditing(true)
  }

  function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()
    if (trimmedName.length < 2) {
      setFormError("Project name must be at least 2 characters.")
      return
    }

    updateMutation.mutate({
      name: trimmedName,
      description: description.trim() || null,
    })
  }

  function handleDelete() {
    if (!projectQuery.data) return

    const confirmed = window.confirm(
      `Delete project "${projectQuery.data.name}"? This cannot be undone.`,
    )

    if (confirmed) {
      deleteMutation.mutate()
    }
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
                      onClick={handleDelete}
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

              {deleteMutation.isError && (
                <p className="mt-4 text-sm text-destructive" role="alert">
                  Could not delete this project. Please try again.
                </p>
              )}
            </header>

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
                        onChange={(event) =>
                          setDescription(event.target.value)
                        }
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
                      <Button
                        type="submit"
                        disabled={updateMutation.isPending}
                      >
                        {updateMutation.isPending ? "Saving..." : "Save changes"}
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
                  Git provider integration is deferred. Connected repositories
                  will appear here once provider support is implemented.
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </main>
  )
}