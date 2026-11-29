import type { Metadata } from 'next';
import React from 'react';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'StreamSphere — Cinema, Series & Ultra 4K OTT Streaming',
  description:
    'StreamSphere delivers curated cinema, original series, personalized recommendations, and studio-grade media operations.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#09090d] text-[#faf8f5] antialiased selection:bg-rose-600 selection:text-white">
        <Providers>
          <Navbar />
          <main className="min-h-[75vh]">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
