import { useState, type FormEvent } from "react"
import {
  ArrowRight,
  Eye,
  EyeOff,
  GitBranch,
  GitPullRequest,
  ShieldCheck,
  Users,
} from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { AuthApiError } from "../lib/auth-api"
import { useAuthStore } from "../stores/auth-store"

export function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage("")
    setIsSubmitting(true)

    try {
      await useAuthStore.getState().signIn(email.trim(), password)
      navigate("/workspace")
    } catch (error) {
      setErrorMessage(
        error instanceof AuthApiError
          ? error.message
          : "Could not sign in. Please try again.",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-muted/35">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <GitBranch className="size-5" />
          </span>
          DevSync
        </Link>

        <Link
          to="/"
          className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to home
        </Link>
      </header>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-8 sm:px-6 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-5">
        <div className="relative isolate flex min-h-[360px] flex-col justify-between overflow-hidden rounded-3xl bg-primary p-8 text-primary-foreground sm:p-10 lg:min-h-0 lg:p-8 xl:p-10">
          <div
            aria-hidden="true"
            className="absolute -right-24 -top-24 -z-10 size-80 rounded-full border border-primary-foreground/10"
          />
          <div
            aria-hidden="true"
            className="absolute -right-12 -top-12 -z-10 size-56 rounded-full border border-primary-foreground/10"
          />

          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-primary-foreground/15 bg-primary-foreground/5 px-3 py-1.5 text-xs font-medium text-primary-foreground/80">
              <span className="size-1.5 rounded-full bg-primary-foreground" />
              Built for teams that build together
            </div>

            <h1 className="max-w-lg text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
              Good work happens when everyone is in sync.
            </h1>

            <p className="mt-5 max-w-md text-base leading-7 text-primary-foreground/70">
              Bring your repositories, branches, and team activity into one
              shared view.
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/[0.06] p-4 backdrop-blur-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Team activity</p>
                <p className="mt-1 text-xs text-primary-foreground/55">
                  Your work, connected
                </p>
              </div>

              <span className="rounded-full bg-primary-foreground/10 px-2.5 py-1 text-[11px] font-medium text-primary-foreground/75">
                JUST NOW
              </span>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/10">
                  <GitBranch className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    feature/activity-feed
                  </p>
                  <p className="mt-0.5 text-xs text-primary-foreground/55">
                    New commits pushed
                  </p>
                </div>
                <ArrowRight className="size-4 text-primary-foreground/40" />
              </div>

              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/10">
                  <GitPullRequest className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    Branch overlap spotted
                  </p>
                  <p className="mt-0.5 text-xs text-primary-foreground/55">
                    2 teammates are touching shared files
                  </p>
                </div>
                <Users className="size-4 text-primary-foreground/40" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center py-4 lg:px-6 lg:py-4">
          <div className="w-full max-w-md">
            <div className="mb-6">
              <div className="mb-5 flex size-11 items-center justify-center rounded-xl border bg-background shadow-sm">
                <Users className="size-5" />
              </div>

              <p className="mb-2 text-sm font-medium text-muted-foreground">
                YOUR TEAM WORKSPACE
              </p>
              <h2 className="text-3xl font-semibold tracking-tight">
                Welcome back
              </h2>
              <p className="mt-2 text-muted-foreground">
                Sign in to continue to your DevSync workspace.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-medium">
                  Work email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="h-11 w-full rounded-lg border bg-background px-3.5 pr-11 text-sm shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Signing in..." : "Sign in"}
                {!isSubmitting && <ArrowRight className="size-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              Need an account?{" "}
              <Link
                to="/signup"
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                Sign up
              </Link>
            </p>

            <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0" />
              Your team’s repository data stays private.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}