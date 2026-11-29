'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Clapperboard, Clock, CreditCard, Film, LayoutDashboard, LifeBuoy, Receipt, Settings, ListVideo, Monitor, Search, Sparkles, Tv, User } from 'lucide-react';
import { RoleDashboardShell, type RoleNavItem } from '@/components/RoleDashboardShell';
import { ContentRow } from '@/components/ContentRow';
import type { ContentItem } from '@/components/ContentCard';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

const NAV: RoleNavItem[] = [
  { href: '/viewer', label: 'My Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: '/browse', label: 'Discover & Recommendations', icon: <Sparkles className="h-4 w-4" /> },
  { href: '/movies', label: 'Movies', icon: <Film className="h-4 w-4" /> },
  { href: '/series', label: 'TV Shows', icon: <Tv className="h-4 w-4" /> },
  { href: '/categories', label: 'Categories & Search', icon: <Search className="h-4 w-4" /> },
  { href: '/my-list', label: 'My Playlists', icon: <ListVideo className="h-4 w-4" /> },
  { href: '/history', label: 'Watch History', icon: <Clock className="h-4 w-4" /> },
  { href: '/billing', label: 'Subscription & Billing', icon: <CreditCard className="h-4 w-4" /> },
  { href: '/plans', label: 'Activate or Renew Plan', icon: <CreditCard className="h-4 w-4" /> },
  { href: '/viewer/requests', label: 'Support Applications', icon: <LifeBuoy className="h-4 w-4" /> },
  { href: '/settings', label: 'Playback Settings', icon: <Settings className="h-4 w-4" /> },
  { href: '/devices', label: 'Playback Devices', icon: <Monitor className="h-4 w-4" /> },
  { href: '/profile', label: 'My Profile', icon: <User className="h-4 w-4" /> },
];

export default function ViewerDashboard() {
  const { user, subscription } = useAuth();
  const enabled = user?.role === 'viewer';
  const progress = useQuery({queryKey: ['continue-watching', user?.id], enabled, queryFn: () => apiFetch<{data: ContentItem[]}>('/playback/continue-watching')});
  const playlists = useQuery({queryKey: ['viewer-dashboard-playlists', user?.id], enabled, queryFn: () => apiFetch<{data: {id: string}[]}>('/playlists')});
  const devices = useQuery({queryKey: ['viewer-dashboard-devices', user?.id], enabled, queryFn: () => apiFetch<{data: {id: string}[]}>('/subscriptions/devices')});
  const recs = useQuery({queryKey: ['recommendations', user?.id], enabled, queryFn: () => apiFetch<{data: ContentItem[]}>('/catalog/recommendations?limit=10')});
  const billing = useQuery({queryKey: ['billing', user?.id], enabled, queryFn: () => apiFetch<{data: {transactions: {id:string;status:string}[]}}>('/subscriptions/current')});
  const requests = useQuery({queryKey: ['my-support-requests', user?.id], enabled, queryFn: () => apiFetch<{data: {id:string;status:string}[]}>('/subscriptions/support-requests')});
  const counters = [
    { label: 'Subscription', value: subscription?.plan_name ?? 'No plan', detail: subscription?.status ?? 'Choose a subscription', href: '/billing' },
    { label: 'Continue Watching', value: progress.isError ? 'Unavailable' : progress.data?.data.length ?? '…', detail: 'Resume saved progress', href: '/history' },
    { label: 'My Playlists', value: playlists.isError ? 'Unavailable' : playlists.data?.data.length ?? '…', detail: 'Organize your favorites', href: '/my-list' },
    { label: 'Payment Receipts', value: billing.isError ? 'Unavailable' : billing.data?.data.transactions.filter(t => ['succeeded','refunded'].includes(t.status)).length ?? '…', detail: 'View payment history and receipts', href: '/billing' },
    { label: 'Support Applications', value: requests.isError ? 'Unavailable' : requests.data?.data.filter(t=>['open','in_progress'].includes(t.status)).length ?? '…', detail: 'Track active requests', href: '/viewer/requests' },
    { label: 'Registered Devices', value: devices.isError ? 'Unavailable' : devices.data?.data.length ?? '…', detail: 'Manage playback access', href: '/devices' },
  ];
  return (
    <RoleDashboardShell title="Viewer Dashboard" subtitle="Your personal streaming workspace, subscription and viewing activity." badgeLabel="Viewer" allowedRoles={['viewer']} navItems={NAV}>
      <section className="mb-6 rounded-3xl border border-rose-500/30 bg-gradient-to-br from-rose-950/40 to-purple-950/30 p-6 sm:p-8">
        <Clapperboard className="mb-4 h-8 w-8 text-amber-400" />
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-300">Viewer account · {subscription?.status === 'active' ? 'Membership active' : 'Membership required for protected playback'}</div>
        <h2 className="text-2xl font-black text-white">Welcome back, {user?.fullName}</h2>
        <p className="mt-2 text-sm text-stone-300">Discover your next title, resume watching, and manage authorized playback. This assessment uses test media and sandbox payments.</p>
        <Link href="/browse" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white">Explore catalog <ArrowRight className="h-4 w-4" /></Link>
        <Link href="/billing" className="ml-3 inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold"><Receipt className="h-4 w-4"/> Payment receipts</Link>
        {subscription?.status !== 'active' && <Link href="/plans" className="ml-3 inline-block rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold">Choose a plan</Link>}
      </section>
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {counters.map(item => <Link key={item.label} href={item.href} className="rounded-2xl border border-white/10 bg-[#14141f] p-5 hover:border-amber-500/50"><p className="text-xs font-semibold text-stone-400">{item.label}</p><p className="mt-2 text-xl font-black text-white">{item.value}</p><p className="mt-2 text-xs text-amber-300">{item.detail}</p></Link>)}
      </div>
      {progress.isError ? <p role="alert" className="mb-4 text-sm text-rose-300">Watch progress unavailable. <button onClick={() => void progress.refetch()} className="underline">Retry</button></p> : <ContentRow title="Continue Watching" subtitle="Resume your saved progress" href="/history" items={progress.data?.data ?? []} />}
      {recs.isError ? <p role="alert" className="mt-4 text-sm text-rose-300">Recommendations unavailable. <button onClick={() => void recs.refetch()} className="underline">Retry</button></p> : <ContentRow title="Recommended for you" subtitle="Based on your viewing activity" href="/browse" items={recs.data?.data ?? []} />}
    </RoleDashboardShell>
  );
}
