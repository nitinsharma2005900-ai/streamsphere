import { Film, Lock, Sparkles } from 'lucide-react';
import Link from 'next/link';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6">
      <div className="space-y-4">
        <span className="text-xs font-bold uppercase tracking-widest text-rose-400">About StreamSphere</span>
        <h1 className="text-4xl font-black text-[#faf8f5]">Engineered for Cinematic Storytelling</h1>
        <p className="text-base leading-relaxed text-stone-300">
          StreamSphere is an enterprise-grade OTT video streaming and subscription platform combining a high-contrast
          Obsidian &amp; Crimson interface with deterministic PostgreSQL entitlement enforcement, FFmpeg media
          processing, and FastAPI personalized discovery.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="gradient-border-card rounded-2xl p-6">
          <Film className="mb-3 h-6 w-6 text-rose-400" />
          <h2 className="text-lg font-bold text-[#faf8f5]">Curated Originals</h2>
          <p className="mt-2 text-sm text-stone-400">
            Over 50 films, series, and tech documentaries across 10 distinct genres.
          </p>
        </div>
        <div className="gradient-border-card rounded-2xl p-6">
          <Lock className="mb-3 h-6 w-6 text-amber-400" />
          <h2 className="text-lg font-bold text-[#faf8f5]">Zero-Replay Security</h2>
          <p className="mt-2 text-sm text-stone-400">
            Short-lived signed playback tokens and server-side subscription checks on every media stream.
          </p>
        </div>
        <div className="gradient-border-card rounded-2xl p-6">
          <Sparkles className="mb-3 h-6 w-6 text-purple-400" />
          <h2 className="text-lg font-bold text-[#faf8f5]">Adaptive Discovery</h2>
          <p className="mt-2 text-sm text-stone-400">
            Real-time genre affinity ranking with cold-start protection for new viewers.
          </p>
        </div>
      </div>

      <div className="flex gap-4">
        <Link href="/browse" className="rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-[#faf8f5]">
          Explore Catalog
        </Link>
        <Link href="/plans" className="rounded-xl border border-white/15 px-6 py-3 text-sm font-semibold text-[#faf8f5]">
          View Plans
        </Link>
      </div>
    </div>
  );
}
