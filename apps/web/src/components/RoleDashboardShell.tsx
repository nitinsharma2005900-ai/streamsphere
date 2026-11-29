'use client';

import { ArrowRight, Lock } from 'lucide-react';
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
  const { user, loading, sessionError, refreshMe } = useAuth();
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
          {sessionError ?? (user ? 'Your account does not have permission for this workspace. Open your assigned dashboard instead.' : 'Sign in with an authorized account to access this workspace.')}
        </p>
        {sessionError && <button type="button" onClick={() => void refreshMe().catch(() => {})} className="mr-3 mt-6 rounded-lg border border-white/20 px-5 py-3 text-sm font-semibold">Retry session</button>}
        <Link
          href={user ? ({ admin: "/admin", content_editor: "/editor", media_ops: "/media-ops", subscription_support: "/support", viewer: "/viewer" }[user.role]) : "/login"}
          className="mt-6 inline-block rounded-lg bg-crimson-600 px-6 py-3 font-semibold text-white hover:bg-crimson-500"
        >
          {user ? 'Open My Dashboard' : 'Go to Login'}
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
          {sessionError && <div role="alert" className="mb-5 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 text-sm text-amber-200">{sessionError} <button type="button" onClick={() => void refreshMe().catch(() => {})} className="ml-2 underline">Retry session</button></div>}
          {pathname === navItems[0]?.href && (
            <section className="mb-6">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-amber-300">Workspace modules</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {navItems.slice(1).map(item => (
                  <Link key={item.href} href={item.href} className="group flex items-center gap-3 rounded-xl border border-white/10 bg-[#14141f] p-4 text-sm font-semibold text-white hover:border-rose-500/50">
                    <span className="text-amber-400">{item.icon}</span>
                    <span className="flex-1">{item.label}</span>
                    <ArrowRight className="h-4 w-4 text-stone-400 transition group-hover:translate-x-1" />
                  </Link>
                ))}
              </div>
              {user.role === 'admin' && pathname === '/admin' && (
                <div className="mt-4 rounded-xl border border-white/10 bg-[#14141f] p-4">
                  <p className="mb-3 text-sm font-semibold text-stone-300">Authorized operations workspaces</p>
                  <div className="flex flex-wrap gap-3">
                    {[['/editor', 'Content Editor'], ['/media-ops', 'Media Operations'], ['/support', 'Subscription Support']].map(([href,label]) => <Link key={href} href={href} className="rounded-lg border border-amber-400/30 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-white/5">{label}</Link>)}
                  </div>
                </div>
              )}
            </section>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
