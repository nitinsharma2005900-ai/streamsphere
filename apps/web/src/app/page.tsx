'use client';

import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Film,
  Flame,
  Lock,
  Play,
  Sparkles,
  Tv,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { ContentItem } from '@/components/ContentCard';
import { ContentRow } from '@/components/ContentRow';
import { PosterImage } from '@/components/PosterImage';
import { API_BASE, apiFetch, formatDuration, formatINR } from '@/lib/api';

interface Plan {
  id: string;
  code: string;
  name: string;
  description: string;
  price_cents: number;
  max_concurrent_devices: number;
  max_quality: string;
  features: string[];
}

export default function LandingPage() {
  const [heroIdx, setHeroIdx] = useState(0);

  const { data: featuredData } = useQuery({
    queryKey: ['featured-content'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?featured=true&limit=5', { auth: false }),
  });

  const { data: top10Movies } = useQuery({
    queryKey: ['landing-top10'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?type=movie&sort=trending&limit=10', { auth: false }),
  });

  const { data: latestReleases } = useQuery({
    queryKey: ['landing-latest'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?sort=newest&limit=10', { auth: false }),
  });

  const { data: bollywoodData } = useQuery({
    queryKey: ['landing-bollywood'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?industry=Bollywood&limit=10', { auth: false }),
  });

  const { data: southIndianData } = useQuery({
    queryKey: ['landing-south-indian'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?industry=South%20Indian&limit=10', { auth: false }),
  });

  const { data: hollywoodData } = useQuery({
    queryKey: ['landing-hollywood'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?industry=Hollywood&limit=10', { auth: false }),
  });

  const { data: seriesData } = useQuery({
    queryKey: ['landing-series'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?type=series&limit=10', { auth: false }),
  });

  const { data: plansData } = useQuery({
    queryKey: ['plans'],
    queryFn: () => apiFetch<{ data: Plan[] }>('/subscriptions/plans', { auth: false }),
  });

  const featured = featuredData?.data ?? [];
  const activeHero = featured[heroIdx % Math.max(1, featured.length)];

  useEffect(() => {
    if (featured.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % featured.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [featured.length]);

  return (
    <div className="space-y-20 pb-16">
      {/* 1. Fullscreen Cinematic Hero Slider */}
      <section className="relative min-h-[82vh] w-full overflow-hidden border-b border-white/10">
        <AnimatePresence mode="wait">
          {activeHero ? (
            <motion.div
              key={activeHero.id}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75 }}
              className="absolute inset-0"
            >
              <PosterImage
                src={activeHero.backdrop_url || activeHero.poster_url}
                fallbackSrc={`${API_BASE.replace('/api/v1', '')}/cdn/artwork/${activeHero.slug}-backdrop.svg`}
                alt={activeHero.title}
                className="h-full w-full object-cover opacity-60"
              />
              <div className="hero-vignette absolute inset-0" />
            </motion.div>
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#09090d] via-[#2b0918] to-[#1a0b2e]" />
          )}
        </AnimatePresence>

        <div className="relative z-10 mx-auto flex min-h-[82vh] max-w-7xl flex-col justify-end px-4 pb-16 pt-24 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-2xl space-y-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-950/50 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-rose-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {activeHero ? `${activeHero.industry ?? 'StreamSphere'} Premiere` : 'StreamSphere Premiere'}
            </div>

            <h1 className="text-4xl font-black tracking-tight text-[#faf8f5] sm:text-6xl">
              {activeHero ? activeHero.title : 'Cinema Without Compromise'}
            </h1>

            <p className="text-base leading-relaxed text-stone-300 sm:text-lg">
              {activeHero?.synopsis ??
                'Stream 80+ Bollywood, South Indian, Hollywood blockbusters, and acclaimed web series in 4K HDR.'}
            </p>

            {activeHero && (
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-stone-300">
                <span className="rounded-md bg-amber-500/20 px-2.5 py-1 text-amber-300 ring-1 ring-amber-500/30">
                  IMDb {activeHero.imdb_rating.toFixed(1)}
                </span>
                <span>{activeHero.release_year}</span>
                <span>•</span>
                <span>{activeHero.language ?? 'Hindi'}</span>
                <span>•</span>
                <span>{activeHero.maturity_rating}</span>
                <span>•</span>
                <span>{formatDuration(activeHero.duration_seconds)}</span>
                <span>•</span>
                <span className="uppercase text-purple-300">{activeHero.required_plan_code} Tier</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href={activeHero ? `/watch/${activeHero.id}` : '/browse'}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 px-6 py-3.5 text-sm font-bold text-[#faf8f5] shadow-xl shadow-rose-950/60 transition hover:scale-[1.02] hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                Stream Now
              </Link>
              <Link
                href={activeHero ? `/title/${activeHero.slug}` : '/plans'}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-[#faf8f5] backdrop-blur-md transition hover:border-purple-400/50 hover:bg-white/10"
              >
                Cast &amp; Trailer
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>

          {featured.length > 1 && (
            <div className="mt-8 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {featured.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setHeroIdx(i)}
                    aria-label={`Select featured title ${item.title}`}
                    className={`h-1.5 rounded-full transition-all ${
                      i === heroIdx ? 'w-10 bg-rose-500' : 'w-4 bg-white/25 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHeroIdx((prev) => (prev - 1 + featured.length) % featured.length)}
                  aria-label="Previous featured title"
                  className="rounded-full border border-white/15 bg-black/50 p-2 text-stone-200 hover:border-rose-500/50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroIdx((prev) => (prev + 1) % featured.length)}
                  aria-label="Next featured title"
                  className="rounded-full border border-white/15 bg-black/50 p-2 text-stone-200 hover:border-rose-500/50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Platform Highlights */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: 'Movies & Series', value: '84+', sub: 'Bollywood, South, Hollywood', icon: Film },
            { label: 'Regional & Global', value: '10', sub: 'Curated collections', icon: Flame },
            { label: 'Starting At', value: '₹149/mo', sub: '4K HDR up to 4 devices', icon: Zap },
            { label: 'Signed Streams', value: '100%', sub: 'Zero-replay protection', icon: Lock },
          ].map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
              className="gradient-border-card rounded-2xl p-5"
            >
              <stat.icon className="mb-3 h-5 w-5 text-amber-400" />
              <div className="text-2xl font-black text-[#faf8f5] sm:text-3xl">{stat.value}</div>
              <div className="text-sm font-semibold text-rose-400">{stat.label}</div>
              <div className="mt-1 text-xs text-stone-400">{stat.sub}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3. Top 10 Movies Showcase */}
      <ContentRow
        title="Top 10 Movies"
        subtitle="Most Watched"
        href="/trending"
        items={top10Movies?.data ?? []}
        showRank
      />

      {/* 4. Trending in India */}
      <ContentRow
        title="Trending in India"
        subtitle="Pan-India Hits"
        href="/trending"
        items={[...(bollywoodData?.data ?? []).slice(0, 5), ...(southIndianData?.data ?? []).slice(0, 5)]}
      />

      {/* 5. Latest Releases */}
      <ContentRow
        title="Latest Releases"
        subtitle="Fresh Arrivals"
        href="/movies"
        items={latestReleases?.data ?? []}
      />

      {/* 6. Bollywood Blockbusters */}
      <ContentRow
        title="Bollywood Blockbusters"
        subtitle="Hindi Cinema"
        href="/categories"
        items={bollywoodData?.data ?? []}
      />

      {/* 7. South Indian Cinema */}
      <ContentRow
        title="South Indian Cinema"
        subtitle="Telugu • Tamil • Kannada • Malayalam"
        href="/categories"
        items={southIndianData?.data ?? []}
      />

      {/* 8. Hollywood Epics */}
      <ContentRow
        title="Hollywood Epics"
        subtitle="Global Tentpoles"
        href="/movies"
        items={hollywoodData?.data ?? []}
      />

      {/* 9. Popular Web Series */}
      <ContentRow
        title="Popular Web Series"
        subtitle="Binge-Worthy Originals"
        href="/series"
        items={seriesData?.data ?? []}
      />

      {/* 10. Bento Architecture Showcase */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-5 md:grid-cols-3">
          <div className="glass-panel rounded-3xl p-7 md:col-span-2">
            <div className="mb-4 inline-flex rounded-xl bg-rose-600/20 p-3 text-rose-400">
              <Tv className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-[#faf8f5]">Seamless Multi-Device Continuity</h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-300">
              Start Dhurandhar or Kalki 2898 AD on your Smart TV, pause mid-scene, and resume at the exact second on
              desktop or mobile with real-time watch progress synchronization.
            </p>
          </div>
          <div className="glass-panel rounded-3xl p-7">
            <div className="mb-4 inline-flex rounded-xl bg-amber-500/20 p-3 text-amber-300">
              <Lock className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-[#faf8f5]">Signed Playback Security</h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-300">
              Short-lived HMAC-signed stream tokens verified server-side on every byte-range request.
            </p>
          </div>
        </div>
      </section>

      {/* 11. Subscription Plans Comparison (INR ₹) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-10 text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-400">Membership Tiers (INR)</span>
          <h2 className="mt-2 text-3xl font-black text-[#faf8f5]">Simple Monthly Plans in ₹</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {(plansData?.data ?? []).map((plan, idx) => {
            const isPopular = plan.code === 'standard';
            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className={`relative flex flex-col justify-between rounded-3xl p-7 ${
                  isPopular
                    ? 'border-2 border-rose-500 bg-gradient-to-b from-[#231020] to-[#11111a] shadow-2xl shadow-rose-950/40'
                    : 'border border-white/10 bg-[#14141f]'
                }`}
              >
                {isPopular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-rose-600 to-amber-500 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#faf8f5]">
                    Most Popular
                  </span>
                )}
                <div>
                  <h3 className="text-xl font-bold text-[#faf8f5]">{plan.name}</h3>
                  <p className="mt-2 text-sm text-stone-400">{plan.description}</p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-4xl font-black text-[#faf8f5]">{formatINR(plan.price_cents)}</span>
                    <span className="text-sm text-stone-400">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-3">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2.5 text-sm text-stone-200">
                        <Check className="h-4 w-4 shrink-0 text-amber-400" />
                        {feat}
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/checkout?plan=${plan.code}`}
                  className={`mt-8 block w-full rounded-xl py-3 text-center text-sm font-bold transition ${
                    isPopular
                      ? 'bg-gradient-to-r from-rose-600 to-purple-600 text-[#faf8f5] hover:brightness-110'
                      : 'border border-white/15 bg-white/5 text-[#faf8f5] hover:bg-white/10'
                  }`}
                >
                  Choose {plan.code.toUpperCase()} ({formatINR(plan.price_cents)})
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
