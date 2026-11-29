'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, clearTokens, getAccessToken, setTokens } from '@/lib/api';

export type UserRole = 'viewer' | 'content_editor' | 'media_ops' | 'subscription_support' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl?: string | null;
}

export interface UserSubscription {
  status: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  plan_code: string;
  plan_name: string;
  max_concurrent_devices: number;
  max_quality: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  subscription: UserSubscription | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (email: string, password: string, fullName: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setSubscription(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ data: { user: AuthUser; subscription: UserSubscription | null } }>('/auth/me');
      setUser(res.data.user);
      setSubscription(res.data.subscription);
    } catch {
      clearTokens();
      setUser(null);
      setSubscription(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiFetch<{
      data: { user: AuthUser; accessToken: string; refreshToken: string };
    }>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    });
    setTokens(res.data.accessToken, res.data.refreshToken);
    setUser(res.data.user);
    await refreshMe();
    return res.data.user;
  };

  const register = async (email: string, password: string, fullName: string): Promise<AuthUser> => {
    const res = await apiFetch<{
      data: { user: AuthUser; accessToken: string; refreshToken: string };
    }>('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password, fullName }),
    });
    setTokens(res.data.accessToken, res.data.refreshToken);
    setUser(res.data.user);
    await refreshMe();
    return res.data.user;
  };

  const logout = async () => {
    try {
      const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('ss_refresh_token') : null;
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Ignore logout network failure
    } finally {
      clearTokens();
      setUser(null);
      setSubscription(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, subscription, loading, login, register, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
