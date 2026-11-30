import { API_BASE } from '../config';
import { getStoredToken } from './authApi';
import {
  OrgStats,
  MemberDetail,
  MemberQRsResponse,
  AddMemberPayload,
  CreateUserPayload,
  GenerateJoiningCodePayload,
  JoiningCodeItem,
  OrgWideQRItem,
} from '../types/organization';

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

export const orgApi = {
  /**
   * Fetch current user's organization metadata and role.
   */
  async getCurrentOrg(): Promise<any> {
    const res = await fetch(`${API_BASE}/api/org/current`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch organization.');
    }
    return data;
  },

  /**
   * Fetch complete Enterprise Admin stats and member directory.
   */
  async getStats(): Promise<OrgStats> {
    const res = await fetch(`${API_BASE}/api/org/stats`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch enterprise stats.');
    }
    return data;
  },

  /**
   * List all members with their QR creation progress and limits.
   */
  async listMembers(): Promise<MemberDetail[]> {
    const res = await fetch(`${API_BASE}/api/org/members`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to list members.');
    }
    return data.members || [];
  },

  /**
   * Set or update individual QR limit for a member.
   */
  async setMemberLimit(userId: string, limit: number | null): Promise<any> {
    const res = await fetch(`${API_BASE}/api/org/members/${encodeURIComponent(userId)}/limit`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ limit }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to update member QR limit.');
    }
    return data;
  },

  /**
   * Update member role (admin or member).
   */
  async setMemberRole(userId: string, role: 'admin' | 'member'): Promise<any> {
    const res = await fetch(`${API_BASE}/api/org/members/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to update member role.');
    }
    return data;
  },

  /**
   * Fetch all QRs created by an individual member for admin inspection.
   */
  async getMemberQRs(userId: string): Promise<MemberQRsResponse> {
    const res = await fetch(`${API_BASE}/api/org/members/${encodeURIComponent(userId)}/qrs`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to inspect member QRs.');
    }
    return data;
  },

  /**
   * Add an existing user directly to the organization or create an invite code.
   */
  async addOrInviteMember(payload: AddMemberPayload): Promise<any> {
    const res = await fetch(`${API_BASE}/api/org/members`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to add/invite member.');
    }
    return data;
  },

  /**
   * Remove a member from the organization.
   */
  async removeMember(userId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/api/org/members/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to remove member.');
    }
    return data;
  },

  /**
   * Enterprise Admin: Directly provision a user account under this organization with credentials & limit.
   */
  async createUser(payload: CreateUserPayload): Promise<{
    status: string;
    user: any;
    joining_code: string;
    custom_qr_limit: number;
  }> {
    const res = await fetch(`${API_BASE}/api/org/users/create`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to create user account.');
    }
    return data;
  },

  /**
   * Enterprise Admin: Generate a copyable joining code for new team members.
   */
  async generateJoiningCode(payload: GenerateJoiningCodePayload): Promise<JoiningCodeItem> {
    const res = await fetch(`${API_BASE}/api/org/joining-codes`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to generate joining code.');
    }
    return data.joining_code;
  },

  /**
   * Enterprise Admin: List all active joining codes.
   */
  async listJoiningCodes(): Promise<JoiningCodeItem[]> {
    const res = await fetch(`${API_BASE}/api/org/joining-codes`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to list joining codes.');
    }
    return data.joining_codes || [];
  },

  /**
   * Enterprise Admin: Revoke an active joining code.
   */
  async revokeJoiningCode(codeId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/api/org/joining-codes/${encodeURIComponent(codeId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to revoke joining code.');
    }
    return data;
  },

  /**
   * Enterprise Admin: Track all QRs created across the entire enterprise organization.
   */
  async getAllOrgQRs(): Promise<OrgWideQRItem[]> {
    const res = await fetch(`${API_BASE}/api/org/all-qrs`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Failed to fetch organization QRs.');
    }
    return data.qrs || [];
  },
};
