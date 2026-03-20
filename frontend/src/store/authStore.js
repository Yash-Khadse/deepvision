import { create } from "zustand";
import { persist } from "zustand/middleware";
import api from "../utils/api";

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post("/auth/login", { email, password });
          api.defaults.headers.common["Authorization"] = `Bearer ${data.token}`;
          set({ user: data.user, token: data.token, isLoading: false });
          return { success: true };
        } catch (err) {
          set({ isLoading: false });
          return { success: false, message: err.response?.data?.message || "Login failed" };
        }
      },

      register: async (name, email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post("/auth/register", { name, email, password });
          api.defaults.headers.common["Authorization"] = `Bearer ${data.token}`;
          set({ user: data.user, token: data.token, isLoading: false });
          return { success: true };
        } catch (err) {
          set({ isLoading: false });
          return { success: false, message: err.response?.data?.message || "Registration failed" };
        }
      },

      logout: () => {
        delete api.defaults.headers.common["Authorization"];
        set({ user: null, token: null });
      },

      setToken: (token) => {
        if (token) api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      },
    }),
    {
      name: "deepvision-auth",
      partialize: (s) => ({ token: s.token, user: s.user }),
    }
  )
);
