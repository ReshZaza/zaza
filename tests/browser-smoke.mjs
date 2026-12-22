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

  await page.locator('[data-tab="instrumentation"]').click();
  assert.equal(await page.locator('[data-instrument]').count(), 6,
    'Six tagged instruments and control devices must be listed');
  await page.locator('[data-instrument="PT-101"]').click();
  assert.match(await page.locator('#instrumentDetailTag').textContent(), /PT-101/,
    'Selecting an instrument must show its tag detail');

  await page.locator('[data-tab="simulator"]').click();
  const grossBefore = Number((await page.locator('#powerOutput').textContent())?.replaceAll(',', ''));
  const netBefore = Number((await page.locator('#netPowerOutput').textContent())?.replaceAll(',', ''));
  const fuelBefore = Number((await page.locator('#fuelEnergyOutput').textContent())?.replaceAll(',', ''));
  const expectedFuel = 250 * (1 - 5 / 100) * (52 / 100) * 9.94;
  assert.equal(fuelBefore, Math.round(expectedFuel), 'Fuel chemical energy must use engine gas × methane fraction × LHV');
  assert.equal(grossBefore, Math.round(expectedFuel * .38), 'Gross power must equal fuel input × electrical efficiency');
  assert.equal(
    Number((await page.locator('#conversionLossOutput').textContent())?.replaceAll(',', '')),
    Math.round(expectedFuel * (1 - .38)),
    'Non-electric energy remainder must balance fuel input minus gross electricity'
  );

  await page.locator('#auxPowerInput').evaluate(el => {
    el.value = '60';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const grossAfter = Number((await page.locator('#powerOutput').textContent())?.replaceAll(',', ''));
  const netAfter = Number((await page.locator('#netPowerOutput').textContent())?.replaceAll(',', ''));
  assert.equal(grossAfter, grossBefore, 'Changing auxiliary demand must not change gross generation');
  assert.equal(netAfter, Math.max(0, grossAfter - 60), 'Net power must subtract the auxiliary electrical load');
  assert.ok(netAfter < netBefore, 'Net power must decrease when auxiliary consumption increases');

  // Exercise the zero-export case where auxiliary demand exceeds generation.
  await page.locator('#flowInput').evaluate(el => {
    el.value = '50'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#methaneInput').evaluate(el => {
    el.value = '30'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#efficiencyInput').evaluate(el => {
    el.value = '25'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#flareInput').evaluate(el => {
    el.value = '50'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#auxPowerInput').evaluate(el => {
    el.value = '150'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert.equal(await page.locator('#netPowerOutput').textContent(), '0',
    'Net export must clamp at zero when auxiliary demand exceeds generation');
  assert.match(await page.locator('#energyBalanceNote').textContent(), /สูงกว่ากำลังผลิตรวม/,
    'Energy balance note must expose auxiliary-demand deficit');

  await page.locator('[data-tab="instrumentation"]').click();
  await page.locator('[data-tab="simulator"]').click();
  await page.locator('#pressureInput').evaluate(el => {
    el.value = '10'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#gasTempInput').evaluate(el => {
    el.value = '43'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#condensateInput').evaluate(el => {
    el.value = '96'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#coolantTempInput').evaluate(el => {
    el.value = '105'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#flareInput').evaluate(el => {
    el.value = '25'; el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-tab="instrumentation"]').click();
  assert.match(await page.locator('#instrumentSystemState').textContent(), /CRITICAL/,
    'Critical instrument readings must raise the plant alarm state');
  assert.equal(await page.locator('#instrumentAlarmCount').textContent(), '5',
    'Low gas flow plus pressure, gas temperature, condensate level and coolant temperature must raise five alarms');
  assert.match(await page.locator('#alarmList').textContent(), /PT-101/);
  assert.match(await page.locator('#alarmList').textContent(), /FT-101/);
  assert.match(await page.locator('#alarmList').textContent(), /TT-101/);
  assert.match(await page.locator('#alarmList').textContent(), /LT-101/);
  assert.match(await page.locator('#alarmList').textContent(), /TT-201/);
  const valveCard=page.locator('[data-instrument="CV-101"]');
  assert.match(await valveCard.textContent(), /50\s*%/,
    'Control-valve feedback must follow the flare split setting');

  await page.locator('[data-tab="simulator"]').click();
  await page.locator('[data-action="reset-sim"]').click();
  assert.equal(await page.locator('#auxPowerInput').inputValue(), '35',
    'Reset must restore auxiliary demand default');
  assert.equal(await page.locator('#gasTempInput').inputValue(), '25',
    'Reset must restore gas-temperature simulation default');
  assert.equal(await page.locator('#condensateInput').inputValue(), '34',
    'Reset must restore condensate-level simulation default');
  assert.equal(await page.locator('#coolantTempInput').inputValue(), '88',
    'Reset must restore coolant-temperature simulation default');
  await page.locator('[data-tab="instrumentation"]').click();
  assert.equal(await page.locator('#instrumentAlarmCount').textContent(), '0',
    'Reset must clear all simulated instrument alarms');
  assert.match(await page.locator('#instrumentSystemState').textContent(), /ALL INSTRUMENTS NORMAL/,
    'All instruments must return to the normal state after reset');
  assert.ok(Number((await page.locator('#fuelEnergyOutput').textContent())?.replaceAll(',', '')) > 0,
    'Reset must restore a valid fuel-energy result');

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
