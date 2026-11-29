'use client';

import { useQuery } from '@tanstack/react-query';
import { CreditCard, Crown, LifeBuoy, Monitor } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { SUPPORT_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatINR } from '@/lib/api';

export default function SupportOverviewPage() {
  const { user } = useAuth();
  const allowed = Boolean(user && ['subscription_support', 'admin'].includes(user.role));

  const { data: subsData } = useQuery({
    queryKey: ['support-subs'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; status: string; plan_name: string }> }>('/admin/subscriptions'),
  });

  const { data: paymentsData } = useQuery({
    queryKey: ['support-payments'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; amount_cents: number; status: string }> }>('/admin/payments'),
  });

  const { data: ticketsData } = useQuery({
    queryKey: ['support-tickets'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; status: string }> }>('/admin/tickets'),
  });

  const { data: devicesData } = useQuery({
    queryKey: ['support-devices'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; is_revoked: boolean }> }>('/admin/devices'),
  });

  const subs = subsData?.data || [];
  const tickets = ticketsData?.data || [];
  const payments = paymentsData?.data || [];
  const totalInrCents = payments.filter((p) => p.status === 'succeeded').reduce((sum, p) => sum + p.amount_cents, 0);

  const subChart = [
    { status: 'Active', count: subs.filter((s) => s.status === 'active').length },
    { status: 'Expired', count: subs.filter((s) => s.status === 'expired').length },
    { status: 'Cancelled', count: subs.filter((s) => s.status === 'cancelled').length },
  ];

  const ticketChart = [
    { status: 'Open', count: tickets.filter((t) => t.status === 'open').length },
    { status: 'In Progress', count: tickets.filter((t) => t.status === 'in_progress').length },
    { status: 'Resolved', count: tickets.filter((t) => t.status === 'resolved').length },
  ];

  return (
    <RoleDashboardShell
      title="Subscription Support Desk"
      subtitle="Manage customer subscriptions, renewals, upgrades, INR refunds, support tickets, and registered devices."
      badgeLabel="Subscription Support"
      allowedRoles={['subscription_support', 'admin']}
      navItems={SUPPORT_NAV}
    >
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Total Subscriptions</span>
            <Crown className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">{subs.length}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Verified INR Payments</span>
            <CreditCard className="h-4 w-4 text-crimson-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-amber-300">{formatINR(totalInrCents)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Open Tickets</span>
            <LifeBuoy className="h-4 w-4 text-purple-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-crimson-400">
            {tickets.filter((t) => t.status !== 'resolved').length}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Registered Devices</span>
            <Monitor className="h-4 w-4 text-orange-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">{(devicesData?.data || []).length}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pearl">Subscription Status Breakdown</h2>
            <Link href="/support/subscriptions" className="text-xs font-medium text-crimson-400 hover:underline">
              Manage Subscriptions →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subChart}>
                <XAxis dataKey="status" stroke="#A8A29E" fontSize={12} />
                <YAxis stroke="#A8A29E" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="count" fill="#E11D48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pearl">Support Ticket Queue</h2>
            <Link href="/support/tickets" className="text-xs font-medium text-amber-400 hover:underline">
              Open Ticket Queue →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ticketChart}>
                <XAxis dataKey="status" stroke="#A8A29E" fontSize={12} />
                <YAxis stroke="#A8A29E" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
