import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import type { ReactNode } from "react";

import { attachAuth } from "../lib/api";
import { api } from "../lib/api";

type Role = "farmer" | "admin";

interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  farmName?: string;
  location?: string;
}

interface FarmSummary {
  _id: string;
  name: string;
}

interface AuthContextShape {
  token: string | null;
  user: AuthUser | null;
  farms: FarmSummary[];
  selectFarm(id: string | null): void;
  activeFarmId: string | null;
  login(email: string, password: string): Promise<void>;
  register(payload: { email: string; password: string; name: string; role?: string; farmName?: string; location?: string }): Promise<void>;
  sendOtp(phone: string): Promise<void>;
  loginWithOtp(phone: string, otp: string): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextShape | undefined>(undefined);

const STORAGE_TOKEN = "solarirr_token";
const STORAGE_FARM = "solarirr_farm";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(STORAGE_TOKEN));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [farms, setFarms] = useState<FarmSummary[]>([]);
  const [activeFarmId, setActiveFarmId] = useState<string | null>(() => localStorage.getItem(STORAGE_FARM));

  const selectFarm = useCallback((id: string | null) => {
    setActiveFarmId(id);
    if (id) localStorage.setItem(STORAGE_FARM, id);
    else localStorage.removeItem(STORAGE_FARM);
  }, []);

  useEffect(() => {
    attachAuth(token);
    if (!token) {
      setUser(null);
      setFarms([]);
      return;
    }

    api
      .get("/api/auth/me")
      .then((res) => {
        setUser(res.data.user);
        const farmList = res.data.farms as FarmSummary[];
        setFarms(farmList);
        const persisted = localStorage.getItem(STORAGE_FARM);
        const stillValid = persisted && farmList.some((farm) => farm._id === persisted);
        selectFarm(stillValid ? persisted : farmList[0]?._id ?? null);
      })
      .catch((err) => {
        // Only invalidate local session if the token was explicitly rejected by the server as 401
        if (err?.response?.status === 401) {
          localStorage.removeItem(STORAGE_TOKEN);
          attachAuth(null);
          setToken(null);
          selectFarm(null);
        }
      });
  }, [token, selectFarm]);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_TOKEN);
    setToken(null);
    attachAuth(null);
    setUser(null);
    setFarms([]);
    selectFarm(null);
  }, [selectFarm]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post("/api/auth/login", { email, password });
      const nextToken = res.data.token as string;
      localStorage.setItem(STORAGE_TOKEN, nextToken);
      setToken(nextToken);
    },
    []
  );

  const register = useCallback(async (payload: { email: string; password: string; name: string; role?: string; farmName?: string; location?: string }) => {
    const res = await api.post("/api/auth/register", payload);
    const nextToken = res.data.token as string;
    if (res.data.defaultFarmId) {
      localStorage.setItem(STORAGE_FARM, res.data.defaultFarmId as string);
    }
    localStorage.setItem(STORAGE_TOKEN, nextToken);
    setToken(nextToken);
  }, []);

  const sendOtp = useCallback(async (phone: string) => {
    await api.post("/api/auth/send-otp", { phone });
  }, []);

  const loginWithOtp = useCallback(async (phone: string, otp: string) => {
    const res = await api.post("/api/auth/verify-otp", { phone, otp });
    const nextToken = res.data.token as string;
    localStorage.setItem(STORAGE_TOKEN, nextToken);
    setToken(nextToken);
  }, []);

  const value = useMemo(
    (): AuthContextShape => ({
      token,
      user,
      farms,
      activeFarmId,
      selectFarm,
      login,
      register,
      sendOtp,
      loginWithOtp,
      logout,
    }),
    [token, user, farms, activeFarmId, selectFarm, login, register, sendOtp, loginWithOtp, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must run inside AuthProvider");
  return ctx;
}
