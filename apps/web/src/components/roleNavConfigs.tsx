'use client';

import {
  Activity,
  AlertTriangle,
  BarChart3,
  Cpu,
  CreditCard,
  Crown,
  Film,
  FolderPlus,
  LayoutDashboard,
  LifeBuoy,
  Server,
  Shield,
  Upload,
  Users,
} from 'lucide-react';
import React from 'react';
import type { RoleNavItem } from './RoleDashboardShell';

export const EDITOR_NAV: RoleNavItem[] = [
  { href: '/editor', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: '/editor/catalog', label: 'Catalog CRUD', icon: <Film className="h-4 w-4" /> },
  { href: '/editor/categories', label: 'Categories & Genres', icon: <FolderPlus className="h-4 w-4" /> },
  { href: '/editor/analytics', label: 'Content Analytics', icon: <BarChart3 className="h-4 w-4" /> },
];

export const MEDIA_OPS_NAV: RoleNavItem[] = [
  { href: '/media-ops', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: '/media-ops/upload', label: 'Media Upload & Assets', icon: <Upload className="h-4 w-4" /> },
  { href: '/media-ops/jobs', label: 'Transcode Jobs', icon: <Cpu className="h-4 w-4" /> },
  { href: '/media-ops/incidents', label: 'Monitoring & Incidents', icon: <AlertTriangle className="h-4 w-4" /> },
];

export const SUPPORT_NAV: RoleNavItem[] = [
  { href: '/support', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: '/support/subscriptions', label: 'Subscriptions', icon: <Crown className="h-4 w-4" /> },
  { href: '/support/billing', label: 'Payments & Refunds', icon: <CreditCard className="h-4 w-4" /> },
  { href: '/support/tickets', label: 'Tickets & Devices', icon: <LifeBuoy className="h-4 w-4" /> },
];

export const ADMIN_NAV: RoleNavItem[] = [
  { href: '/admin', label: 'Overview & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { href: '/admin/users', label: 'Users & Permissions', icon: <Users className="h-4 w-4" /> },
  { href: '/admin/content', label: 'Content Management', icon: <Film className="h-4 w-4" /> },
  { href: '/admin/audit', label: 'Audit & Security', icon: <Shield className="h-4 w-4" /> },
  { href: '/admin/system', label: 'System & Settings', icon: <Server className="h-4 w-4" /> },
];
