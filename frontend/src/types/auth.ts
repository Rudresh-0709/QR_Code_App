/**
 * Types and interfaces for SaaS Authentication, User Accounts, and Subscription Tiers.
 */

export type PlanTier = 'free' | 'starter' | 'pro' | 'enterprise';

export interface User {
  id: string;
  email: string;
  full_name: string;
  plan_tier: PlanTier;
  api_key: string;
  is_verified?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UsageStats {
  plan_tier: PlanTier;
  plan_name: string;
  dynamic_qrs_count: number;
  dynamic_qrs_limit: number; // -1 denotes unlimited
  monthly_scans: number;
  monthly_scans_limit: number; // -1 denotes unlimited
  can_export_svg: boolean;
  can_use_silhouette: boolean;
  can_use_custom_slug: boolean;
  can_use_api: boolean;
}

export interface AuthResponse {
  user: User;
  token: string;
  usage: UsageStats;
  message?: string;
}

export interface RegisterResponse {
  status: string;
  message: string;
  email: string;
  full_name?: string;
  preview_verification_url?: string;
}

export interface VerifyTokenResponse {
  status: string;
  user: User;
  token: string;
  usage: UsageStats;
  message: string;
}

export interface ResendVerificationResponse {
  status: string;
  message: string;
  preview_verification_url?: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name?: string;
  plan_tier?: PlanTier;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  email?: string;
}

export interface PlanFeatureItem {
  name: string;
  included: boolean;
  highlight?: boolean;
}

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  badge?: string;
  priceMonthly: number;
  priceAnnual: number;
  description: string;
  features: PlanFeatureItem[];
  ctaText: string;
  isPopular?: boolean;
}
