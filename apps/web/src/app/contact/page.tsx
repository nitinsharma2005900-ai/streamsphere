'use client';

import { Check, Mail } from 'lucide-react';
import React, { useState } from 'react';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-12 sm:px-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <Mail className="h-7 w-7 text-rose-500" /> Contact StreamSphere Support
        </h1>
        <p className="mt-1 text-sm text-stone-400">Reach our media operations or subscription support teams.</p>
      </div>

      {sent && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <Check className="h-4 w-4" /> Your inquiry has been logged. Our support team will respond shortly.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-white/10 bg-[#14141f] p-6">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your Name"
          className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
        />
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe how we can help..."
          className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
        />
        <button
          type="submit"
          className="rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 px-6 py-2.5 text-sm font-bold text-[#faf8f5]"
        >
          Send Message
        </button>
      </form>
    </div>
  );
}
