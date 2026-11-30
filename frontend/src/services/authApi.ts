import {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  ResendVerificationResponse,
  ProfileUpdatePayload,
  User,
  UsageStats,
  PlanTier,
} from '../types/auth';

const TOKEN_KEY = 'qrstudio_auth_token';
const API_BASE = ''; // Relies on Vite dev proxy or same-origin FastAPI mount

export const getStoredToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token: string | null): void => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or access errors
  }
};

const getAuthHeaders = (): Record<string, string> => {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const authApi = {
  /**
   * Initiate new user registration and dispatch verification email.
   */
  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Registration failed.');
    }
    return data;
  },

  /**
   * Verify email verification token, save user to database, and store issued session.
   */
  async verifyToken(token: string): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/api/auth/verify-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Email verification failed.');
    }

    if (data.token) {
      setStoredToken(data.token);
    }
    return data;
  },

  /**
   * Resend a fresh verification email.
   */
  async resendVerification(email: string): Promise<ResendVerificationResponse> {
    const res = await fetch(`${API_BASE}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to resend verification email.');
    }
    return data;
  },

  /**
   * Log into an existing account and store the token.
   */
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Invalid email or password.');
    }

    if (data.token) {
      setStoredToken(data.token);
    }
    return data;
  },

  /**
   * Log out and clear the saved session token.
   */
  async logout(): Promise<void> {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
    } catch {
      // Ignore network errors on logout
    } finally {
      setStoredToken(null);
    }
  },

  /**
   * Fetch current user profile and live usage stats using active token.
   */
  async getMe(): Promise<{ user: User; usage: UsageStats }> {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Session expired or invalid.');
    }
    return data;
  },

  /**
   * Update full name or email address.
   */
  async updateProfile(payload: ProfileUpdatePayload): Promise<{ user: User }> {
    const res = await fetch(`${API_BASE}/api/auth/profile`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to update profile.');
    }
    return data;
  },

  /**
   * Regenerate developer API key.
   */
  async regenerateApiKey(): Promise<{ api_key: string }> {
    const res = await fetch(`${API_BASE}/api/auth/api-key/regenerate`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to regenerate API key.');
    }
    return data;
  },

  /**
   * Upgrade or change subscription tier.
   */
  async upgradeTier(planTier: PlanTier): Promise<{ user: User; usage: UsageStats; message: string }> {
    const res = await fetch(`${API_BASE}/api/auth/upgrade-tier`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ plan_tier: planTier }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to upgrade plan tier.');
    }
    return data;
  },

  /**
   * Get live usage and quota statistics.
   */
  async getUsage(): Promise<UsageStats> {
    const res = await fetch(`${API_BASE}/api/auth/usage`, {
      method: 'GET',
      headers: getAuthHeaders(),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch usage quotas.');
    }
    return data;
  },
};
