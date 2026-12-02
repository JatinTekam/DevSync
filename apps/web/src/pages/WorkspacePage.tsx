import { useAuthStore } from "../stores/auth-store"

export function WorkspacePage() {
  const user = useAuthStore((state) => state.user)

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">
        Your workspace
      </h1>
      <p className="mt-2 text-muted-foreground">
        Signed in as {user?.email}
      </p>
    </main>
  )
}