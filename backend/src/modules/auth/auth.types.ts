import type { Request } from 'express';

export type UserRole = 'customer' | 'admin';
export interface SessionUser {
  id: number;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: UserRole;
  status: 'active' | 'disabled';
  sessionVersion?: number;
}
export interface AuthRequest extends Request { user: SessionUser }
