/**
 * TypeScript types and interfaces for Enterprise Organizations and User Management.
 */

export interface Organization {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  total_qr_quota: number; // -1 for unlimited
  default_member_qr_limit: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  custom_qr_limit: number | null; // null uses org default, -1 is unlimited
  status: 'active' | 'suspended';
  joined_at?: string;
  updated_at?: string;
}

export interface MemberDetail {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: 'owner' | 'admin' | 'member';
  status: 'active' | 'suspended';
  custom_qr_limit: number | null;
  effective_qr_limit: number; // -1 for unlimited
  qrs_created: number;
  qrs_remaining: number; // -1 for unlimited
  total_scans: number;
  joined_at: string;
}

export interface OrgStats {
  organization: Organization;
  total_members: number;
  active_members: number;
  total_qrs_created: number;
  total_qr_quota: number;
  total_qrs_left: number;
  total_scans: number;
  members: MemberDetail[];
}

export interface MemberQRItem {
  id: number;
  user_id: string;
  organization_id?: string;
  slug: string;
  title: string;
  content_type: string;
  destination_url: string;
  content_data?: any;
  short_url: string;
  tier: string;
  is_active: boolean;
  total_scans: number;
  created_at: string;
  updated_at: string;
}

export interface MemberQRsResponse {
  user_id: string;
  organization_id: string;
  count: number;
  qrs: MemberQRItem[];
}

export interface AddMemberPayload {
  email: string;
  full_name?: string;
  role?: 'admin' | 'member';
  custom_qr_limit?: number;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  full_name?: string;
  role?: 'admin' | 'member';
  custom_qr_limit?: number;
}

export interface GenerateJoiningCodePayload {
  email?: string;
  role?: 'admin' | 'member';
  custom_qr_limit?: number;
  expires_in_days?: number;
}

export interface JoiningCodeItem {
  id: string;
  joining_code: string;
  email: string | null;
  role: 'admin' | 'member';
  custom_qr_limit: number;
  expires_at: string;
  created_at: string;
}

export interface OrgWideQRItem {
  id: number;
  user_id?: string;
  user_name?: string;
  user_email?: string;
  slug: string;
  title: string;
  content_type: string;
  destination_url: string;
  short_url: string;
  tier: string;
  is_active: boolean;
  total_scans: number;
  created_at: string;
  updated_at: string;
}
