import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const dir = join(import.meta.dirname, '../../build/handbook');
const executablePath = process.env.CHROME_PATH || [
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', chromium.executablePath(),
].find(file => existsSync(file));

test('reader can search, open a symbol, inspect its source and navigate on mobile', {
  skip: !executablePath && 'Set CHROME_PATH to a Chromium executable.',
}, async t => {
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(15000);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    await route.fulfill({ path: join(dir, url.pathname === '/' ? 'index.html' : url.pathname) });
  });
  await page.goto('http://localhost/');
  await page.waitForSelector('.hero');
  const locale = JSON.parse(readFileSync(join(dir, 'locale.json')));
  assert.equal(await page.locator('html').getAttribute('dir'), locale.dir);
  assert.equal(await page.locator('pre').first().getAttribute('dir'), 'ltr');
  await page.keyboard.press('Control+k');
  await page.fill('#query', 'templateToSpl');
  await page.waitForSelector('#results a');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#templatetospl');
  assert.equal(new URL(page.url()).hash, '#/room-kit/templatetospl');
  await page.locator('#templatetospl ~ p a[href^="source.html"]').first().click();
  await page.waitForSelector('.selected');
  assert.match(await page.locator('.selected').innerText(), /function templateToSpl/);
  await page.goBack();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#menu');
  await page.click('[data-page=start]');
  await page.waitForSelector('.hero');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.click('#theme');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  if (locale.tag === 'ar') {
    await page.click('#search');
    await page.fill('#query', 'البدء');
    await page.waitForSelector('#results a');
    assert.match(await page.locator('#results a').first().innerText(), /البدء/);
  }
  assert.deepEqual(errors, []);
});
