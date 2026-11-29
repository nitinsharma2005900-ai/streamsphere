import fs from 'fs';
import path from 'path';

const INDUSTRY_THEMES: Record<string, { bg1: string; bg2: string; accent: string; gold: string }> = {
  Bollywood: { bg1: '#09090D', bg2: '#4C0519', accent: '#E11D48', gold: '#F59E0B' },
  'South Indian': { bg1: '#0B090D', bg2: '#3B0712', accent: '#F97316', gold: '#FBBF24' },
  Hollywood: { bg1: '#09090D', bg2: '#2E1065', accent: '#7C3AED', gold: '#F59E0B' },
  'Indian Web Series': { bg1: '#0D0910', bg2: '#4A044E', accent: '#E11D48', gold: '#A78BFA' },
  'Global Series': { bg1: '#09090D', bg2: '#1F122B', accent: '#A78BFA', gold: '#F59E0B' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface ArtworkInput {
  slug: string;
  title: string;
  type: string;
  year: number;
  rating: string;
  language: string;
  industry: string;
  director: string;
  imdb: number;
  idx: number;
}

export function ensureArtworkAssets(storageDir: string, items: ArtworkInput[], overwrite = false): void {
  const artworkDir = path.join(storageDir, 'artwork');
  fs.mkdirSync(artworkDir, { recursive: true });

  for (const item of items) {
    const theme = INDUSTRY_THEMES[item.industry] ?? INDUSTRY_THEMES.Bollywood;
    const posterPath = path.join(artworkDir, `${item.slug}-poster.svg`);
    const backdropPath = path.join(artworkDir, `${item.slug}-backdrop.svg`);

    if (overwrite || !fs.existsSync(posterPath)) {
      const words = item.title.split(' ');
      const mid = Math.ceil(words.length / 2);
      const line1 = escapeXml(words.slice(0, mid).join(' '));
      const line2 = escapeXml(words.slice(mid).join(' '));
      const splitOffset = 180 + (item.idx % 5) * 28;

      const posterSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bg1}"/>
      <stop offset="50%" stop-color="${theme.bg2}"/>
      <stop offset="100%" stop-color="#09090D"/>
    </linearGradient>
    <radialGradient id="spot" cx="55%" cy="34%" r="52%">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.65"/>
      <stop offset="50%" stop-color="${theme.gold}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#09090D" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="vignette" x1="0%" y1="35%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#09090D" stop-opacity="0"/>
      <stop offset="65%" stop-color="#09090D" stop-opacity="0.82"/>
      <stop offset="100%" stop-color="#09090D" stop-opacity="0.98"/>
    </linearGradient>
  </defs>
  <rect width="600" height="900" fill="url(#bg)"/>
  <rect width="600" height="900" fill="url(#spot)"/>
  <!-- Theatrical silhouette & lens flare -->
  <polygon points="0,900 ${splitOffset},310 600,900" fill="#09090D" fill-opacity="0.38"/>
  <circle cx="300" cy="330" r="165" fill="none" stroke="${theme.gold}" stroke-opacity="0.25" stroke-width="1.5"/>
  <line x1="60" y1="330" x2="540" y2="330" stroke="${theme.accent}" stroke-opacity="0.35" stroke-width="1"/>
  <rect width="600" height="900" fill="url(#vignette)"/>
  <!-- Top Theatrical Header -->
  <rect x="40" y="38" width="160" height="28" rx="6" fill="${theme.accent}" fill-opacity="0.9"/>
  <text x="120" y="57" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="800" letter-spacing="1.6" fill="#FAF8F5" text-anchor="middle">${escapeXml(item.industry.toUpperCase())}</text>
  <text x="560" y="57" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="800" fill="${theme.gold}" text-anchor="end">★ ${item.imdb.toFixed(1)}</text>
  <!-- Title Typography -->
  <text x="40" y="655" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="3" fill="${theme.gold}">A FILM BY ${escapeXml(item.director.toUpperCase())}</text>
  <text x="40" y="715" font-family="system-ui, -apple-system, sans-serif" font-size="44" font-weight="900" fill="#FAF8F5">${line1}</text>
  <text x="40" y="768" font-family="system-ui, -apple-system, sans-serif" font-size="42" font-weight="900" fill="${theme.gold}">${line2}</text>
  <line x1="40" y1="795" x2="560" y2="795" stroke="#FAF8F5" stroke-opacity="0.16" stroke-width="1"/>
  <text x="40" y="832" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="700" letter-spacing="1.8" fill="#D6D3CD">${item.year}  •  ${escapeXml(item.language.toUpperCase())}  •  ${escapeXml(item.rating)}</text>
  <text x="40" y="862" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" letter-spacing="2.5" fill="${theme.accent}">STREAMSPHERE PREMIERE</text>
</svg>`;
      fs.writeFileSync(posterPath, posterSvg, 'utf-8');
    }

    if (overwrite || !fs.existsSync(backdropPath)) {
      const backdropSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="bbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#09090D"/>
      <stop offset="50%" stop-color="${theme.bg2}"/>
      <stop offset="100%" stop-color="${theme.bg1}"/>
    </linearGradient>
    <radialGradient id="borb" cx="72%" cy="38%" r="54%">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.62"/>
      <stop offset="50%" stop-color="${theme.gold}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#09090D" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bbg)"/>
  <rect width="1280" height="720" fill="url(#borb)"/>
  <polygon points="500,720 920,140 1280,720" fill="#09090D" fill-opacity="0.35"/>
  <circle cx="920" cy="270" r="220" fill="none" stroke="${theme.gold}" stroke-opacity="0.22" stroke-width="2"/>
  <circle cx="920" cy="270" r="145" fill="none" stroke="${theme.accent}" stroke-opacity="0.4" stroke-width="1.5"/>
  <text x="90" y="610" font-family="system-ui, -apple-system, sans-serif" font-size="68" font-weight="900" fill="#FAF8F5" fill-opacity="0.14">${escapeXml(item.title.toUpperCase())}</text>
</svg>`;
      fs.writeFileSync(backdropPath, backdropSvg, 'utf-8');
    }
  }
}
