'use client';

import { motion, AnimatePresence } from 'framer-motion';
import {
  Clapperboard,
  Crown,
  Film,
  Flame,
  LayoutGrid,
  ListVideo,
  LogOut,
  Menu,
  Search,
  Shield,
  Tv,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';

const NAV_LINKS = [
  { href: '/browse', label: 'Browse', icon: Clapperboard },
  { href: '/movies', label: 'Movies', icon: Film },
  { href: '/series', label: 'TV Shows', icon: Tv },
  { href: '/trending', label: 'Trending', icon: Flame },
  { href: '/categories', label: 'Categories', icon: LayoutGrid },
  { href: '/my-list', label: 'My List', icon: ListVideo },
  { href: '/plans', label: 'Plans', icon: Crown },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, subscription, logout } = useAuth();
  const [searchText, setSearchText] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const staffRoute =
    user?.role === 'admin'
      ? { href: '/admin', label: 'Admin Studio' }
      : user?.role === 'content_editor'
      ? { href: '/editor', label: 'Editor Studio' }
      : user?.role === 'media_ops'
      ? { href: '/media-ops', label: 'Media Ops' }
      : user?.role === 'subscription_support'
      ? { href: '/support', label: 'Support Desk' }
      : user?.role === 'viewer'
      ? { href: '/viewer', label: 'My Dashboard' }
      : null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#09090d]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 via-purple-600 to-amber-500 shadow-lg shadow-rose-950/50 transition-transform group-hover:scale-105">
              <Clapperboard className="h-5 w-5 text-[#faf8f5]" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-[#faf8f5]">
              Stream<span className="bg-gradient-to-r from-rose-500 to-amber-400 bg-clip-text text-transparent">Sphere</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active ? 'text-[#faf8f5]' : 'text-stone-400 hover:text-[#faf8f5]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 -z-10 rounded-lg bg-white/10 ring-1 ring-rose-500/30"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  {item.label}
                </Link>
              );
            })}
            {staffRoute && (
              <Link
                href={staffRoute.href}
                className={`ml-1 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                  pathname.startsWith(staffRoute.href)
                    ? 'bg-purple-600/30 text-amber-300 ring-1 ring-purple-500/40'
                    : 'text-amber-400 hover:bg-purple-950/40'
                }`}
              >
                <Shield className="h-4 w-4" />
                {staffRoute.label}
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="hidden sm:flex items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search titles, directors..."
                aria-label="Search catalog"
                className="w-48 rounded-full border border-white/10 bg-[#14141f] py-1.5 pl-9 pr-4 text-sm text-[#faf8f5] placeholder-stone-500 outline-none transition-all focus:w-64 focus:border-rose-500/60"
              />
            </div>
          </form>

          {user ? (
            <div className="flex items-center gap-2">
              {subscription?.status === 'active' && (
                <Link
                  href="/billing"
                  className="hidden md:inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300"
                >
                  <Crown className="h-3 w-3" />
                  {subscription.plan_code.toUpperCase()}
                </Link>
              )}
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-full border border-white/10 bg-[#14141f] px-3 py-1.5 text-sm font-medium text-[#faf8f5] hover:border-purple-500/40"
              >
                <User className="h-4 w-4 text-rose-400" />
                <span className="hidden sm:inline max-w-[110px] truncate">{user.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-full border border-white/10 bg-[#14141f] p-2 text-stone-400 transition hover:border-rose-500/40 hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-1.5 text-sm font-medium text-stone-300 transition hover:text-[#faf8f5]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-gradient-to-r from-rose-600 to-purple-600 px-4 py-1.5 text-sm font-semibold text-[#faf8f5] shadow-md shadow-rose-950/50 transition hover:brightness-110"
              >
                Join Now
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg border border-white/10 p-2 text-stone-300 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="border-t border-white/10 bg-[#0d0d14] px-4 py-4 lg:hidden"
          >
            <form onSubmit={handleSearch} className="mb-3">
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search StreamSphere..."
                className="w-full rounded-lg border border-white/10 bg-[#14141f] px-4 py-2 text-sm text-[#faf8f5]"
              />
            </form>
            <div className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg bg-[#14141f] px-3 py-2 text-sm font-medium text-stone-200 hover:bg-white/10"
                >
                  <item.icon className="h-4 w-4 text-rose-400" />
                  {item.label}
                </Link>
              ))}
              {staffRoute && (
                <Link
                  href={staffRoute.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg bg-purple-950/40 px-3 py-2 text-sm font-semibold text-amber-300"
                >
                  <Shield className="h-4 w-4" />
                  {staffRoute.label}
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
