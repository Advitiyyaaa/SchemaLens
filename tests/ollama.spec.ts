import { test, expect } from '@playwright/test';

test.use({ channel: process.env.BROWSER_CHANNEL, serviceWorkers: 'block' });
const url = 'http://127.0.0.1:4173/';
const api = 'http://127.0.0.1:11434/api/';

test('generation requires a click and excludes both documents', async ({ page }) => {
  const calls: string[] = [];
  await page.route(api + '**', async route => {
    const req = route.request();
    calls.push(req.url());
    if (req.url().endsWith('tags')) {
      return route.fulfill({ json: { models: [
        { name: 'cloud-only', size: 1 }, { name: 'remote', remote_host: 'example', size: 1 },
        { name: 'demo', size: 123 }
      ] } });
    }
    const payload = req.postDataJSON();
    expect(payload.prompt).toBe('Expected integer, received string.');
    expect(req.postData()).not.toMatch(/Maya|1042|profile|\/id|example.com/);
    expect(payload.model).toBe('demo');
    await route.fulfill({ json: { response: '<b>Use a number.</b>', done: true } });
  });
  await page.goto(url);
  const open = page.getByRole('button', { name: 'Explain /id' });
  await expect(open).toBeVisible();
  expect(calls).toEqual([]);
  await open.click();
  await expect(page.locator('.model-name')).toHaveText('demo');
  await expect(page.getByRole('button',{name:/^Local model,/})).toHaveCount(0);
  expect(calls).toEqual([api + 'tags']);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.locator('.answer')).toHaveText('<b>Use a number.</b>');
  await expect(page.locator('.status')).toHaveText('3 issues');
  await page.getByRole('button', { name: 'Load example' }).click();
  await page.getByRole('menuitem', {name: 'Valid user'}).click();
  await expect(page.locator('.answer')).toHaveCount(0);
});

test('recover from an unavailable service, cancel and switch examples', async ({ page }) => {
  await page.route(api + 'tags', route => route.abort());
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(url);
  await page.getByRole('button', { name: 'Explain /email' }).click();
  await expect(page.getByRole('alert')).toContainText('Cannot reach');
  await page.route(api + 'tags', route => route.fulfill({ json: { models: [] } }));
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('alert')).toContainText('No local models');
  await page.route(api + 'tags', route => route.fulfill({ json: { models: [{ name: 'demo', size: 1 }] } }));
  await page.getByRole('button', { name: 'Retry' }).click();
  await page.route(api + 'generate', async route => {
    await new Promise(resolve => setTimeout(resolve, 800));
    await route.fulfill({ json: { done: true, response: 'stale' } });
  });
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.getByText('Generating…')).toBeVisible();
  await page.getByText('Cancel').click();
  await expect(page.getByText('Generating…')).toHaveCount(0);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await page.getByRole('button', { name: 'Load example' }).click();
  await page.getByRole('menuitem', {name: 'Order items'}).click();
  await expect(page.getByText('/1/count')).toBeVisible();
  await expect(page.locator('.answer')).toHaveCount(0);
});

test('local Ollama smoke test', async ({ page }) => {
  test.skip(!process.env.LIVE_OLLAMA);
  test.setTimeout(110000);
  await page.goto(url);
  await page.getByRole('button', { name: 'Explain /id' }).click();
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(page.locator('.answer')).toBeVisible({ timeout: 95000 });
  console.log(await page.locator('.answer').innerText());
  if (process.env.CAPTURE) await page.screenshot({ path: 'screenshots/ollama.png', fullPage: true });
});
