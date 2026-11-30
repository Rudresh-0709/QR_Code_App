import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  UsageStats,
  PlanTier,
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  ResendVerificationResponse,
  AuthResponse,
} from '../types/auth';
import { authApi, getStoredToken, setStoredToken } from '../services/authApi';

interface AuthContextType {
  user: User | null;
  usage: UsageStats | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<RegisterResponse>;
  verifyToken: (token: string) => Promise<AuthResponse>;
  resendVerification: (email: string) => Promise<ResendVerificationResponse>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  upgradePlan: (tier: PlanTier) => Promise<void>;
  updateProfile: (fullName?: string, email?: string) => Promise<void>;
  regenerateApiKey: () => Promise<string>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Attempt to restore user session on mount
  const refreshUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      setUser(null);
      setUsage(null);
      setIsLoading(false);
      return;
    }

    try {
      const data = await authApi.getMe();
      setUser(data.user);
      setUsage(data.usage);
      setToken(currentToken);
    } catch {
      // Invalid/expired token
      setStoredToken(null);
      setUser(null);
      setUsage(null);
      setToken(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials: LoginPayload): Promise<User> => {
    setError(null);
    setIsLoading(true);
    try {
      const res = await authApi.login(credentials);
      setUser(res.user);
      setUsage(res.usage);
      setToken(res.token);
      return res.user;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (payload: RegisterPayload): Promise<RegisterResponse> => {
    setError(null);
    setIsLoading(true);
    try {
      const res = await authApi.register(payload);
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const verifyToken = async (verificationToken: string): Promise<AuthResponse> => {
    setError(null);
    setIsLoading(true);
    try {
      const res = await authApi.verifyToken(verificationToken);
      setUser(res.user);
      setUsage(res.usage);
      setToken(res.token);
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Verification failed.';
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const resendVerification = async (email: string): Promise<ResendVerificationResponse> => {
    try {
      return await authApi.resendVerification(email);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resend verification email.';
      setError(msg);
      throw err;
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setUsage(null);
      setToken(null);
    }
  };

  const upgradePlan = async (tier: PlanTier) => {
    try {
      const res = await authApi.upgradeTier(tier);
      setUser(res.user);
      setUsage(res.usage);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to upgrade plan.';
      setError(msg);
      throw err;
    }
  };

  const updateProfile = async (fullName?: string, email?: string) => {
    try {
      const res = await authApi.updateProfile({ full_name: fullName, email });
      setUser(res.user);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile.';
      setError(msg);
      throw err;
    }
  };

  const regenerateApiKey = async (): Promise<string> => {
    try {
      const res = await authApi.regenerateApiKey();
      if (user) {
        setUser({ ...user, api_key: res.api_key });
      }
      return res.api_key;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to regenerate API key.';
      setError(msg);
      throw err;
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        usage,
        token,
        isAuthenticated: !!user,
        isLoading,
        error,
        login,
        register,
        verifyToken,
        resendVerification,
        logout,
        refreshUser,
        upgradePlan,
        updateProfile,
        regenerateApiKey,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
