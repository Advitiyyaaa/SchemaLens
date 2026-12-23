import { expect, test } from '@playwright/test';

test.use({ channel: process.env.BROWSER_CHANNEL });

test('export both runners, check theme offsets and block malformed JSON', async ({ page, context }) => {
  await page.goto('http://127.0.0.1:4173/');
  await expect(page.locator('.status')).toHaveText('3 issues');
  for (const color of ['rgb(8, 8, 8)', 'rgb(255, 255, 255)']) {
    for (const selector of ['.importer', '.trigger', '.buttons .run']) {
      await expect(page.locator(selector).first()).toHaveCSS('box-shadow', color + ' 4px 4px 0px 0px');
    }
    if (color.includes('8,')) await page.getByTitle('Toggle color theme').click();
  }
  const button = page.getByRole('button',{name:'Generate tests'});
  await button.click();
  const code = page.getByLabel('Generated code');
  await expect(code).toHaveValue(/from 'vitest'/);
  await expect(page.locator('.summary')).toContainText('4 tests');
  if (process.env.CAPTURE) await page.screenshot({path:'screenshots/regression.png'});
  await page.getByRole('button',{name:'Jest',exact:true}).click();
  await page.getByRole('checkbox').check();
  await expect(code).toHaveValue(/@jest\/globals/);
  await expect(code).not.toHaveValue(/Maya/);
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.getByText('Copy code').click();
  await expect(page.getByText('Test code copied.')).toBeVisible();
  await page.setViewportSize({width:360,height:800});
  await expect.poll(() => page.getByRole('dialog', {name:'Generate regression tests'}).evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0);
  for (const [label, file] of [['Save response.json','response.json'],['Download test','response.test.cjs']]) {
    const download = page.waitForEvent('download');
    await page.getByText(label,{exact:true}).click();
    expect((await download).suggestedFilename()).toBe(file);
  }
  await page.keyboard.press('Escape');
  await page.locator('.editors input').first().setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{')});
  await expect(page.getByText('Response',{exact:true})).toBeVisible();
  await expect(button).toBeDisabled();
});
