import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist'
  ]
});

const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 1
});

const runtimeErrors = [];
const portWarnings = [];
let portAuditMessage = '';

page.on('pageerror', error => runtimeErrors.push('PAGE: ' + error.message));
page.on('console', message => {
  const line = message.text();
  if (line.startsWith('PIPE PORT OUTSIDE EQUIPMENT BOUNDS')) portWarnings.push(line);
  if (line.startsWith('EQUIPMENT PORT BOUNDS')) portAuditMessage = line;
  if (message.type() === 'error' && !line.includes('Failed to load resource')) runtimeErrors.push('CONSOLE: ' + line);
});

try {
  const response = await page.goto('http://127.0.0.1:4173/index.html', {
    waitUntil: 'domcontentloaded',
    timeout: 60000
  });
  assert.equal(response?.status(), 200, 'Landing page must return HTTP 200');

  await page.waitForSelector('#scene canvas', { timeout: 60000 });
  await page.waitForFunction(() => {
    const loading = document.querySelector('#loading');
    return loading && loading.classList.contains('hidden');
  }, null, { timeout: 60000 });
  await page.waitForTimeout(2500);

  const canvas = await page.locator('#scene canvas').boundingBox();
  assert.ok(canvas && canvas.width > 300 && canvas.height > 250,
    '3D canvas must have a usable viewport size');

  assert.ok(portAuditMessage, 'Runtime equipment-port bounds audit must execute');
  assert.deepEqual(portWarnings, [], 'No pipe endpoint may be outside its host equipment bounds');

  const grossBefore = Number((await page.locator('#powerOutput').textContent())?.replaceAll(',', ''));
  const netBefore = Number((await page.locator('#netPowerOutput').textContent())?.replaceAll(',', ''));
  await page.locator('#auxPowerInput').evaluate(el => {
    el.value = '60';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const grossAfter = Number((await page.locator('#powerOutput').textContent())?.replaceAll(',', ''));
  const netAfter = Number((await page.locator('#netPowerOutput').textContent())?.replaceAll(',', ''));
  assert.equal(grossAfter, grossBefore, 'Changing auxiliary demand must not change gross generation');
  assert.equal(netAfter, Math.max(0, grossAfter - 60), 'Net power must subtract the auxiliary electrical load');
  assert.ok(netAfter < netBefore, 'Net power must decrease when auxiliary consumption increases');

  await page.locator('[data-action="tour"]').first().click();
  await page.waitForFunction(() => {
    const card = document.querySelector('#process-tour-card');
    return card && !card.classList.contains('hidden');
  }, { timeout: 10000 });

  const toggle = page.locator('[data-tour-toggle]');
  await toggle.click();
  await page.waitForFunction(() =>
    document.querySelector('#process-tour-card')?.classList.contains('is-collapsed')
  );
  await page.waitForTimeout(7900);
  assert.ok(await page.locator('#process-tour-card').evaluate(el =>
    el.classList.contains('is-collapsed')
  ), 'Tour card must remain folded while the tour advances');

  await toggle.click();
  await page.waitForFunction(() =>
    !document.querySelector('#process-tour-card')?.classList.contains('is-collapsed')
  );
  assert.ok((await page.locator('#tourMachineName').textContent())?.trim().length > 0,
    'Expanded tour card must show the active equipment name');

  assert.deepEqual(runtimeErrors, [], 'No browser runtime errors are allowed');

  console.log('BROWSER SMOKE PASSED');
  console.log('Canvas: ' + Math.round(canvas.width) + 'x' + Math.round(canvas.height));
  console.log(portAuditMessage);
  console.log('Simulator: gross/net power and adjustable auxiliary load');
  console.log('Tour panel: fold, keep state during step changes, and unfold');
} finally {
  await browser.close();
}
