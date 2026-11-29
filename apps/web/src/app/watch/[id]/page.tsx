'use client';

import { AlertTriangle, ArrowLeft, Crown, Lock, Monitor, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiFetch } from '@/lib/api';

interface PlaybackSession {
  sessionId: string;
  deviceId: string;
  quality: string;
  playbackToken: string;
  streamUrl: string;
  expiresInSeconds: number;
}

interface ContentInfo {
  id: string;
  title: string;
  slug: string;
  duration_seconds: number;
  required_plan_code: string;
}

function getDeviceFingerprint(): string {
  if (typeof window === 'undefined') return 'web-ssr';
  let fp = localStorage.getItem('ss_device_fp');
  if (!fp) {
    fp = `web-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('ss_device_fp', fp);
  }
  return fp;
}

export default function WatchPage() {
  const params = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [content, setContent] = useState<ContentInfo | null>(null);
  const [session, setSession] = useState<PlaybackSession | null>(null);
  const [quality, setQuality] = useState<'480p' | '720p' | '1080p'>('720p');
  const [errorState, setErrorState] = useState<{ code: string; message: string } | null>(null);
  const [syncStatus, setSyncStatus] = useState('Initializing stream...');

  const authorizePlayback = useCallback(async () => {
    if (!user) return;
    setErrorState(null);
    try {
      const contentRes = await apiFetch<{ data: ContentInfo }>(`/catalog/content/${params.id}`, { auth: false });
      setContent(contentRes.data);

      const res = await apiFetch<{ data: PlaybackSession }>('/playback/authorize', {
        method: 'POST',
        body: JSON.stringify({
          contentId: params.id,
          deviceFingerprint: getDeviceFingerprint(),
          deviceName: typeof navigator !== 'undefined' ? navigator.platform || 'Web Browser' : 'Web Browser',
          deviceType: 'web',
          requestedQuality: quality,
        }),
      });
      setSession(res.data);
      setSyncStatus('Signed stream active');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorState({ code: err.code, message: err.message });
      } else {
        setErrorState({ code: 'PLAYBACK_ERROR', message: 'Unable to authorize playback session' });
      }
    }
  }, [params.id, quality, user]);

  useEffect(() => {
    if (!authLoading && user) {
      authorizePlayback();
    }
  }, [authLoading, user, authorizePlayback]);

  // Heartbeat & Progress Sync
  useEffect(() => {
    if (!session) return;

    const progressTimer = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.paused) return;
      const pos = Math.floor(video.currentTime);
      const dur = Math.max(1, Math.floor(video.duration || content?.duration_seconds || 12));
      apiFetch('/playback/progress', {
        method: 'POST',
        body: JSON.stringify({
          contentId: params.id,
          positionSeconds: pos,
          durationSeconds: dur,
        }),
      })
        .then(() => setSyncStatus(`Progress synced (${pos}s)`))
        .catch(() => {});
    }, 5000);

    const heartbeatTimer = setInterval(() => {
      apiFetch('/playback/heartbeat', {
        method: 'POST',
        body: JSON.stringify({ sessionId: session.sessionId }),
      }).catch((err) => {
        if (err instanceof ApiError && err.status === 403) {
          setErrorState({ code: err.code, message: err.message });
          setSession(null);
        }
      });
    }, 60000);

    return () => {
      clearInterval(progressTimer);
      clearInterval(heartbeatTimer);
    };
  }, [session, params.id, content?.duration_seconds]);

  if (authLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-16 text-stone-400">Verifying session...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Lock className="mx-auto mb-4 h-12 w-12 text-rose-500" />
        <h1 className="text-2xl font-bold text-[#faf8f5]">Sign In to Stream</h1>
        <p className="mt-2 text-sm text-stone-400">
          StreamSphere enforces server-side subscription entitlements and signed playback tokens.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 px-6 py-3 text-sm font-bold text-[#faf8f5]"
        >
          Sign In Now
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={content ? `/title/${content.slug}` : '/browse'}
            className="rounded-xl border border-white/10 bg-[#14141f] p-2.5 text-stone-300 hover:border-rose-500/40"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-[#faf8f5]">{content?.title ?? 'StreamSphere Player'}</h1>
            <p className="flex items-center gap-1.5 text-xs text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" /> {syncStatus}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-stone-400" htmlFor="quality-select">
            Quality:
          </label>
          <select
            id="quality-select"
            value={quality}
            onChange={(e) => setQuality(e.target.value as '480p' | '720p' | '1080p')}
            className="rounded-lg border border-white/10 bg-[#14141f] px-3 py-1.5 text-xs font-semibold text-[#faf8f5]"
          >
            <option value="480p">480p SD</option>
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
          </select>
        </div>
      </div>

      {errorState ? (
        <div className="rounded-3xl border border-rose-500/40 bg-rose-950/25 p-10 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-rose-400" />
          <h2 className="text-xl font-bold text-[#faf8f5]">{errorState.code.replace(/_/g, ' ')}</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-stone-300">{errorState.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/plans"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 px-5 py-2.5 text-sm font-bold text-[#faf8f5]"
            >
              <Crown className="h-4 w-4" /> Upgrade or Renew Plan
            </Link>
            <Link
              href="/devices"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-[#faf8f5]"
            >
              <Monitor className="h-4 w-4" /> Manage Devices
            </Link>
          </div>
        </div>
      ) : session ? (
        <div className="overflow-hidden rounded-3xl border border-white/15 bg-black shadow-2xl">
          <video
            ref={videoRef}
            key={session.streamUrl}
            src={session.streamUrl}
            controls
            autoPlay
            playsInline
            onPause={() => {
              const v = videoRef.current;
              if (!v) return;
              apiFetch('/playback/progress', {
                method: 'POST',
                body: JSON.stringify({
                  contentId: params.id,
                  positionSeconds: Math.floor(v.currentTime),
                  durationSeconds: Math.max(1, Math.floor(v.duration || 12)),
                }),
              }).catch(() => {});
            }}
            className="aspect-video w-full bg-black"
          />
        </div>
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-3xl border border-white/10 bg-[#14141f]">
          <p className="animate-pulse text-sm text-stone-400">Authorizing signed playback session...</p>
        </div>
      )}
    </div>
  );
}
