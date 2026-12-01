import { useEffect, useState, type PropsWithChildren } from "react";
import { useAuthStore } from "../stores/auth-store";

export function AuthBootstrap({ children }: PropsWithChildren) {
  const initialize = useAuthStore((state) => state.initialize);
  const isInitializing = useAuthStore((state) => state.isInitializing);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    initialize().catch(() => setFailed(true));
  }, [initialize]);

  if (failed) {
    return (
      <main role="alert" className="p-6">
        Could not restore your session. Check your connection and reload.
      </main>
    );
  }

  if (isInitializing) {
    return <main className="p-6">Loading your session...</main>;
  }

  return children;
}