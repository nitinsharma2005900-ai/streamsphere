'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Monitor, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

interface DeviceItem {
  id: string;
  device_name: string;
  device_type: string;
  os_name: string;
  browser_name: string;
  last_ip: string;
  last_seen_at: string;
  is_revoked: boolean;
  active_sessions: number;
}

export default function DevicesPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['devices', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ data: DeviceItem[] }>('/subscriptions/devices'),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/subscriptions/devices/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['devices'] }),
  });

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Sign In Required</h1>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <Monitor className="h-7 w-7 text-amber-400" /> Device Management
        </h1>
        <p className="mt-1 text-sm text-stone-400">
          Revoking a device immediately terminates any active playback sessions on it.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-stone-400">Loading registered devices...</p>
      ) : (
        <div className="space-y-3">
          {(data?.data ?? []).map((dev) => (
            <div
              key={dev.id}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#14141f] p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-[#faf8f5]">{dev.device_name}</p>
                  {dev.is_revoked ? (
                    <span className="rounded-full bg-rose-950/60 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                      Revoked
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                      {dev.active_sessions} Active Stream{dev.active_sessions === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-stone-400">
                  {dev.device_type.toUpperCase()} • {dev.os_name} / {dev.browser_name} • Last seen{' '}
                  {new Date(dev.last_seen_at).toLocaleString()}
                </p>
              </div>
              {!dev.is_revoked && (
                <button
                  type="button"
                  onClick={() => revokeMutation.mutate(dev.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
