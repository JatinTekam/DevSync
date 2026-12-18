import { create } from "zustand";
import {
  AuthApiError,
  login,
  logout,
  refreshSession,
  type AuthUser,
} from "../lib/auth-api";

type AuthState = {
  user: AuthUser | null;
  accessToken: string | null;
  isInitializing: boolean;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

let initialization: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isInitializing: true,

  initialize: () => {
    if (!initialization) {
      initialization = (async () => {
        try {
          const session = await refreshSession();
          set({ user: session.user, accessToken: session.accessToken });
        } catch (error) {
          if (
            !(error instanceof AuthApiError) ||
            error.code !== "INVALID_REFRESH_TOKEN"
          ) {
            throw error;
          }

          set({ user: null, accessToken: null });
        } finally {
          set({ isInitializing: false });
        }
      })();
    }

    return initialization;
  },

  signIn: async (email, password) => {
    const session = await login({ email, password });
    set({ user: session.user, accessToken: session.accessToken });
  },

  signOut: async () => {
    try {
      await logout();
    } finally {
      set({ user: null, accessToken: null });
    }
  },
}));