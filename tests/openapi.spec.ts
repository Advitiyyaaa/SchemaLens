import { test, expect } from '@playwright/test';

test.use({ channel: process.env.BROWSER_CHANNEL });
const url = 'http://127.0.0.1:4173/';

test('example menu supports keyboard, escape and outside clicks', async ({ page }) => {
  await page.goto(url);
  const trigger = page.getByRole('button', {name:'Load example'});
  await expect(page.locator('.status')).toHaveText('3 issues');
  await trigger.click();
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  if (process.env.CAPTURE) await page.screenshot({path:'screenshots/examples.png'});
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator('h1').click();
  await expect(trigger).toHaveAttribute('aria-expanded','false');
  await trigger.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('.status')).toHaveText('Valid');
});

test('select endpoints and variants offline, preserving the response', async ({ page, context }) => {
  await page.goto(url);
  await expect(page.locator('.status')).toHaveText('3 issues');
  await page.evaluate(async () => { await navigator.serviceWorker.ready });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.status')).toHaveText('3 issues');
  const response = page.locator('.cm-content').first();
  const original = await response.innerText();
  await page.getByRole('button',{name:'Import OpenAPI'}).click();
  await page.getByRole('button',{name:'Try sample'}).click();
  const apply = page.getByRole('button',{name:'Apply schema'});
  await expect(apply).toBeVisible();
  await page.getByRole('button',{name:/^Status,/}).click();
  await page.getByRole('menuitem',{name:'404'}).click();
  await apply.click();
  await expect(page.getByText('/message')).toBeVisible();
  expect(await response.innerText()).toBe(original);
  await page.locator('.contract').click();
  await page.getByRole('button',{name:/^Endpoint,/}).click();
  await expect(page.getByRole('menuitem',{name:'POST /orders'})).toBeVisible();
  if (process.env.CAPTURE) await page.screenshot({path:'screenshots/openapi.png'});
  await page.getByRole('menuitem',{name:'POST /orders'}).click();
  await expect(page.getByRole('button',{name:'Status, 201'})).toBeVisible();
  await page.setViewportSize({width:360,height:800});
  await page.getByRole('button',{name:/^Media type,/}).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.getByRole('menuitem',{name:'application/vnd.order+json'}).click();
  await apply.click();
  await expect(page.getByText('(root)',{exact:true})).toBeVisible();
  await expect(page.locator('.contract')).toContainText('application/vnd.order+json');
});

test('bad imports leave both editors intact and edited schemas require confirmation', async ({page}) => {
  await page.goto(url);
  await expect(page.locator('.status')).toHaveText('3 issues');
  await page.getByRole('button',{name:'Import OpenAPI'}).click();
  const input = page.getByLabel('OpenAPI file');
  await input.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{')});
  await expect(page.getByRole('alert')).toContainText('syntax');
  await expect(page.locator('.status')).toHaveText('3 issues');
  await input.setInputFiles('static/sample-api.yaml');
  const schema = page.locator('.cm-content').last();
  await schema.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.insertText('{}');
  page.once('dialog',dialog => dialog.dismiss());
  await page.getByRole('button',{name:'Apply schema'}).click();
  await expect(schema).toHaveText('{}');
  page.once('dialog',dialog => dialog.accept());
  await page.getByRole('button',{name:'Apply schema'}).click();
  await expect(page.locator('.status')).toHaveText('2 issues');
});
