'use client';

import { ChevronDown, HelpCircle } from 'lucide-react';
import React, { useState } from 'react';

const FAQS = [
  {
    q: 'How does StreamSphere enforce subscription tiers and concurrent devices?',
    a: 'Every playback request is authorized server-side inside a PostgreSQL transaction. Your active entitlement determines maximum resolution (720p, 1080p, or 4K) and concurrent active device sessions.',
  },
  {
    q: 'Can expired subscribers replay old video links?',
    a: 'No. Every video stream request validates a short-lived signed playback token, an active playback session, and an active PostgreSQL entitlement. Expired or canceled accounts are blocked immediately.',
  },
  {
    q: 'How does Continue Watching sync across devices?',
    a: 'The StreamSphere player periodically syncs your exact timestamp and completion percentage to the backend API so you can resume seamlessly from any registered device.',
  },
  {
    q: 'Can I cancel or switch plans anytime?',
    a: 'Yes. Visit the Billing page to cancel immediately or switch between Essential, Cinema, and Sovereign 4K tiers.',
  },
];

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <HelpCircle className="h-7 w-7 text-amber-400" /> Frequently Asked Questions
        </h1>
        <p className="mt-1 text-sm text-stone-400">Answers on streaming quality, billing, and security.</p>
      </div>

      <div className="space-y-3">
        {FAQS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.q} className="rounded-2xl border border-white/10 bg-[#14141f]">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : idx)}
                className="flex w-full items-center justify-between p-5 text-left font-bold text-[#faf8f5]"
              >
                <span>{item.q}</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180 text-rose-400' : ''}`} />
              </button>
              {open && <div className="border-t border-white/10 px-5 py-4 text-sm text-stone-300">{item.a}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
