import { Navigate, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { SignupPage } from "./pages/SignupPage";
import { LoginPage } from "./pages/LoginPage";
import { useAuthStore } from "./stores/auth-store";
import type { ReactNode } from "react";
import { WorkspacePage } from "./pages/WorkspacePage";
import { ProjectDetailPage } from "./pages/ProjectDetailPage";

function RequireAuth({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);

  return user ? children : <Navigate to="/login" replace />;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/workspace"
        element={
          <RequireAuth>
            <WorkspacePage />
          </RequireAuth>
        }
      />
      <Route
        path="/workspace/organizations/:organizationId/projects/:projectId"
        element={
          <RequireAuth>
            <ProjectDetailPage />
          </RequireAuth>
        }
      />
    </Routes>
  );
}

export default App;
