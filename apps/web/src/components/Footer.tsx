import Link from 'next/link';
import { Clapperboard } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-white/10 bg-[#09090d]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-rose-600 to-purple-600">
                <Clapperboard className="h-4 w-4 text-[#faf8f5]" />
              </span>
              <span className="text-lg font-extrabold text-[#faf8f5]">StreamSphere</span>
            </Link>
            <p className="text-sm leading-relaxed text-stone-400">
              Next-generation OTT streaming platform engineered for ultra-low-latency playback,
              curated cinema, and precision entitlement security.
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-400">Explore</h3>
            <ul className="space-y-2 text-sm text-stone-400">
              <li><Link href="/browse" className="hover:text-[#faf8f5]">Browse Home</Link></li>
              <li><Link href="/movies" className="hover:text-[#faf8f5]">Movies</Link></li>
              <li><Link href="/series" className="hover:text-[#faf8f5]">TV Shows</Link></li>
              <li><Link href="/trending" className="hover:text-[#faf8f5]">Trending Now</Link></li>
              <li><Link href="/categories" className="hover:text-[#faf8f5]">Categories</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-400">Account</h3>
            <ul className="space-y-2 text-sm text-stone-400">
              <li><Link href="/plans" className="hover:text-[#faf8f5]">Subscription Plans</Link></li>
              <li><Link href="/billing" className="hover:text-[#faf8f5]">Billing & Invoices</Link></li>
              <li><Link href="/continue-watching" className="hover:text-[#faf8f5]">Continue Watching</Link></li>
              <li><Link href="/history" className="hover:text-[#faf8f5]">Watch History</Link></li>
              <li><Link href="/devices" className="hover:text-[#faf8f5]">Device Management</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-400">Company & Legal</h3>
            <ul className="space-y-2 text-sm text-stone-400">
              <li><Link href="/about" className="hover:text-[#faf8f5]">About Us</Link></li>
              <li><Link href="/faq" className="hover:text-[#faf8f5]">FAQ</Link></li>
              <li><Link href="/help" className="hover:text-[#faf8f5]">Help Center</Link></li>
              <li><Link href="/contact" className="hover:text-[#faf8f5]">Contact Us</Link></li>
              <li><Link href="/privacy" className="hover:text-[#faf8f5]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#faf8f5]">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-stone-500 sm:flex-row">
          <p>© {new Date().getFullYear()} StreamSphere Entertainment. All rights reserved.</p>
          <p>Obsidian & Crimson Edition • Synthetic Test Media Platform</p>
        </div>
      </div>
    </footer>
  );
}
