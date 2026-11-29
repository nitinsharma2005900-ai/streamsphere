import { BookOpen, Monitor, Shield } from 'lucide-react';
import Link from 'next/link';

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-purple-400">Support Portal</span>
        <h1 className="mt-1 text-3xl font-black text-[#faf8f5]">Help Center</h1>
        <p className="mt-1 text-sm text-stone-400">Guides for playback troubleshooting, device limits, and account billing.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Link href="/devices" className="rounded-2xl border border-white/10 bg-[#14141f] p-6 hover:border-rose-500/40">
          <Monitor className="mb-3 h-6 w-6 text-rose-400" />
          <h2 className="font-bold text-[#faf8f5]">Concurrent Device Limit</h2>
          <p className="mt-2 text-sm text-stone-400">Revoke unused browsers or TVs from your account in one click.</p>
        </Link>
        <Link href="/billing" className="rounded-2xl border border-white/10 bg-[#14141f] p-6 hover:border-amber-500/40">
          <Shield className="mb-3 h-6 w-6 text-amber-400" />
          <h2 className="font-bold text-[#faf8f5]">Subscription &amp; Renewals</h2>
          <p className="mt-2 text-sm text-stone-400">Check entitlement expiration dates and download payment records.</p>
        </Link>
        <Link href="/faq" className="rounded-2xl border border-white/10 bg-[#14141f] p-6 hover:border-purple-500/40">
          <BookOpen className="mb-3 h-6 w-6 text-purple-400" />
          <h2 className="font-bold text-[#faf8f5]">Playback &amp; Quality FAQ</h2>
          <p className="mt-2 text-sm text-stone-400">Learn how adaptive 480p/720p/1080p streaming works.</p>
        </Link>
      </div>
    </div>
  );
}
