import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { formatDuration, formatINR } from '../src/lib/api';

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts') || entry.name.endsWith('.css')) {
      results.push(full);
    }
  }
  return results;
}

describe('StreamSphere Frontend Quality & Palette Guard', () => {
  it('formats durations and INR currency accurately', () => {
    expect(formatDuration(3600)).toBe('1h 0m');
    expect(formatDuration(5400)).toBe('1h 30m');
    expect(formatDuration(900)).toBe('15m');
    expect(formatINR(14900)).toBe('₹149');
    expect(formatINR(29900)).toBe('₹299');
    expect(formatINR(49900)).toBe('₹499');
  });

  it('contains zero blue or green Tailwind utility classes across src/', () => {
    const srcDir = path.resolve(__dirname, '../src');
    const files = collectFiles(srcDir);
    const forbidden = /\b(?:bg|text|border|ring|from|to|via|fill|stroke)-(?:blue|sky|cyan|indigo|teal|emerald|green|lime)-\d{2,3}\b/;

    const violations: string[] = [];
    for (const f of files) {
      const content = fs.readFileSync(f, 'utf-8');
      const match = content.match(forbidden);
      if (match) {
        violations.push(`${path.relative(srcDir, f)}: ${match[0]}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
