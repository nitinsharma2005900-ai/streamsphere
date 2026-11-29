'use client';

import { Check, Settings } from 'lucide-react';
import React, { useState } from 'react';

export default function SettingsPage() {
  const [autoplay, setAutoplay] = useState(true);
  const [defaultQuality, setDefaultQuality] = useState('1080p');
  const [subtitles, setSubtitles] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      localStorage.setItem('ss_prefs', JSON.stringify({ autoplay, defaultQuality, subtitles }));
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <Settings className="h-7 w-7 text-purple-400" /> Playback & Accessibility Settings
        </h1>
        <p className="mt-1 text-sm text-stone-400">Customize stream defaults, captions, and playback behavior.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-white/10 bg-[#14141f] p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold text-[#faf8f5]">Autoplay Next Title</p>
            <p className="text-xs text-stone-400">Automatically start the next episode or recommended film.</p>
          </div>
          <input
            type="checkbox"
            checked={autoplay}
            onChange={(e) => setAutoplay(e.target.checked)}
            className="h-5 w-5 accent-rose-600"
          />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold text-[#faf8f5]">Closed Captions</p>
            <p className="text-xs text-stone-400">Enable English subtitles by default when available.</p>
          </div>
          <input
            type="checkbox"
            checked={subtitles}
            onChange={(e) => setSubtitles(e.target.checked)}
            className="h-5 w-5 accent-rose-600"
          />
        </div>

        <div>
          <label htmlFor="pref-quality" className="mb-1.5 block text-xs font-semibold uppercase text-stone-400">
            Preferred Stream Quality
          </label>
          <select
            id="pref-quality"
            value={defaultQuality}
            onChange={(e) => setDefaultQuality(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
          >
            <option value="480p">480p Data Saver</option>
            <option value="720p">720p HD</option>
            <option value="1080p">1080p Full HD</option>
            <option value="4K">4K Ultra HD (Sovereign Tier)</option>
          </select>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-[#faf8f5]"
        >
          {saved && <Check className="h-4 w-4 text-amber-300" />}
          {saved ? 'Preferences Saved' : 'Save Preferences'}
        </button>
      </form>
    </div>
  );
}
