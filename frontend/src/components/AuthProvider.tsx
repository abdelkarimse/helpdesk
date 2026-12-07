"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User } from "oidc-client-ts";
import { getUserManager } from "@/lib/auth";
import {
  decodeJwtPayload,
  extractRolesFromAccessToken,
  getPrimaryRole,
} from "@/lib/jwt";
import type { Role } from "@/types/helpdesk";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  sub: string;
  displayName: string;
  email: string;
  roles: Role[];
  primaryRole: Role;
  isAgent: boolean;
  isAdmin: boolean;
  isCustomer: boolean;
  /** Customer-facing session: no AGENT/ADMIN privileges. Role-less tokens land
   *  here too, matching getPrimaryRole's fallback. Only these users may open
   *  new tickets. */
  isCustomerView: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const syncUser = useCallback(async () => {
    try {
      const manager = getUserManager();
      const loaded = await manager.getUser();
      if (loaded && !loaded.expired) {
        setUser(loaded);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const manager = getUserManager();
    syncUser();

    const onUserLoaded = (loaded: User) => {
      setUser(loaded);
      setIsLoading(false);
    };
    const onUserUnloaded = () => {
      setUser(null);
      setIsLoading(false);
    };

    manager.events.addUserLoaded(onUserLoaded);
    manager.events.addUserUnloaded(onUserUnloaded);

    return () => {
      manager.events.removeUserLoaded(onUserLoaded);
      manager.events.removeUserUnloaded(onUserUnloaded);
    };
  }, [syncUser]);

  const login = useCallback(async () => {
    const manager = getUserManager();
    await manager.signinRedirect();
  }, []);

  const logout = useCallback(async () => {
    const manager = getUserManager();
    await manager.signoutRedirect();
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const accessToken = user?.access_token;
    const accessPayload = decodeJwtPayload(accessToken);
    const roles = extractRolesFromAccessToken(accessToken);
    const primaryRole = getPrimaryRole(roles);

    const sub =
      (accessPayload?.sub as string | undefined) ||
      user?.profile?.sub ||
      "";
    const displayName =
      (accessPayload?.name as string | undefined) ||
      (accessPayload?.preferred_username as string | undefined) ||
      user?.profile?.name ||
      user?.profile?.preferred_username ||
      "User";
    const email =
      (accessPayload?.email as string | undefined) ||
      user?.profile?.email ||
      "";

    const isAdmin = roles.includes("ADMIN");
    const isAgent = roles.includes("AGENT") || isAdmin;
    const isCustomer = roles.includes("CUSTOMER");
    const isCustomerView = primaryRole === "CUSTOMER";

    return {
      user,
      isLoading,
      isAuthenticated: Boolean(user && !user.expired && accessToken),
      sub,
      displayName,
      email,
      roles,
      primaryRole,
      isAgent,
      isAdmin,
      isCustomer,
      isCustomerView,
      login,
      logout,
      refreshSession: syncUser,
    };
  }, [user, isLoading, login, logout, syncUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
