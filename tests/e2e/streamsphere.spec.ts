import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = [
  '/',
  '/browse',
  '/movies',
  '/series',
  '/trending',
  '/categories',
  '/search?q=Dhurandhar',
  '/plans',
  '/about',
  '/faq',
  '/help',
  '/contact',
  '/privacy',
  '/terms',
  '/login',
  '/register',
];

test.describe('StreamSphere Full-Stack E2E Verification', () => {
  test('all public routes render cleanly without console or page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    for (const route of PUBLIC_ROUTES) {
      const res = await page.goto(route, { waitUntil: 'networkidle' });
      expect(res?.status(), `Route ${route} returned non-200`).toBeLessThan(400);
    }

    // Verify all poster & hero images on Landing, Browse, and Title Detail load with naturalWidth > 0
    for (const imgRoute of ['/', '/browse', '/title/dhurandhar']) {
      await page.goto(imgRoute, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      const brokenImages = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img'));
        return imgs
          .filter((img) => {
            const rect = img.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && (!img.complete || img.naturalWidth === 0);
          })
          .map((img) => img.src);
      });
      expect(brokenImages, `Broken images on ${imgRoute}`).toEqual([]);
    }

    expect(errors).toEqual([]);
  });

  test('viewer can sign in, browse title, stream video, and manage playlists', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#login-email', 'viewer@streamsphere.local');
    await page.fill('#login-password', 'StreamSphere#2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/browse');

    await page.goto('/plans', { waitUntil: 'networkidle' });
    await expect(page.locator('text=₹149')).toBeVisible();
    await expect(page.locator('text=₹299')).toBeVisible();
    await expect(page.locator('text=₹499')).toBeVisible();

    await page.goto('/title/dhurandhar', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Dhurandhar');
    await page.click('button:has-text("Watch Trailer")');
    await expect(page.locator('text=Official Preview')).toBeVisible();
    await page.click('button[aria-label="Close trailer modal"]');

    await page.click('a:has-text("Watch Now")');
    await page.waitForURL('**/watch/**');
    const video = page.locator('video');
    await expect(video).toBeVisible({ timeout: 15000 });
    const src = await video.getAttribute('src');
    expect(src).toContain('/cdn/streams/streamsphere-sample.mp4?token=');

    await page.goto('/my-list', { waitUntil: 'networkidle' });
    await page.fill('input[placeholder="New playlist name..."]', 'Playwright E2E List');
    await page.click('button:has-text("Create List")');
    await expect(page.locator('h2:has-text("Playwright E2E List")').first()).toBeVisible();
  });

  test('admin can access Studio analytics, users, content, audit, and system health', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#login-email', 'admin@streamsphere.local');
    await page.fill('#login-password', 'StreamSphere#2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/admin');

    await expect(page.locator('h1')).toContainText('Administrator Studio');
    await expect(page.locator('text=Revenue (INR)')).toBeVisible();

    await page.click('aside a:has-text("Content Management")');
    await page.waitForURL('**/admin/content');
    await expect(page.locator('td:has-text("Dhurandhar")')).toBeVisible();

    await page.click('aside a:has-text("Users & Permissions")');
    await page.waitForURL('**/admin/users');
    await expect(page.locator('td:has-text("viewer@streamsphere.local")')).toBeVisible();

    await page.click('aside a:has-text("Audit & Security")');
    await page.waitForURL('**/admin/audit');
    await expect(page.locator('h1')).toContainText('Security Monitoring & Audit Logs');

    await page.click('aside a:has-text("System & Settings")');
    await page.waitForURL('**/admin/system');
    await expect(page.locator('h2:has-text("Platform Settings")')).toBeVisible();
  });

  test('content_editor, media_ops, and subscription_support redirect to dedicated role dashboards and sub-routes', async ({ page }) => {
    // Content Editor -> /editor
    await page.goto('/login');
    await page.fill('#login-email', 'editor@streamsphere.local');
    await page.fill('#login-password', 'StreamSphere#2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/editor');
    await expect(page.locator('h1')).toContainText('Content Editor Studio');
    await page.click('aside a:has-text("Categories & Genres")');
    await page.waitForURL('**/editor/categories');
    await expect(page.locator('h3:has-text("Bollywood")')).toBeVisible();
    await page.click('aside a:has-text("Catalog CRUD")');
    await page.waitForURL('**/editor/catalog');
    await expect(page.locator('td:has-text("Dhurandhar")')).toBeVisible();

    // Media Ops -> /media-ops
    await page.goto('/login');
    await page.fill('#login-email', 'mediaops@streamsphere.local');
    await page.fill('#login-password', 'StreamSphere#2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/media-ops');
    await expect(page.locator('h1')).toContainText('Media Operations Console');
    await page.click('aside a:has-text("Transcode Jobs")');
    await page.waitForURL('**/media-ops/jobs');
    await expect(page.locator('h1')).toContainText('Transcoding Jobs & Processing Queues');
    await page.click('aside a:has-text("Monitoring & Incidents")');
    await page.waitForURL('**/media-ops/incidents');
    await expect(page.locator('h1')).toContainText('Storage, CDN & Incident Monitoring');

    // Subscription Support -> /support
    await page.goto('/login');
    await page.fill('#login-email', 'support@streamsphere.local');
    await page.fill('#login-password', 'StreamSphere#2026');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/support');
    await expect(page.locator('h1')).toContainText('Subscription Support Desk');
    await page.click('aside a:has-text("Tickets & Devices")');
    await page.waitForURL('**/support/tickets');
    await expect(page.locator('text=Unable to stream after plan expiry')).toBeVisible();
    await page.click('aside a:has-text("Payments & Refunds")');
    await page.waitForURL('**/support/billing');
    await expect(page.locator('h1')).toContainText('Payment History & Sandbox Refunds');
  });
});
