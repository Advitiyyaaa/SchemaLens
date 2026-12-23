import { test, expect } from '@playwright/test';

test.use({ channel: process.env.BROWSER_CHANNEL, viewport: { width: 1366, height: 880 } });

test('debug a response, import JSON and reload offline', async ({ page, context }) => {
  await page.goto('http://127.0.0.1:4173/');
  const status = page.locator('.status');
  await expect(status).toHaveText('3 issues');
  await page.evaluate(() => document.fonts.ready.then(() => true));
  if (process.env.CAPTURE) await page.screenshot({ path: 'screenshots/desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  if (process.env.CAPTURE) await page.screenshot({ path: 'screenshots/mobile.png', fullPage: true });
  await page.getByText('/profile/age').click();
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('-2');
  const menu = page.getByRole('button', { name: 'Load example' });
  await menu.click();
  await page.getByRole('menuitem', {name: 'Valid user'}).click();
  await expect(status).toHaveText('Valid');
  await menu.click();
  await page.getByRole('menuitem', {name: 'Order items'}).click();
  await expect(page.getByText('/1/count')).toBeVisible();
  await page.getByRole('button', {name:'Guide',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.app')).toHaveClass(/light/);
  await page.getByTitle('Toggle color theme').click();
  await page.locator('input[type=file]').first().setInputFiles({
    name: 'items.json', mimeType: 'application/json', buffer: Buffer.from('[{"sku":"A","count":3}]')
  });
  await expect(status).toHaveText('Valid');
  await page.getByTitle('Format API response').click();
  await expect(page.locator('.cm-content').first().locator('.cm-line')).toHaveCount(6);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByTitle('Copy API response').click();
  await expect(page.locator('.lucide-check').first()).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByTitle('Download API response').click();
  expect((await download).suggestedFilename()).toBe('response.json');
  await page.locator('input[type=file]').last().setInputFiles({
    name: 'schema.json', mimeType: 'application/json', buffer: Buffer.from('{')
  });
  await page.keyboard.press('Control+Enter');
  await expect(page.locator('.row code')).toHaveText('Schema');
  await page.getByTitle('Format JSON Schema').click();
  await expect(page.getByRole('alert')).toContainText('Fix the JSON');
  await page.evaluate(async () => { await navigator.serviceWorker.ready });
  await context.setOffline(true);
  // Chromium may block requests while leaving navigator.onLine true.
  const session = await context.newCDPSession(page);
  await session.send('Network.overrideNetworkState', {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
  });
  await page.reload();
  await expect(page.locator('.privacy')).toHaveText('Offline');
  await expect(status).toHaveText('3 issues');
  await expect(page.locator('.app')).not.toHaveClass(/light/);
  if (process.env.CAPTURE) {
    await page.setViewportSize({ width: 1366, height: 880 });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({ path: 'screenshots/dark.png', fullPage: true });
  }
  await menu.click();
  await page.getByRole('menuitem', {name: 'Valid user'}).click();
  await expect(status).toHaveText('Valid');
});
