import { expect, test } from '@playwright/test';
test.use({ channel:process.env.BROWSER_CHANNEL, viewport:{width:1366,height:900} });
const url = 'http://127.0.0.1:4173/';
test('compare, filter, swap and preserve both workspaces', async ({page})=>{
  await page.goto(url);
  const btn = (name:string) => page.getByRole('button',{name,exact:true});
  await expect(page.locator('.status')).toHaveText('3 issues');
  await btn('Compare').click();
  await expect(btn('Breaking 2')).toBeVisible();
  if (process.env.CAPTURE) await page.screenshot({path:'screenshots/compare.png',fullPage:true});
  await btn('Breaking 2').click();
  await expect(page.locator('.diff')).toHaveCount(2);
  await btn('Swap').click();
  await expect(page.getByText('Required guarantee lost')).toBeVisible();
  await btn('Responses').click();
  await expect(page.getByText('Missing from sample')).toBeVisible();
  await btn('Use validator for Previous').click();
  await expect(page.getByRole('textbox',{name:'Previous response',exact:true})).toContainText('profile');
  await btn('Validator').click();
  await expect(page.locator('.status')).toHaveText('3 issues');
  await btn('Compare').click();
  await expect(page.locator('main:visible .cm-content').first()).toContainText('profile');
  await page.setViewportSize({width:360,height:810});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
  await expect(page.locator('.diff').first()).toBeVisible();
  if(process.env.CAPTURE) await page.screenshot({path:'screenshots/compare-mobile.png',fullPage:true});
});

test('offline OpenAPI selection for both sides',async({page,context})=>{
  await page.goto(url);
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await context.setOffline(true);
  await page.reload();
  const btn = (name:string) => page.getByRole('button',{name,exact:true});
  await btn('Compare').click();
  for (const side of ['Previous','Current']) {
    await btn('OpenAPI for '+side).click();
    await btn('Try sample').click();
    if (side==='Current') {
      await btn('Status, 200').click();
      await page.getByRole('menuitem',{name:'404'}).click();
    }
    await btn('Apply schema').click();
    await expect(page.locator('.side small')).toHaveCount(side==='Previous'?1:2);
  }
  await expect(page.locator('.diff').filter({hasText:'/email'})).toContainText('Breaking');
});

test('model selection and editor focus styling across themes', async ({page})=>{
  await page.route('http://127.0.0.1:11434/api/tags',r=>r.fulfill({json:{models:[{name:'alpha',size:1},{name:'beta',size:1}]}}));
  await page.goto(url);
  const editor = page.locator('.editor').first();
  await editor.locator('.cm-content').click();
  await expect(editor).toHaveCSS('box-shadow','none');
  await expect(editor.locator('.cm-content')).toHaveCSS('outline-style','none');
  await expect(page.locator('.buttons .run')).toHaveCSS('border-top-color','rgb(8, 8, 8)');
  await page.getByTitle('Toggle color theme').click();
  await expect(page.locator('.buttons .run')).toHaveCSS('border-top-color','rgb(255, 255, 255)');
  await page.getByRole('button',{name:'Explain /id'}).click();
  await page.getByRole('button',{name:'Local model, alpha'}).click();
  const menu = page.getByRole('menu',{name:'Local model'});
  await expect(menu).toHaveCSS('box-shadow','none');
  await expect(menu).toHaveCSS('width','210px');
  if(process.env.CAPTURE) await page.screenshot({path:'screenshots/model-menu.png'});
  await page.getByRole('menuitem',{name:'beta'}).click();
  await expect(page.getByRole('button',{name:'Local model, beta'})).toBeVisible();
});
