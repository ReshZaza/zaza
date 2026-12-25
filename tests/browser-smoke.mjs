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
  const response = await page.goto('http://127.0.0.1:4173/experience.html', {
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
  assert.ok(canvas.width > 1200,
    '3D canvas should occupy the main screen width while the inspector drawer is closed');
  await page.setViewportSize({width:1280,height:720});
  await page.waitForTimeout(150);
  const resizedCanvas=await page.locator('#scene canvas').boundingBox();
  const resizedScene=await page.locator('#scene').boundingBox();
  assert.ok(resizedCanvas&&resizedScene&&Math.abs(resizedCanvas.width-resizedScene.width)<=1&&Math.abs(resizedCanvas.height-resizedScene.height)<=1,
    '3D canvas must track the scene container after the browser viewport resizes');
  await page.setViewportSize({width:1440,height:960});
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'),'true',
    'Inspector drawer must start closed so the 3D model gets the full work area');
  await page.locator('[data-action="panel"]').click();
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'),'false',
    'Header information action must open the inspector drawer');
  assert.equal(await page.locator('[data-action="panel"]').getAttribute('aria-expanded'),'true',
    'Inspector toggle must expose its expanded state to assistive technology');
  assert.equal(await page.locator('#panelScrim').getAttribute('aria-hidden'),'false',
    'Opening the inspector must show an accessible scene backdrop');
  assert.equal(await page.locator('#infoPanel').evaluate(node=>node.inert),false,
    'Opening the inspector must make its controls available to keyboard and assistive technology');
  await page.waitForFunction(()=>document.activeElement?.id==='panelCloseButton',
    null,{timeout:3000});
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'panelCloseButton',
    'Opening the inspector from the toolbar must move focus into the panel');
  await page.locator('#panelScrim').click({position:{x:80,y:400}});
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'),'true',
    'Clicking outside the inspector on the scene backdrop must close the panel');
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-action')),'panel',
    'Closing the inspector from its backdrop must return focus to the toolbar toggle');
  await page.locator('[data-action="panel"]').click();
  await page.locator('#panelCloseButton').click();
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'),'true',
    'Panel close button must close the drawer');
  assert.ok(await page.locator('[data-action="fullscreen"]').count()===1,
    'A dedicated full-screen action must be present in the main toolbar');

  assert.ok(portAuditMessage, 'Runtime equipment-port bounds audit must execute');
  assert.deepEqual(portWarnings, [], 'No pipe endpoint may be outside its host equipment bounds');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.engineeringAudit),'passed',
    '3D equipment references, P&ID tags and Line List IDs must pass the cross-reference audit');
  assert.equal(await page.locator('#lineListTable [data-line-row]').count(),9,
    'The engineering audit must cover all nine declared Line IDs');
  assert.equal(await page.locator('#actualPowerOutput').textContent(),'0',
    'Actual generation must remain zero while the training engine is STOPPED');
  assert.equal(await page.locator('#actualNetPowerOutput').textContent(),'0',
    'Actual net export must remain zero while the training engine is STOPPED');
  assert.equal(await page.locator('#balanceActualEngineGas').textContent(),'0',
    'Actual gas to the engine must remain zero while the training engine is STOPPED');
  assert.equal(await page.locator('#balanceActualFlareGas').textContent(),'250',
    'The training scenario must route collected gas to the flare while the engine is STOPPED');

  await page.locator('[data-action="panel"]').click();
  const inspectorTabAnimation=await page.locator('[data-tab="instrumentation"]').evaluate(el=>{
    el.click();return getComputedStyle(document.querySelector('#tab-instrumentation')).animationName;
  });
  assert.equal(inspectorTabAnimation, 'uiViewEnter',
    'Switching inspector tabs must animate the new panel content');
  await page.emulateMedia({reducedMotion:'reduce'});
  const reducedMotionAnimation=await page.locator('[data-tab="simulator"]').evaluate(el=>{
    el.click();return getComputedStyle(document.querySelector('#tab-simulator')).animationName;
  });
  assert.equal(reducedMotionAnimation, 'none',
    'Interface transitions must respect the operating-system reduced-motion preference');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('[data-tab="instrumentation"]').evaluate(el=>el.click());
  assert.equal(await page.locator('[data-instrument]').count(), 6,
    'Six tagged instruments and control devices must be listed');
  await page.locator('[data-instrument="PT-101"]').click();
  assert.match(await page.locator('#instrumentDetailTag').textContent(), /PT-101/,
    'Selecting an instrument must show its tag detail');

  const setRange = async (selector, value) => {
    await page.locator(selector).evaluate((el, next) => {
      el.value = String(next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  };
  const ptStatus = page.locator('[data-instrument="PT-101"] .instrument-card-status');
  await setRange('#pressureInput', 2.0);
  assert.equal(await ptStatus.textContent(), 'NORMAL', 'The low normal boundary must not alarm');
  await setRange('#pressureInput', 1.9);
  assert.equal(await ptStatus.textContent(), 'LO', 'Pressure below the low boundary must raise LO');
  await setRange('#pressureInput', 1.2);
  assert.equal(await ptStatus.textContent(), 'LOLO', 'Pressure at the low-low boundary must raise LOLO');
  await setRange('#pressureInput', 8.0);
  assert.equal(await ptStatus.textContent(), 'NORMAL', 'The high normal boundary must not alarm');
  await setRange('#pressureInput', 8.1);
  assert.equal(await ptStatus.textContent(), 'HI', 'Pressure above the high boundary must raise HI');
  await setRange('#pressureInput', 12.0);
  assert.equal(await ptStatus.textContent(), 'HH', 'Pressure at the high-high boundary must raise HH');
  await setRange('#pressureInput', 4.5);
  assert.match(await page.locator('#enginePermissiveSummary').textContent(), /6\/6 READY/,
    'All six start permissives must pass at the nominal simulation values');

  await page.locator('#engineStartButton').click();
  assert.equal(await page.locator('#engineControlState').textContent(), 'STARTING',
    'A permitted start command must enter the STARTING state');
  try {
    await page.waitForFunction(() => document.querySelector('#engineControlState')?.dataset.state === 'running',
      null, { timeout: 15000 });
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      state: document.querySelector('#engineControlState')?.dataset.state,
      sequenceIndex: document.querySelector('#engineControlState')?.dataset.sequenceIndex,
      sequenceElapsed: document.querySelector('#engineControlState')?.dataset.sequenceElapsed,
      permissives: document.querySelector('#enginePermissiveSummary')?.textContent,
      rows: [...document.querySelectorAll('.engine-permissive-row')].map(row => ({
        tag: row.querySelector('.engine-permissive-tag')?.textContent,
        value: row.querySelector('.engine-permissive-value')?.textContent,
        ready: row.dataset.ready
      })),
      message: document.querySelector('#engineControlMessage')?.textContent,
      step: document.querySelector('#engineSequenceStatus')?.textContent,
      fps: document.querySelector('#fps')?.textContent
    }));
    throw new Error('Engine start sequence diagnostic: '+JSON.stringify(diagnostic)+'; '+error.message);
  }
  assert.ok(Number(await page.locator('#actualPowerOutput').textContent())>0,
    'Actual gross generation must become positive only after the engine reaches RUNNING');
  assert.equal(await page.locator('#actualPowerOutput').textContent(),await page.locator('#powerOutput').textContent(),
    'Actual gross generation must match the potential estimate while the training engine is RUNNING');
  assert.equal(await page.locator('#balanceActualEngineGas').textContent(),'238',
    'Actual gas to the engine must follow the configured split while RUNNING');
  assert.equal(await page.locator('#balanceActualFlareGas').textContent(),'13',
    'Actual gas to Flare must follow the configured split while RUNNING');
  assert.match(await page.locator('#pidEngineGas').textContent(),/238/,
    'P&ID engine branch must continue showing the configured potential split');
  await setRange('#coolantTempInput', 105);
  assert.equal(await page.locator('#engineControlState').textContent(), 'TRIPPED',
    'A critical coolant-temperature signal while running must latch a trip');
  assert.equal(await page.locator('#actualPowerOutput').textContent(),'0',
    'Actual gross generation must return to zero when the engine trips');
  assert.equal(await page.locator('#actualNetPowerOutput').textContent(),'0',
    'Actual net export must return to zero when the engine trips');
  assert.equal(await page.locator('#balanceActualEngineGas').textContent(),'0',
    'Actual engine gas must return to zero when the engine trips');
  assert.equal(await page.locator('#balanceActualFlareGas').textContent(),'250',
    'The stopped-engine training scenario must route collected gas to Flare after a trip');
  assert.match(await page.locator('#engineTripReason').textContent(), /TT-201/,
    'Trip reason must identify the instrument that caused the trip');
  assert.equal(await page.locator('#engineTripResetButton').isDisabled(), true,
    'Trip reset must be inhibited while a critical condition remains');
  await setRange('#coolantTempInput', 88);
  assert.equal(await page.locator('#engineTripResetButton').isDisabled(), false,
    'Trip reset becomes available after the critical condition is cleared');
  await page.locator('#engineTripResetButton').click();
  assert.equal(await page.locator('#engineControlState').textContent(), 'STOPPED',
    'Manual reset must clear the latch but leave the engine stopped');

  await setRange('#pressureInput', 10);
  await page.locator('#engineStartButton').click();
  assert.equal(await page.locator('#engineControlState').textContent(), 'STOPPED',
    'Start must be inhibited when pressure is outside its permissive range');
  assert.match(await page.locator('#engineControlMessage').textContent(), /START INHIBIT.*PT-101/,
    'Start inhibit message must name the failed pressure permissive');
  await setRange('#pressureInput', 4.5);
  await page.locator('#engineStartButton').click();
  await page.waitForFunction(() => document.querySelector('#engineControlState')?.dataset.state === 'running',
    null, { timeout: 15000 });
  await page.locator('#engineStopButton').click();
  assert.equal(await page.locator('#engineControlState').textContent(), 'STOPPED',
    'Manual stop must return the engine controller to STOPPED');
  const inspectorTabsStyle=await page.locator('[data-tab="simulator"]').evaluate(node=>({position:getComputedStyle(node.parentElement).position,zIndex:getComputedStyle(node.parentElement).zIndex}));
  assert.equal(inspectorTabsStyle.position, 'sticky',
    'Inspector tabs must remain anchored while the long equipment panel is scrolled');
  assert.equal(inspectorTabsStyle.zIndex, '6',
    'Sticky inspector tabs must stay above scrolled instrument and simulator content');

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

  // Engineering Workbench: P&ID, instrument drill-down, register, operating envelope and live balances.
  await page.locator('[data-action="engineering"]').click();
  await page.waitForFunction(() => !document.querySelector('#engineeringDesk')?.classList.contains('hidden'));
  assert.equal(await page.locator('#pidSvg').count(), 1, 'Interactive P&ID drawing must be present');
  assert.equal(await page.locator('[data-pid-asset]').count() >= 10, true,
    'P&ID and equipment register must expose selectable equipment tags');
  assert.equal(await page.locator('#pidSvg [data-pid-instrument]').count(), 6,
    'Six instrument/control bubbles must be selectable on the P&ID');
  assert.match(await page.locator('#pidPT101Value').textContent(), /4\.5 kPa/,
    'P&ID pressure bubble must reflect the live simulator value');
  assert.match(await page.locator('#pidEngineGas').textContent(), /238/,
    'P&ID live strip must calculate the current engine gas branch');
  await page.locator('#pidSvg [data-pid-instrument="PT-101"]').click();
  assert.equal(await page.locator('#pidInspectorTag').textContent(), 'PT-101',
    'P&ID instrument selection must update the engineering inspector');
  assert.match(await page.locator('#pidInspectorRange').textContent(), /2\.0–8\.0 kPa/,
    'Instrument detail must expose the model normal range');
  await page.locator('[data-engineering-tab="register"]').click();
  assert.ok(await page.locator('#engineering-view-register .engineering-table tbody tr').count() >= 18,
    'Equipment and instrument register must include the plant tag list');
  await page.locator('#engineering-view-register [data-pid-asset="blower"]').click();
  assert.equal(await page.locator('#pidInspectorTag').textContent(), 'K-101',
    'Selecting a register row must open the P&ID inspector for that equipment');
  assert.ok(await page.locator('#engineering-view-pid').evaluate(node => node.classList.contains('active')),
    'Register selection must return to the P&ID inspector view');
  await page.locator('[data-engineering-tab="envelope"]').click();
  assert.match(await page.locator('#envelopeTT201').textContent(), /88\.0 °C/,
    'Operating envelope table must show the current coolant temperature');
  await page.locator('[data-engineering-tab="balance"]').click();
  assert.match(await page.locator('#balanceFuelInput').textContent(), /1,228/,
    'Engineering process balance must show current fuel chemical power');
  assert.match(await page.locator('#balanceNet').textContent(), /431/,
    'Engineering balance must show net export');
  await setRange('#flowInput', 300);
  assert.match(await page.locator('#pidTotalGas').textContent(), /300/,
    'P&ID must update when process simulator gas flow changes');
  assert.match(await page.locator('#balanceTotalGas').textContent(), /300/,
    'Process balance must follow live gas-flow changes');
  // REV 41: traceable line list, gas-line velocity screening and equipment datasheets.
  await page.locator('[data-engineering-tab="lines"]').click();
  assert.equal(await page.locator('#lineListTable tbody tr').count(), 9,
    'Line List must document all nine process, drain and electrical lines');
  await page.locator('[data-line-select="FG-101"]').click();
  assert.equal(await page.locator('#lineSizingLine').inputValue(), 'FG-101',
    'Selecting a line-list tag must switch the calculator to that line');
  assert.equal(await page.locator('#lineSizingStandardFlow').textContent(), '15.0',
    'Flare-branch sizing must use the live flare split, not the total gas flow');
  const velocityAt100 = Number(await page.locator('#lineSizingVelocity').textContent());
  await page.locator('#lineSizingID').fill('50');
  const velocityAt50 = Number(await page.locator('#lineSizingVelocity').textContent());
  assert.ok(velocityAt50 > velocityAt100,
    'Reducing internal diameter must increase calculated gas velocity');
  await page.locator('#lineSizingID').fill('100');

  await page.locator('[data-engineering-tab="datasheets"]').click();
  await page.locator('#datasheetEquipment').selectOption('cooler');
  assert.equal(await page.locator('#datasheetTag').textContent(), 'E-101',
    'Equipment datasheet selection must load the matching equipment tag');
  assert.match(await page.locator('#datasheetRequired').textContent(), /dew point/i,
    'Gas cooler datasheet must show dew-point and thermal design inputs');
  await page.locator('[data-datasheet-action="pid"]').click();
  assert.equal(await page.locator('#pidInspectorTag').textContent(), 'E-101',
    'Datasheet-to-P&ID navigation must select the same equipment tag');

  await page.locator('[data-engineering-tab="pid"]').click();
  await page.locator('#pidSvg [data-pid-asset="blower"]').click();
  assert.equal(await page.locator('#pidInspectorTag').textContent(), 'K-101',
    'Equipment tag selection must show the associated blower details');
  await page.locator('#pidSvg [data-pid-asset="knockout"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#pidInspectorTag').textContent(), 'V-101',
    'P&ID equipment symbols must be keyboard accessible');
  // Reselect the blower: open-in-3D must follow the currently selected P&ID tag.
  await page.locator('#pidSvg [data-pid-asset="blower"]').click();
  assert.equal(await page.locator('#pidInspectorTag').textContent(), 'K-101',
    'The current P&ID selection must be the asset sent to the 3D inspector');
  await page.locator('[data-engineering-action="open-3d"]').click();
  await page.waitForFunction(() => document.querySelector('#engineeringDesk')?.classList.contains('hidden'));
  assert.match(await page.locator('#detailTag').textContent(), /GAS BOOSTER/,
    'Opening an equipment tag in 3D must select the corresponding model component');
  await page.locator('[data-action="engineering"]').click();
  await page.locator('[data-engineering-action="close"]').click();
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'), 'false',
    'Closing Engineering Workbench must restore the inspector state that was open before entering it');
  await page.locator('[data-tab="simulator"]').click();
  await page.locator('[data-action="reset-sim"]').click();

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileOverflow=await page.evaluate(()=>({
    width:document.documentElement.scrollWidth,
    height:document.documentElement.scrollHeight,
    viewportWidth:window.innerWidth,
    viewportHeight:window.innerHeight
  }));
  assert.ok(mobileOverflow.width<=mobileOverflow.viewportWidth,
    'Mobile layout must not create horizontal page overflow');
  assert.ok(mobileOverflow.height<=mobileOverflow.viewportHeight,
    'Mobile layout must fit inside the dynamic viewport without page-level vertical overflow');
  const mobileAppBox=await page.locator('.app-shell').evaluate(node=>{
    const r=node.getBoundingClientRect();
    return {top:r.top,bottom:r.bottom,height:r.height,viewport:window.innerHeight};
  });
  assert.equal(mobileAppBox.top,0,'Immersive app shell must start at the top edge of the mobile viewport');
  assert.ok(Math.abs(mobileAppBox.bottom-mobileAppBox.viewport)<=1,
    'Immersive app shell must end at the bottom edge of the dynamic viewport');

  await page.setViewportSize({width:320,height:568});
  const compactLayout=await page.evaluate(()=>({
    rootWidth:document.documentElement.scrollWidth,viewportWidth:window.innerWidth,
    headerWidth:document.querySelector('.topbar')?.scrollWidth,
    headerClient:document.querySelector('.topbar')?.clientWidth,
    shellHeight:document.querySelector('.app-shell')?.getBoundingClientRect().height,
    viewportHeight:window.innerHeight
  }));
  assert.ok(compactLayout.rootWidth<=compactLayout.viewportWidth,
    'Compact 320px mobile layout must not overflow horizontally');
  assert.ok(compactLayout.headerWidth<=compactLayout.headerClient,
    'Compact mobile header actions must fit without clipping or horizontal overflow');
  assert.ok(Math.abs(compactLayout.shellHeight-compactLayout.viewportHeight)<=1,
    'Compact mobile app shell must fit the available height');

  await page.setViewportSize({width:844,height:390});
  const landscapeLayout=await page.evaluate(()=>({
    rootWidth:document.documentElement.scrollWidth,viewportWidth:window.innerWidth,
    rootHeight:document.documentElement.scrollHeight,viewportHeight:window.innerHeight,
    shellHeight:document.querySelector('.app-shell')?.getBoundingClientRect().height
  }));
  assert.ok(landscapeLayout.rootWidth<=landscapeLayout.viewportWidth,
    'Landscape mobile layout must not overflow horizontally');
  assert.ok(landscapeLayout.rootHeight<=landscapeLayout.viewportHeight,
    'Landscape mobile layout must not overflow vertically');
  assert.ok(Math.abs(landscapeLayout.shellHeight-landscapeLayout.viewportHeight)<=1,
    'Landscape app shell must exactly fit the available height');
  await page.locator('[data-action="engineering"]').click();
  await page.waitForFunction(() => !document.querySelector('#engineeringDesk')?.classList.contains('hidden'));
  const mobilePidWidth=await page.locator('.pid-sheet-scroll').evaluate(node=>({
    clientWidth:node.clientWidth,scrollWidth:node.scrollWidth
  }));
  assert.ok(mobilePidWidth.clientWidth>0&&mobilePidWidth.scrollWidth>=mobilePidWidth.clientWidth,
    'P&ID drawing must remain accessible in the mobile engineering workspace');
  await page.locator('[data-engineering-tab="lines"]').click();
  const mobileLineWidth=await page.locator('.line-list-table-wrap').evaluate(node=>({
    clientWidth:node.clientWidth,scrollWidth:node.scrollWidth
  }));
  assert.ok(mobileLineWidth.clientWidth>0&&mobileLineWidth.scrollWidth>mobileLineWidth.clientWidth,
    'Line List must remain horizontally scrollable on mobile screens');
  await page.locator('[data-engineering-action="close"]').click();
  await page.setViewportSize({ width: 1440, height: 960 });

  await page.locator('[data-action="tour"]').first().click();
  await page.waitForFunction(() => {
    const card = document.querySelector('#process-tour-card');
    return card && !card.classList.contains('hidden') &&
      document.documentElement.dataset.processTourCutaway === 'on';
  }, { timeout: 10000 });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.processTourCutaway), 'on',
    'Process Tour must hide hall walls to prevent camera obstruction');
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'), 'true',
    'Process Tour must close the inspector that would otherwise cover the 3D scene');
  assert.equal(await page.locator('#panelScrim').getAttribute('aria-hidden'), 'true',
    'Process Tour must remove the inspector scrim so its controls remain clickable');
  assert.match(await page.locator('#tourStepCount').textContent(), /ขั้นตอน/,
    'Process Tour step count must use clear Thai wording');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.processTourStep),'1',
    'Process Tour must expose its current step to controls and accessibility tests');
  assert.equal(await page.locator('[data-tour-control="prev"]').isDisabled(),true,
    'Process Tour must disable previous-step navigation at its first step');
  await page.locator('[data-tour-control="next"]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.processTourStep==='2',null,{timeout:3000});
  await page.locator('[data-tour-control="prev"]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.processTourStep==='1',null,{timeout:3000});
  await page.locator('[data-tour-control="pause"]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.processTourState),'paused',
    'Process Tour pause control must pause the running sequence');
  assert.match(await page.locator('[data-tour-control="pause"]').textContent(),/ทำงานต่อ/,
    'Paused Process Tour must offer a resume action');
  await page.locator('#tourSpeed').selectOption('1.5');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.processTourSpeed),'1.5',
    'Process Tour playback speed must be adjustable');
  await page.locator('#tourSpeed').selectOption('1');
  await page.locator('[data-tour-control="pause"]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.processTourState),'running',
    'Process Tour resume control must continue the sequence');
  const desktopTourFonts=await page.evaluate(()=>{
    const size=id=>Number.parseFloat(getComputedStyle(document.getElementById(id)).fontSize);
    return {title:size('tourTitle'),description:size('tourDescription'),machine:size('tourMachineWhat'),part:size('tourPartDescription')};
  });
  assert.ok(desktopTourFonts.title>=20&&desktopTourFonts.description>=13&&desktopTourFonts.machine>=13&&desktopTourFonts.part>=12,
    'Process Tour text must be comfortably readable on desktop');
  const manualCutaway = page.locator('[data-action="wall-cutaway"]');
  assert.equal(await manualCutaway.getAttribute('aria-pressed'), 'false',
    'Manual Cutaway must remain independently off when Process Tour starts');

  await page.setViewportSize({width:390,height:844});
  const mobileTour=await page.evaluate(()=>{
    const size=id=>Number.parseFloat(getComputedStyle(document.getElementById(id)).fontSize);
    const rect=document.getElementById('process-tour-card').getBoundingClientRect();
    return {title:size('tourTitle'),description:size('tourDescription'),machine:size('tourMachineWhat'),part:size('tourPartDescription'),left:rect.left,right:rect.right,width:rect.width};
  });
  assert.ok(mobileTour.title>=18&&mobileTour.description>=12&&mobileTour.machine>=12&&mobileTour.part>=11,
    'Process Tour typography must remain readable on a 390px mobile screen');
  assert.ok(mobileTour.left>=0&&mobileTour.right<=391&&mobileTour.width>300,
    'Process Tour card must fit inside the mobile viewport');
  await page.setViewportSize({width:1440,height:960});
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
  await page.locator('[data-tour-control="exit"]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.processTourCutaway==='off',null,{timeout:5000});
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.processTourState),'idle',
    'Ending Process Tour must return the controller to idle');
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'),'false',
    'Ending Process Tour must restore the inspector that was open before the tour');
  await page.locator('[data-action="tour"]').first().click();
  await page.waitForFunction(()=>document.documentElement.dataset.processTourCutaway==='on',null,{timeout:5000});
  await page.locator('[data-action="reset"]').first().click();
  await page.waitForFunction(() => document.documentElement.dataset.processTourCutaway === 'off', null, { timeout: 5000 });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.processTourCutaway), 'off',
    'Resetting Process Tour must restore the hall enclosure');
  assert.equal(await page.locator('#infoPanel').getAttribute('aria-hidden'), 'false',
    'Resetting Process Tour must restore the inspector state that was open before the tour');
  await manualCutaway.evaluate(el => el.click());
  assert.equal(await manualCutaway.getAttribute('aria-pressed'), 'true',
    'Engineering Lab must provide a separate manual Cutaway toggle');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.hallCutaway), 'on',
    'Manual Cutaway must hide the hall enclosure');
  await manualCutaway.evaluate(el => el.click());
  assert.equal(await manualCutaway.getAttribute('aria-pressed'), 'false',
    'Manual Cutaway must restore the hall enclosure');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.hallCutaway), 'off',
    'Manual Cutaway must restore the original hall view');

  assert.deepEqual(runtimeErrors, [], 'No browser runtime errors are allowed');

  console.log('BROWSER SMOKE PASSED');
  console.log('Canvas: ' + Math.round(canvas.width) + 'x' + Math.round(canvas.height));
  console.log(portAuditMessage);
  console.log('Simulator: gross/net power and adjustable auxiliary load');
  console.log('Tour panel: fold, keep state during step changes, and unfold');
  console.log('Responsive shell: full-viewport, contextual drawer backdrop, focus return and viewport resize checks');
} catch (error) {
  console.error('ENGINEERING LAB CORE BROWSER SMOKE FAILED:', error?.stack || error);
  throw error;
} finally {

  const landingPage = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const landingResponse = await landingPage.goto('http://127.0.0.1:4173/index.html', {
    waitUntil: 'domcontentloaded',
    timeout: 30000
  });
  assert.equal(landingResponse?.status(), 200, 'Story landing page must return HTTP 200');
  await landingPage.waitForSelector('.hero h1', { timeout: 10000 });
  assert.ok(await landingPage.locator('.hero h1').isVisible(), 'Landing hero headline must be visible');
  assert.equal(await landingPage.locator('#plantFrame').getAttribute('src'), './experience.html?embed=1',
    'Landing page must embed the canvas-only 3D plant model');
  assert.equal(await landingPage.locator('[data-story-step]').count(), 3,
    'Landing page must present the three main process stages');
  await landingPage.locator('.faq-list details summary').first().evaluate(el => el.click());
  assert.ok(await landingPage.locator('.faq-list details').first().evaluate(el => el.open),
    'Landing page FAQ must open natively');

  const rotateToggle = landingPage.locator('#storyRotateToggle');
  await rotateToggle.evaluate(el => el.click());
  assert.equal(await rotateToggle.getAttribute('aria-pressed'), 'false',
    'Landing page must allow pausing the 3D auto-rotation');
  await rotateToggle.evaluate(el => el.click());
  assert.equal(await rotateToggle.getAttribute('aria-pressed'), 'true',
    'Landing page must allow resuming the 3D auto-rotation');

  await landingPage.setViewportSize({ width: 390, height: 844 });
  const mobileMenu = landingPage.locator('#menuToggle');
  await mobileMenu.evaluate(el => el.click());
  assert.equal(await mobileMenu.getAttribute('aria-expanded'), 'true',
    'Mobile navigation must open accessibly');
  await mobileMenu.evaluate(el => el.click());
  assert.equal(await mobileMenu.getAttribute('aria-expanded'), 'false',
    'Mobile navigation must close accessibly');
  const width390 = await landingPage.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth
  }));
  assert.ok(width390.document <= width390.viewport + 1,
    'Landing page must not overflow horizontally at 390px');

  await landingPage.setViewportSize({ width: 320, height: 568 });
  const width320 = await landingPage.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth
  }));
  assert.ok(width320.document <= width320.viewport + 1,
    'Landing page must not overflow horizontally at 320px');
  await landingPage.close();

  const builderPage = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const builderResponse = await builderPage.goto('http://127.0.0.1:4173/build-plant.html', {
    waitUntil: 'commit',
    timeout: 30000
  });
  assert.equal(builderResponse?.status(), 200, 'Build Your Plant page must return HTTP 200');
  await builderPage.waitForSelector('[data-route="power"]', { timeout: 10000 });
  assert.equal(await builderPage.locator('[data-route]').count(), 2, 'Builder must offer two process routes');
  assert.equal(await builderPage.locator('#plantBuilderFrame').getAttribute('src'), './experience.html?embed=1&builder=1',
    'Builder must embed the live 3D plant model');
  const routeAnimation=await builderPage.locator('[data-route="recovery"]').evaluate(el=>{
    el.click();return getComputedStyle(document.querySelector('.route-options')).animationName;
  });
  assert.equal(routeAnimation, 'builderContentEnter',
    'Switching process routes must animate the route selection area');
  assert.equal(await builderPage.locator('[data-route="recovery"]').getAttribute('aria-pressed'), 'true', 'Gas Recovery route must be selectable');
  assert.match(await builderPage.locator('#summaryRoute').textContent(), /Gas recovery/, 'Route summary must update');
  assert.equal(await builderPage.locator('[data-route-step]').count(), 4, 'Recovery route must show four primary steps including Flare');
  assert.match(await builderPage.locator('[data-route-step="3"] .step-name').textContent(), /Flare/, 'Flare must be the terminal primary step in Gas Recovery');
  assert.match(await builderPage.locator('#summaryCountNote').textContent(), /ปลายทางหลัก/, 'Recovery route note must identify Flare as the primary destination');
  await builderPage.waitForFunction(() => document.querySelector('#plantBuilderFrame')?.contentDocument?.documentElement?.dataset.builderRoute === 'landfill,pipe,blower,flare', null, { timeout: 30000 });
  const stepTransitions=await builderPage.locator('#nextStep').evaluate(el=>{
    el.click();return {
      steps:getComputedStyle(document.querySelector('#stepList')).animationName,
      focus:getComputedStyle(document.querySelector('.focus-caption > div')).animationName
    };
  });
  assert.equal(stepTransitions.steps, 'builderContentEnter',
    'Changing process steps must animate the step list');
  assert.equal(stepTransitions.focus, 'builderContentEnter',
    'Changing equipment focus must animate the focus description');
  assert.match(await builderPage.locator('#summaryFocus').textContent(), /ระบบท่อ/, 'Step navigation must update focus');
  await builderPage.locator('[data-route="power"]').evaluate(el => el.click());
  assert.equal(await builderPage.locator('[data-route-step]').count(), 6, 'Power route must show six main stages');
  assert.match(await builderPage.locator('#summaryCountNote').textContent(), /แขนงความปลอดภัย/, 'Power route note must identify Flare as a safety branch');
  await builderPage.waitForFunction(() => document.querySelector('#plantBuilderFrame')?.contentDocument?.documentElement?.dataset.builderRoute === 'landfill,pipe,blower,treatment,engine,transformer,flare', null, { timeout: 30000 });
  await builderPage.locator('[data-component-focus="transformer"]').evaluate(el => el.click());
  assert.match(await builderPage.locator('#summaryFocus').textContent(), /Transformer/, 'Equipment library selection must update the current focus');
  assert.match(await builderPage.locator('.step-row[aria-current="step"] .step-name').textContent(), /Transformer/, 'Equipment library selection must synchronize the active process step');
  await builderPage.locator('#showTags').evaluate(el => {el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));});
  await builderPage.setViewportSize({width:390,height:844});
  const builder390=await builderPage.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
  assert.ok(builder390.document<=builder390.viewport+1,'Build page must not overflow at 390px');
  await builderPage.setViewportSize({width:320,height:568});
  const builder320=await builderPage.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
  assert.ok(builder320.document<=builder320.viewport+1,'Build page must not overflow at 320px');
  await builderPage.close();

  const embedPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const embedResponse = await embedPage.goto('http://127.0.0.1:4173/experience.html?embed=1&builder=1', {
    waitUntil: 'commit',
    timeout: 30000
  });
  assert.equal(embedResponse?.status(), 200, 'Embedded Engineering Lab must return HTTP 200');
  await embedPage.waitForSelector('#scene canvas', { timeout: 60000 });
  assert.equal(await embedPage.evaluate(() => document.documentElement.classList.contains('embed-mode')), true,
    'Embedded model must enable canvas-only mode');
  await embedPage.waitForFunction(() =>
    document.documentElement.dataset.storyScene === 'cutaway' &&
    document.documentElement.dataset.storyAutoRotate === 'on'
  , null, { timeout: 20000 });
  assert.equal(await embedPage.evaluate(() => document.documentElement.dataset.storyScene), 'cutaway',
    'Embedded 3D preview must hide the obstructing hall walls');
  assert.equal(await embedPage.evaluate(() => document.documentElement.dataset.storyAutoRotate), 'on',
    'Embedded 3D preview must auto-rotate by default');
  await embedPage.evaluate(() => window.postMessage({ type:'lfg-story-rotate', enabled:false }, location.origin));
  await embedPage.waitForFunction(() => document.documentElement.dataset.storyAutoRotate === 'off', null, { timeout: 5000 });
  await embedPage.evaluate(() => window.postMessage({ type:'lfg-story-rotate', enabled:true }, location.origin));
  await embedPage.waitForFunction(() => document.documentElement.dataset.storyAutoRotate === 'on', null, { timeout: 5000 });
  assert.equal(await embedPage.locator('.topbar').evaluate(el => getComputedStyle(el).display), 'none',
    'Embedded model must hide the full application header');
  const embeddedCanvas = await embedPage.locator('#scene canvas').boundingBox();
  assert.ok(embeddedCanvas && embeddedCanvas.width > 1000 && embeddedCanvas.height > 500,
    'Embedded canvas must fill the available visual frame');
  await embedPage.evaluate(() => window.postMessage({ type: 'lfg-story-focus', target: 'treatment' }, location.origin));
  await embedPage.waitForFunction(() =>
    document.documentElement.dataset.storyTarget === 'treatment' &&
    document.documentElement.dataset.storyCameraState === 'idle' &&
    document.documentElement.dataset.storyAutoRotate === 'on'
  , null, { timeout: 15000 });
  await embedPage.evaluate(() => window.postMessage({type:'lfg-builder-route',main:['landfill','pipe','blower','treatment','engine','transformer'],branch:['flare']},location.origin));
  await embedPage.waitForFunction(()=>document.documentElement.dataset.builderRoute==='landfill,pipe,blower,treatment,engine,transformer,flare',null,{timeout:5000});
  await embedPage.evaluate(()=>window.postMessage({type:'lfg-builder-focus',target:'transformer'},location.origin));
  await embedPage.waitForFunction(()=>document.documentElement.dataset.builderFocus==='transformer',null,{timeout:5000});
  await embedPage.waitForFunction(()=>document.documentElement.dataset.storyCameraState==='idle',null,{timeout:10000});
  await embedPage.evaluate(()=>window.postMessage({type:'lfg-builder-overview'},location.origin));
  await embedPage.waitForFunction(()=>document.documentElement.dataset.builderFocus==='overview',null,{timeout:5000});
  await embedPage.waitForFunction(()=>document.documentElement.dataset.storyCameraState==='idle',null,{timeout:10000});
  await embedPage.close();

  // Reuse the already-loaded 3D Lab and emulate a touch device through CDP.
  // This exercises the real controls without downloading Three.js a second time.
  const touchPage=page;
  const touchSession=await touchPage.context().newCDPSession(touchPage);
  await touchSession.send('Emulation.setDeviceMetricsOverride',{
    width:390,height:844,deviceScaleFactor:2,mobile:true
  });
  await touchSession.send('Emulation.setTouchEmulationEnabled',{
    enabled:true,maxTouchPoints:1
  });
  await touchPage.waitForTimeout(120);
  assert.ok(await touchPage.locator('#scene canvas').count()===1,
    'Touch emulation must retain the already-loaded 3D canvas');
  assert.equal(await touchPage.evaluate(()=>matchMedia('(pointer: coarse)').matches),true,
    'Touch test context must emulate a coarse pointer');
  assert.equal(await touchPage.locator('#walkTouchControls').evaluate(el=>getComputedStyle(el).display!=='none'),true,
    'Virtual walk controls must be visible on touch-first screens');
  await touchPage.locator('[data-action="walk"]').click();
  await touchPage.waitForFunction(()=>!document.querySelector('#walk-hud')?.classList.contains('hidden'),null,{timeout:5000});
  assert.equal(await touchPage.locator('#infoPanel').getAttribute('aria-hidden'),'false',
    'Inspector must remain open and usable while walking when it was already open');
  assert.equal(await touchPage.locator('#panelScrim').evaluate(el=>el.classList.contains('walk-through')),true,
    'Inspector backdrop must enter walk-through mode so it cannot block walk HUD controls');
  assert.equal(await touchPage.locator('.walk-exit-header').isVisible(),true,
    'A walk exit action must remain visible in the top bar above the mobile inspector drawer');
  await touchPage.locator('#walkTouchMovePad').evaluate(node=>{
    const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    node.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:91,pointerType:'touch',clientX:x,clientY:y}));
    node.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,pointerId:91,pointerType:'touch',clientX:x+24,clientY:y-26}));
  });
  assert.equal(await touchPage.evaluate(()=>document.documentElement.dataset.walkTouchMove),'active',
    'Touch joystick pointer movement must update virtual walk input');
  await touchPage.locator('#walkTouchMovePad').evaluate(node=>node.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:91,pointerType:'touch'})));
  assert.equal(await touchPage.evaluate(()=>document.documentElement.dataset.walkTouchMove),'idle',
    'Touch joystick must clear its input when the pointer is released');
  await touchPage.locator('#walkTouchLookPad').evaluate(node=>{
    const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    node.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:92,pointerType:'touch',clientX:x,clientY:y}));
    node.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,cancelable:true,pointerId:92,pointerType:'touch',clientX:x+18,clientY:y-12}));
  });
  assert.equal(await touchPage.evaluate(()=>document.documentElement.dataset.walkTouchLook),'active',
    'Touch look pad must rotate the walk camera from pointer movement');
  await touchPage.locator('#walkTouchLookPad').evaluate(node=>node.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:92,pointerType:'touch'})));
  await touchPage.locator('[data-walk-touch-action="jump"]').evaluate(node=>{
    node.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:93,pointerType:'touch'}));
  });
  assert.equal(await touchPage.locator('[data-walk-touch-action="jump"]').getAttribute('data-pressed'),'true',
    'Touch jump button must respond to a press');
  await touchPage.locator('[data-walk-touch-action="jump"]').evaluate(node=>node.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:93,pointerType:'touch'})));
  await touchPage.locator('[data-action="walk-exit"]').click();
  assert.equal(await touchPage.locator('#walk-hud').evaluate(el=>el.classList.contains('hidden')),true,
    'Touch walk mode must exit cleanly');
  assert.equal(await touchPage.locator('#panelScrim').evaluate(el=>!el.classList.contains('walk-through')),true,
    'Inspector backdrop must return to normal close behavior after walking');
  assert.equal(await touchPage.locator('.walk-exit-header').isVisible(),false,
    'The top-bar walk exit action must hide after leaving walk mode');
  await touchSession.send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await touchSession.send('Emulation.clearDeviceMetricsOverride');
  await touchSession.detach();
  await browser.close();
}
