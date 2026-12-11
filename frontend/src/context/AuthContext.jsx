import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, getStoredToken, setStoredToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    setStoredToken("");
    setToken("");
    setUser(null);
  }, []);

  const logout = useCallback(() => {
    const activeToken = getStoredToken();
    if (activeToken && typeof fetch === "function") {
      apiRequest("/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${activeToken}` },
      }).catch(() => {});
    }
    clearSession();
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      setLoading(true);
      const data = await apiRequest("/auth/profile");
      setUser(data.user || data);
      return data.user || data;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    if (getStoredToken()) {
      refreshProfile();
    } else {
      setLoading(false);
    }
  }, [refreshProfile]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onUnauthorized = () => clearSession();
    window.addEventListener("studymate:unauthorized", onUnauthorized);
    return () => window.removeEventListener("studymate:unauthorized", onUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    return data;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
