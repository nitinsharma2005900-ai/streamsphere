'use client';

import { Lock } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import { useAuth } from '@/context/AuthContext';

export interface RoleNavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

interface RoleDashboardShellProps {
  title: string;
  subtitle: string;
  badgeLabel: string;
  allowedRoles: string[];
  navItems: RoleNavItem[];
  children: React.ReactNode;
}

export function RoleDashboardShell({
  title,
  subtitle,
  badgeLabel,
  allowedRoles,
  navItems,
  children,
}: RoleDashboardShellProps) {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-stone-400">
        Loading {badgeLabel}...
      </div>
    );
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Lock className="mx-auto mb-4 h-12 w-12 text-crimson-500" />
        <h1 className="font-display text-3xl font-bold text-pearl">
          {badgeLabel} Access Required
        </h1>
        <p className="mt-2 text-stone-400">
          Sign in with an authorized account to access this workspace.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-lg bg-crimson-600 px-6 py-3 font-semibold text-white hover:bg-crimson-500"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Dedicated Role Sidebar */}
        <aside className="w-full shrink-0 lg:w-64">
          <div className="sticky top-24 rounded-2xl border border-white/10 bg-charcoal-900/90 p-4 backdrop-blur-md">
            <div className="mb-4 border-b border-white/10 pb-4">
              <span className="inline-block rounded-full bg-crimson-600/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-crimson-300">
                {badgeLabel}
              </span>
              <p className="mt-2 truncate text-sm font-semibold text-pearl">
                {user.fullName}
              </p>
              <p className="truncate text-xs text-stone-400">{user.email}</p>
            </div>

            <nav aria-label={`${badgeLabel} navigation`} className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-crimson-600 to-purple-700 text-white shadow-lg shadow-crimson-600/20'
                        : 'text-stone-300 hover:bg-white/5 hover:text-pearl'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 hidden border-t border-white/10 pt-4 lg:block">
              <Link
                href="/browse"
                className="block rounded-lg border border-white/10 px-3 py-2 text-center text-xs font-medium text-stone-300 hover:bg-white/5 hover:text-pearl"
              >
                Open Viewer Catalog
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="min-w-0 flex-1">
          <div className="mb-6">
            <h1 className="font-display text-3xl font-bold text-pearl">{title}</h1>
            <p className="mt-1 text-sm text-stone-400">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
