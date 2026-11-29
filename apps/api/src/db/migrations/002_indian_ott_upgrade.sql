-- StreamSphere Migration 002: Indian OTT Upgrade & INR Pricing

ALTER TABLE content
  ADD COLUMN IF NOT EXISTS language VARCHAR(64) NOT NULL DEFAULT 'Hindi',
  ADD COLUMN IF NOT EXISTS industry VARCHAR(64) NOT NULL DEFAULT 'Bollywood';

CREATE INDEX IF NOT EXISTS idx_content_industry ON content(industry);
CREATE INDEX IF NOT EXISTS idx_content_language ON content(language);

ALTER TABLE payment_transactions
  ALTER COLUMN currency SET DEFAULT 'INR';

UPDATE payment_transactions SET currency = 'INR' WHERE currency = 'USD';

UPDATE subscription_plans
SET price_cents = 14900,
    name = 'StreamSphere Basic',
    description = 'Ad-free 720p HD streaming across Bollywood, South Indian, and Hollywood titles.'
WHERE code = 'basic';

UPDATE subscription_plans
SET price_cents = 29900,
    name = 'StreamSphere Standard',
    description = 'Full 1080p HD cinema quality on 2 concurrent devices with custom playlists.'
WHERE code = 'standard';

UPDATE subscription_plans
SET price_cents = 49900,
    name = 'StreamSphere Ultra 4K',
    description = '4K Ultra HD + HDR across 4 devices with early premiere access and VIP support.'
WHERE code = 'ultra';
