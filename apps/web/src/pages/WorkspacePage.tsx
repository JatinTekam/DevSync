import { useQuery } from "@tanstack/react-query";
import { Building2, GitBranch, Layers3, RefreshCw } from "lucide-react";
import { getOrganizations } from "../lib/auth-api";
import { useAuthStore } from "../stores/auth-store";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { OrganizationProjects } from "../components/workspace/OrganizationProjects";
import { OrganizationMembers } from "../components/workspace/OrganizationMembers";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";

export function WorkspacePage() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const signOut = useAuthStore((state) => state.signOut);
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  const organizationsQuery = useQuery({
    queryKey: ["organizations"],
    queryFn: () => {
      if (!accessToken) {
        throw new Error("Your session is unavailable. Please sign in again.");
      }

      return getOrganizations(accessToken);
    },
    enabled: Boolean(accessToken),
  });

  const emailInitial = user?.email.charAt(0).toUpperCase() ?? "U";

  async function handleSignOut() {
    setIsSigningOut(true);
    setSignOutError("");

    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch {
      setSignOutError(
        "Could not sign out. Check your connection and try again.",
      );
      setIsSigningOut(false);
    }
  }

  return (
    <main className="min-h-screen bg-muted/30">
      <header className="border-b bg-background/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GitBranch className="size-5" />
            </span>
            <span className="font-semibold tracking-tight">DevSync</span>
            <span className="hidden text-muted-foreground sm:inline">/</span>
            <span className="hidden text-sm text-muted-foreground sm:inline">
              Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="flex size-9 items-center justify-center rounded-full bg-muted text-sm font-medium"
              aria-hidden="true"
            >
              {emailInitial}
            </span>
            <span className="hidden max-w-56 truncate text-sm text-muted-foreground sm:inline">
              {user?.email}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={isSigningOut}
            >
              <LogOut />
              {isSigningOut ? "Signing out..." : "Sign out"}
            </Button>
          </div>
        </div>
      </header>
      {signOutError && (
        <p className="text-sm text-destructive" role="alert">
          {signOutError}
        </p>
      )}

      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <section className="relative overflow-hidden rounded-3xl bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-28 size-72 rounded-full border border-primary-foreground/10"
          />
          <div
            aria-hidden="true"
            className="absolute -right-4 -top-16 size-48 rounded-full border border-primary-foreground/10"
          />

          <div className="relative max-w-2xl">
            <Badge className="mb-5 border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/10">
              <Layers3 />
              Team overview
            </Badge>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Your work starts here.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-primary-foreground/70 sm:text-base">
              View the organizations connected to your DevSync account.
              Repository activity and project details will appear here as those
              features are connected.
            </p>
          </div>
        </section>

        <section className="mt-9">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                YOUR ACCOUNT
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                Organizations
              </h2>
            </div>

            {organizationsQuery.isSuccess && (
              <Badge variant="secondary">
                {organizationsQuery.data.length}{" "}
                {organizationsQuery.data.length === 1
                  ? "organization"
                  : "organizations"}
              </Badge>
            )}
          </div>

          {!accessToken && (
            <Card>
              <CardContent className="py-6">
                <p className="text-sm text-destructive" role="alert">
                  Your session is unavailable. Please sign in again.
                </p>
              </CardContent>
            </Card>
          )}

          {accessToken && organizationsQuery.isLoading && (
            <ul
              className="grid gap-4 md:grid-cols-2"
              aria-label="Loading organizations"
            >
              {[1, 2].map((item) => (
                <li
                  key={item}
                  className="h-40 animate-pulse rounded-xl bg-muted"
                />
              ))}
            </ul>
          )}

          {organizationsQuery.isError && (
            <Card>
              <CardContent className="flex flex-col items-start gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">
                    We couldn’t load your organizations.
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Check your connection, then try again.
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => void organizationsQuery.refetch()}
                >
                  <RefreshCw />
                  Try again
                </Button>
              </CardContent>
            </Card>
          )}

          {organizationsQuery.isSuccess &&
            (organizationsQuery.data.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center px-6 py-12 text-center">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-muted">
                    <Building2 className="size-6 text-muted-foreground" />
                  </span>
                  <h3 className="mt-4 font-semibold">No organizations yet</h3>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                    Organizations you belong to will appear here.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {organizationsQuery.data.map(({ organization, role }) => (
                  <li key={organization.id} className="space-y-4">
                    {accessToken ? (
                      <>
                        <OrganizationProjects
                          organization={organization}
                          role={role}
                          accessToken={accessToken}
                        />
                        <OrganizationMembers
                          organization={organization}
                          role={role}
                          accessToken={accessToken}
                        />
                      </>
                    ) : (
                      <p role="alert" className="text-sm text-destructive">
                        Your session is unavailable. Please sign in again.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ))}
        </section>
      </div>
    </main>
  );
}
