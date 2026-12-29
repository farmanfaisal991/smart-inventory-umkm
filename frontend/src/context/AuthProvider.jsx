import { setUnauthorizedHandler, tokenStorage } from "../api/client";
import { AuthContext } from "./authContext";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchCurrentUser,
  loginRequest,
  logoutRequest,
  registerRequest,
} from "../api/auth";
import { useQueryClient } from "@tanstack/react-query";

function toSession(data) {
  return {
    user: data.user,
    business: data.business,
    role: data.role,
    permissions: data.permissions,
  };
}

function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState(() =>
    tokenStorage.get() ? "checking" : "guest",
  );

  // Cache data dari sesi sebelumnya tidak boleh terbawa ke sesi berikutnya.
  const clearSession = useCallback(() => {
    tokenStorage.clear();
    queryClient.clear();
    setSession(null);
    setStatus("guest");
  }, [queryClient]);

  const startSession = useCallback(
    (data) => {
      tokenStorage.set(data.token);
      queryClient.clear();
      setSession(toSession(data));
      setStatus("authenticated");
    },
    [queryClient],
  );

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (!tokenStorage.get()) {
      return undefined;
    }

    const controller = new AbortController();

    fetchCurrentUser(controller.signal)
      .then((data) => {
        setSession(toSession(data));
        setStatus("authenticated");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          clearSession();
        }
      });

    return () => controller.abort();
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const data = await loginRequest(credentials);
      startSession(data);
      return data;
    },
    [startSession],
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerRequest(payload);
      startSession(data);
      return data;
    },
    [startSession],
  );

  // Menyimpan data terbaru setelah profil atau pengaturan toko diubah, mis. { business }.
  const updateSession = useCallback((changes) => {
    setSession((current) => (current ? { ...current, ...changes } : current));
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      //tetap hapus sesi walaupun server tidak dapat dihubungi
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      status,
      user: session?.user ?? null,
      business: session?.business ?? null,
      role: session?.role ?? null,
      permissions: session?.permissions ?? [],
      can: (permission) => session?.permissions?.includes(permission) ?? false,
      login,
      register,
      logout,
      updateSession,
    }),
    [session, status, login, register, logout, updateSession],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export default AuthProvider;
