import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'experience.html'), 'utf8');
const landing = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const embedCss = fs.readFileSync(path.join(root, 'embed.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');

const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const jsIds = new Set([...app.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]));
const missingIds = [...jsIds].filter((id) => !htmlIds.has(id));
if (missingIds.length) {
  throw new Error('Missing HTML element IDs referenced from app.js: ' + missingIds.join(', '));
}
console.log('UI wiring check passed: ' + jsIds.size + ' referenced IDs exist.');

for (const required of ['data-walk-view="first"', 'data-walk-view="third"']) {
  if (!html.includes(required)) throw new Error('Missing explorer view control: ' + required);
}
for (const required of ['function getWalkCameraPose()', 'function setWalkView(mode)', 'function walkForwardVector()', 'const flareRoute=tube(', 'const powerRoute=tube(', 'function beginStoryCameraMove(id)', 'function updateStoryCameraTransition(dt)']) {
  if (!app.includes(required)) throw new Error('Missing explorer/process feature: ' + required);
}
console.log('Dual-view controls and connected process routes check passed.');
for (const required of ['engineControlState','enginePermissiveSummary','enginePermissiveList','engineSequenceStatus','engineSequenceProgress','engineControlMessage','engineTripReason','engineStartButton','engineStopButton','engineTripResetButton']) {
  if (!html.includes('id="'+required+'"')) throw new Error('Missing engine-interlock UI element: '+required);
}
for (const required of ['function getEnginePermissives()','function getEngineCriticalTrips()','function syncEngineInterlock()','function requestEngineStart()','function requestEngineStop()','function resetEngineTrip()','function updateEngineControl(dt)','const ENGINE_START_STEPS=']) {
  if (!app.includes(required)) throw new Error('Missing engine-interlock controller function: '+required);
}
if (!app.includes("updateEngineControl(dt);") || !app.includes("updateAlarmBeacon(t);")) throw new Error('Engine controller or existing alarm beacon is not connected to the animation loop.');
if (!css.includes('.engine-interlock') || !css.includes('.engine-permissive-row') || !css.includes('.engine-control-actions')) throw new Error('Engine-interlock responsive styles are missing.');
console.log('Engine interlock UI wiring and controller checks passed.');
if (!app.includes("playerAvatar.root.position.set(5,walkFloorHeight(5,6.5),6.5)")) throw new Error('Explorer spawn must be inside the front hall aisle.');
if (!app.includes("walkYaw=Math.PI;walkPitch=.02")) throw new Error('Explorer must face into the process hall on spawn.');
if (!app.includes("function walkRightVector()")) throw new Error('Movement must use the camera-aligned right axis.');
if (!app.includes("return walkForward.set(Math.sin(walkYaw),0,Math.cos(walkYaw)).normalize();")) throw new Error('Forward movement must use the stable yaw heading rather than the smoothed camera quaternion.');
if (!app.includes("return walkRight.set(Math.cos(walkYaw),0,-Math.sin(walkYaw)).normalize();")) throw new Error('Side movement must follow the stable yaw-based screen-right direction.');
if (!app.includes("ArrowUp") || !app.includes("ArrowDown")) throw new Error('Arrow-key movement alternatives are missing.');
if (!app.includes("function captureExplodedScene()") || !app.includes("function updateSceneFade(dt)")) throw new Error('Dissolving scene isolation animation is missing.');
if (!app.includes("function navigateExplodedComponent(direction)")) throw new Error('Previous/next machine navigation is missing.');
if (!app.includes("function createLandfillDumpTruck()") || !app.includes("function updateLandfillDumpTruck(time)")) throw new Error('Animated landfill tipping truck is missing.');
if (!app.includes("npcActors.forEach(actor=>trackFadeRoot(actor.root))")) throw new Error('NPCs must fade with the background during exploded view.');
if (!app.includes("function startProcessTour()") || !app.includes("function updateProcessTour(dt)")) throw new Error('Sequential process walkthrough is missing.');
if (!html.includes('id="processTourButton"') || !html.includes('data-action="tour"')) throw new Error('Process tour start button is missing.');
if (!html.includes('data-exploded-nav="prev"') || !html.includes('data-exploded-nav="next"')) throw new Error('Horizontal machine navigation controls are missing.');
if (!css.includes('.workspace.exploded-mode{grid-template-columns:minmax(0,1fr)!important}')) throw new Error('Landscape exploded-view layout is missing.');
if (!app.includes("function addLandfillYard()")) throw new Error('Landfill must have a separate outdoor yard.');
if (!app.includes("tailSegments")) throw new Error('Mecha explorer tail articulation is missing.');
if (!/app\.js\?v=\d+/.test(html) || !/style\.css\?v=\d+/.test(html)) throw new Error('Cache-busted assets are missing.');
if (!app.includes("new THREE.PerspectiveCamera(40, 1")) throw new Error('Campus overview camera framing is missing.');
if (!app.includes("root.clone().add(v(0,1.48,0)).add(v(0,walkPitch*1.9,0))") || !app.includes("addScaledVector(forward,-5.6).addScaledVector(right,.62).add(v(0,3.25,0))") || !app.includes("camera.fov=mode==='first'?72:60;")) throw new Error('Third-person camera must be elevated, pulled back, and use a wider field of view.');
if (!app.includes("const equipmentScale={landfill:1.0,pipe:.92,blower:1.06,treatment:1.14,flare:1.18,engine:1.20,transformer:1.02}")) throw new Error('Equipment-specific proportional scale settings are missing.');
if (!app.includes("const looker=new THREE.PerspectiveCamera()")) throw new Error('Walk camera must use camera-forward orientation, not Object3D-forward orientation.');
if (!app.includes("return walkForward.set(Math.sin(walkYaw),0,Math.cos(walkYaw)).normalize();") || !app.includes("return walkRight.set(Math.cos(walkYaw),0,-Math.sin(walkYaw)).normalize();")) throw new Error('Third-person walk camera must not feed its smoothed quaternion back into movement heading.');
if (!app.includes("function setExplodedPartTargets(c,spread=1)") || !app.includes("function setTourPartHighlight(p)") || !app.includes("function updateTourHighlights(time)")) throw new Error('Scale-aware exploded-part animation and visual focus are missing.');
for (const required of ['process-tour-card','tourPhaseLabel','tourCompactTitle','tourStepCount','tourTitle','tourDescription','tourMachineName','tourMachineType','tourMachineIndex','tourMachineWhat','tourMachineRole','tourMachineInput','tourMachineOutput','tourMachineRoute','tourMachineNote','tourPartLabel','tourPartTitle','tourPartDescription','tourPartWhat','tourPartRole','tourPartLook']) if (!html.includes('id="'+required+'"')) throw new Error('Missing process-tour explanation element: '+required);
if (!html.includes('data-tour-toggle') || !html.includes('aria-expanded="true"') || !html.includes('aria-controls="process-tour-card"')) throw new Error('Accessible process-tour fold/unfold control is missing.');
if (!app.includes("setExplodedPartTargets(s.step.component,1.08)") || !app.includes("กำลังอธิบายชิ้นส่วน")) throw new Error('Process walkthrough must separate and explain machine parts in sequence.');
if (!app.includes("const coupling=part(c,'coupling'") || !app.includes("const casing=part(c,'casing'")) throw new Error('Drive coupling and aligned blower casing corrections are missing.');
if (!app.includes("spinPart?.group.rotateX(dt*1.7)") || !app.includes("spinPart?.group.rotateX(dt*1.2)")) throw new Error('Blower and generator rotors must animate around the corrected shaft axis.');
if (!app.includes("const endCap=cyl(alternator.group,[.88,.55,0]") || !app.includes("const rib=box(alternator.group,[0,.55+Math.cos(a)*.77,Math.sin(a)*.77]")) throw new Error('Generator end-cap and radial housing fins must align with its shaft axis.');

if (!app.includes("addGround();addRoadsAndCity();createTraffic();addPlantFoundation();")) throw new Error('Roads, landscaping and traffic must be present in the site scene.');
if (!app.includes("const gasCollectionRoute=tube(flowGroup,[") || !app.includes("function worldPartPort(componentId,partId,localPoint)") || !app.includes("const landfillHeaderPort=worldPartPort('landfill','header',[8.5,4.1,-3.6])")) throw new Error('World-space gas piping must start at the actual landfill header outlet.');
if (!app.includes("const blowerSuctionPort=worldPartPort('blower','casing',[-1.35,.55,0])") || !app.includes("const blowerDischargePort=worldPartPort('blower','casing',[1.35,.55,0])")) throw new Error('Blower suction and discharge nozzles must be modeled.');
if (!app.includes("const knockoutInletPort=worldPartPort('treatment','knockout',[-1.15,.90,0])") || !app.includes("const gensetGasInletPort=worldPartPort('engine','gas-manifold',[-1.35,1.75,.65])")) throw new Error('Treatment and engine gas ports must be connected to the process route.');
if (!app.includes("const flareGasInletPort=worldPartPort('flare','gasline',[-3,0,0])") || !app.includes("const alternatorOutputPort=worldPartPort('engine','alternator',[.94,.55,0])") || !app.includes("const transformerCablePort=worldPartPort('transformer','cabinet',[0,.02,.305])")) throw new Error('Flare and generator electrical endpoints must use real equipment ports.');
if (!app.includes("function verifyPipeJoint(name,a,b,tolerance=.025)") || !app.includes("pipeJointAudit.length") || !app.includes("PIPE CONNECTION AUDIT PASSED")) throw new Error('Automatic pipe-joint gap audit is missing.');
if ((app.match(/verifyPipeJoint\('/g)||[]).length < 20) throw new Error('Pipe-joint audit must cover all major process and drain connections.');
if (!app.includes("pipe(hdr.group,[8.5,4.1,-3.6],[8.5,4.1,.9],.14,M.gas)")) throw new Error('Two landfill header laterals must be tied together at their outlet.');
if (!app.includes("[-.1,.8,0]") || !app.includes("[.15,0,0]") || !app.includes("[x,.71,0],[.16,1.42,.16]") || !app.includes("[x,1.49,0],[.54,.14,.46]")) throw new Error('Gas-main valve and floor-mounted pipe supports must align to the pipe centreline.');
if (!app.includes("addPipeRack(env,22,44,-6.0,3.5);addPipeRack(env,22,44,3.7,3.5)")) throw new Error('Tank-farm rack headers must align with the tank rows.');

if (!app.includes("[-39,0,0]")) throw new Error('Landfill component must be placed outside the main hall.');
if (!app.includes("addFacilityHall();addIndustrialYard();addEquipmentMicroDetails();addWorkerNPCs();addRoamingPeople();loadWorldAssets();")) throw new Error('Industrial tank farm, visual-detail pass, roaming staff and GLB environment models must load.');
if (!app.includes("o.visible=on;")) throw new Error('CSS2D labels must be hidden using object visibility.');
if (!app.includes("camera.position.set(82, 92, 88)")) throw new Error('Clear overview camera framing is missing.');
if (!app.includes("https://cdn.mint.gg/owned-artifacts/0d41effe91717f5b10cbac2b76009bf39376928713714ed4b393149495e28321")) throw new Error('Factory building GLB must be included.');
if (!app.includes("https://mint.gg/examples/library-imports/cooling-tower.glb")) throw new Error('Cooling tower GLB must be included.');
if (!app.includes("function loadRemoteWorldModel(")) throw new Error('Remote GLB loader with fallback must be included.');
for (const required of ['engineeringDesk','pidSvg','pidInspectorTag','pidInspectorCurrent','engineeringSystemStatus','balanceFuelInput','balanceNet','envelopePT101','envelopeTT201']) {
  if (!html.includes('id="'+required+'"')) throw new Error('Missing Engineering Workbench UI element: '+required);
}
for (const required of ['function openEngineeringDesk()','function closeEngineeringDesk()','function setEngineeringTab(tab)','function renderEngineeringLiveData()','function selectEngineeringAsset(key)','function selectEngineeringInstrument(tag)','function openEngineeringSelectionIn3D()','const PID_ASSETS=']) {
  if (!app.includes(required)) throw new Error('Missing Engineering Workbench interaction: '+required);
}
for (const required of ['data-pid-asset="landfill"','data-pid-asset="blower"','data-pid-asset="knockout"','data-pid-asset="filter"','data-pid-asset="cooler"','data-pid-asset="flare"','data-pid-asset="engine"','data-pid-asset="generator"','data-pid-asset="transformer"','data-pid-instrument="PT-101"','data-pid-instrument="FT-101"','data-pid-instrument="TT-101"','data-pid-instrument="LT-101"','data-pid-instrument="TT-201"','data-pid-instrument="CV-101"']) {
  if (!html.includes(required)) throw new Error('Missing P&ID equipment or instrument tag: '+required);
}
if (!css.includes('.engineering-desk') || !css.includes('.pid-svg') || !css.includes('.engineering-table') || !css.includes('@media(max-width:520px)')) throw new Error('Engineering Workbench responsive presentation styles are missing.');
if (!app.includes("renderEngineeringLiveData();") || !app.includes("if(action==='engineering')openEngineeringDesk();")) throw new Error('Engineering Workbench must open from the tool rail and reflect live simulator values.');
console.log('Engineering Workbench, P&ID tags, live data and responsive layout checks passed.');

console.log('Explorer spawn, character articulation and cache-busting checks passed.');

const assetFiles = [
  'aterro_sanitario.glb',
  'fabrica.glb',
  'estacao_gas.glb',
  'subestacao.glb',
  'carro.glb',
  'caminhao_lixo.glb',
  'arvores_mata.glb',
  'parque_linear.glb'
];

for (const file of assetFiles) {
  const fullPath = path.join(root, 'assets', '3d', file);
  const bytes = fs.readFileSync(fullPath);
  if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error(file + ': invalid GLB magic header.');
  }
  const version = bytes.readUInt32LE(4);
  const declaredLength = bytes.readUInt32LE(8);
  const jsonChunkLength = bytes.readUInt32LE(12);
  const jsonChunkType = bytes.readUInt32LE(16);
  if (version !== 2 || declaredLength !== bytes.length || jsonChunkType !== 0x4e4f534a) {
    throw new Error(file + ': invalid GLB v2 header or JSON chunk.');
  }
  if (20 + jsonChunkLength > bytes.length) {
    throw new Error(file + ': JSON chunk extends beyond file length.');
  }
  const json = JSON.parse(bytes.subarray(20, 20 + jsonChunkLength).toString('utf8').trim());
  if (json.asset?.version !== '2.0' || !Array.isArray(json.scenes) || !json.scenes.length) {
    throw new Error(file + ': missing glTF 2.0 asset or scene metadata.');
  }
  console.log('GLB OK: ' + file + ' (' + Math.round(bytes.length / 1024) + ' KB)');
}

if (html.includes('data-walk-view="first" data-action=') || html.includes('data-walk-view="third" data-action=')) throw new Error('Walk view buttons must use their explicit data-walk-view mapping only.');
if (!app.includes("button.addEventListener('click',()=>setWalkView(button.dataset.walkView))")) throw new Error('Walk view buttons must map directly to their declared first/third mode.');
if (!app.includes("if(!walkMode)return;\n  // View selection is always available while walking; only movement requires pointer lock.")) throw new Error('1st/3rd person keyboard selection must work without pointer lock.');
if (!app.includes("camera.lookAt(controls.target);\n  }\n  // OrbitControls is intentionally not updated during the tour")) throw new Error('Process camera must remain under tour control during machine explanation.');
if (!app.includes("s.duration=4.8") || !app.includes("s.phase='overview'") || !app.includes("s.phase='collapse'")) throw new Error('The process tour must explain the machine overview and hold readable part explanations before collapsing and zooming out.');
if (!app.includes("s.phase='move';s.elapsed=0;s.duration=1.9;") || !app.includes("s.toPosition=s.close.position.clone();s.toTarget=s.close.target.clone();")) throw new Error('Each equipment tour must move directly to one inspection camera position.');
if (app.includes("s.phase='approach'") || app.includes("s.phase='zoom-out'") || app.includes("s.wide=getTourPose")) throw new Error('The process tour must not double-zoom or zoom out between part explanations.');
if (!app.includes("if(!walkMode&&!processTour&&!storyCameraTransition)controls.update();")) throw new Error('OrbitControls must not compete with scripted camera transitions.');
if (!app.includes("if(s.phase==='move'||s.phase==='return'){")) throw new Error('The camera may move only when entering a machine or returning to the overview.');
const tourUpdate = app.slice(app.indexOf("function updateProcessTour(dt)"), app.indexOf("\nfunction rotateSelectedPart", app.indexOf("function updateProcessTour(dt)")));
const cameraGate = tourUpdate.indexOf("if(s.phase==='move'||s.phase==='return'){");
const cameraTween = tourUpdate.indexOf("camera.position.lerpVectors");
const cameraGateEnd = tourUpdate.indexOf("\n  }\n  // OrbitControls", cameraGate);
if (cameraGate < 0 || cameraTween < cameraGate || cameraTween > cameraGateEnd) throw new Error('Camera interpolation must stay inside the move/return phase gate.');
if (!tourUpdate.includes("Keep the camera at the same close-up for every part.")) throw new Error('Part explanations must retain one fixed inspection camera position.');

if (!app.includes("อธิบายชิ้นส่วน '+(s.partIndex+1)+' / '+s.step.component.parts.length")) throw new Error('Part-by-part explanation progress must be shown.');
if (!app.includes("function addDialGauge(") || !app.includes("function addEquipmentMicroDetails(") || !app.includes("function addSafetyBarrier(")) throw new Error('Industrial micro-detail kit is missing.');
if (!app.includes("function addRoamingPeople(") || !app.includes("actor.walkCurve=new THREE.CatmullRomCurve3(") || !app.includes("npcActors.forEach(actor=>animateHumanoid(actor,t,dt))")) throw new Error('NPC roaming paths and frame-based movement are missing.');
if (!app.includes("const wasteBagMats=") || !app.includes("for(let i=0;i<88;i++)") || !app.includes("for(let i=0;i<26;i++)") || !app.includes("A loose windrow of bags, broken packaging and paper at the toe of the slope.")) throw new Error('Visible mixed waste must cover the landfill pit and collect at its toe.');
if (!app.includes("const pitRings=14,pitSegments=64,pitRx=10.2,pitRz=8.0,pitDepth=1.75") || !app.includes("pitGeometry.setIndex(pitIndices)") || !app.includes("const surfaceY=-1.75*(1-radius)*(1-radius)")) throw new Error('Landfill must be modeled as an excavated pit with exposed waste.');

if (!app.includes("const isHuman=!!options.human;") || !app.includes("if(isHuman){") || !app.includes("options.hardHat")) throw new Error('Human NPC faces, clothing and safety equipment are missing.');
if (!app.includes("renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, builderEmbedMode?1.15:1.6));") || !app.includes("renderer.shadowMap.enabled = !builderEmbedMode;") || !app.includes("sun.castShadow=!builderEmbedMode;") || !app.includes("sun.shadow.mapSize.set(1024,1024)") || !app.includes("function shouldCastShadow(geometry)") || !app.includes("timestamp-lastBuilderRenderTime<1000/30")) throw new Error('Adaptive Builder preview GPU budget and full-quality Lab shadow settings are missing.');

if (!app.includes("const campusRoadPoints=[") || !app.includes("[-51,-43.5],[-58.5,-36],[-58.5,36],[-51,43.5]") || !app.includes("function addAccessSpur(") || !app.includes("Dedicated west-side access to the waste receiving bay.")) throw new Error('Rounded perimeter road and separate access spurs are missing.');
if (!app.includes("truck.root.position.set(x,.035,19.6);truck.root.rotation.y=Math.PI/2;")) throw new Error('Landfill dump truck must approach from the west-side service road.');
if (!app.includes("Two roofed end bays form a recognisable shed; the long central cutaway stays open for inspection.")) throw new Error('Main hall must keep a cutaway roof while retaining industrial roof detail.');
if (!css.includes("color-scheme:light") || !css.includes("--bg:#eaf2f2") || !css.includes("bright, airy industrial presentation theme")) throw new Error('Bright dashboard theme is missing.');

if (!app.includes("const TOUR_GUIDES={") || !app.includes("const TOUR_PART_GUIDES={")) throw new Error('Thai equipment and component glossary is missing.');
for (const required of ["'landfill:header'","'pipe:valve'","'blower:impeller'","'treatment:knockout'","'flare:burner'","'engine:alternator'","'transformer:bushings'"]) if (!app.includes(required)) throw new Error('Missing detailed part explanation: '+required);
for (const required of ["'blower:coupling-guard'","'flare:access-platform'","'flare:pilot-ignition'","'engine:air-intake'","'transformer:earthing'"]) if (!app.includes(required)) throw new Error('Missing newly modeled part glossary: '+required);
if (!app.includes("tourMachineInput") || !app.includes("tourMachineOutput") || !app.includes("tourMachineRoute") || !app.includes("tourPartLook")) throw new Error('Process flow input/output and visual inspection notes are missing.');
for (const required of ['auxPowerInput','auxPowerNumber','auxPowerValue','powerOutput','netPowerOutput','auxPowerOutput']) if (!html.includes('id="'+required+'"')) throw new Error('Missing gross/net simulator control or output: '+required);
if (!app.includes("bindInput('auxPower',0,150,1)") || !app.includes("const netPower=Math.max(0,power-auxiliaryPower)") || !app.includes("$('netPowerOutput').textContent=Math.round(netPower).toLocaleString('en-US')")) throw new Error('Simulator must calculate net generation after adjustable auxiliary plant consumption.');
if (!app.includes("lb='กำลังไฟฟ้าสุทธิ'") || !app.includes("lb='กำลังสุทธิจำลอง'")) throw new Error('Engine and transformer inspector must distinguish gross and net output power.');
if (!app.includes("function toggleTourCard()") || !app.includes("function resetTourCard()") || !app.includes("if(tourToggle){toggleTourCard();return;}")) throw new Error('Process explanation card must fold and unfold without stopping the tour.');
if (!app.includes("card.classList.toggle('is-collapsed')") || !app.includes("card.dataset.collapsed=String(collapsed)")) throw new Error('Process-tour collapsed state must be maintained between explanation updates.');
if (!app.includes("$('tourCompactTitle').textContent=step.title;") || !app.includes("resetTourCard();")) throw new Error('Collapsed process-tour bar must show the active step and reset when a new tour starts.');
if (!css.includes(".process-tour-card.is-collapsed") || !css.includes(".tour-toggle") || !css.includes(".tour-compact-title")) throw new Error('Compact fold/unfold panel styles are missing.');

if (!app.includes("s.phase='overview';s.elapsed=0;s.duration=4.8;") || !app.includes("s.duration=4.8")) throw new Error('Machine overview and part explanation reading duration are missing.');
if (!app.includes("function addEquipmentMicroDetails()") || !app.includes("Screen slots on the vertical gas wells") || !app.includes("coupling-guard") || !app.includes("access-platform") || !app.includes("air-intake") || !app.includes("earthing")) throw new Error('Additional engineering details for each equipment family are missing.');
if (!css.includes(".tour-machine-card") || !css.includes(".tour-io-grid") || !css.includes(".tour-part-explain")) throw new Error('Expanded process tour layout styling is missing.');

if (!app.includes("applyMatrix4(assembly.group.matrixWorld)")) throw new Error('Equipment pipe ports must use full world matrices, including rotation and nested transforms.');
if (!app.includes("function verifyEquipmentPortBounds(") || !app.includes("equipmentPortAudit.filter(p=>p.inside).length") || !app.includes("['Landfill Header outlet','landfill','header'") || !app.includes("['Transformer cable gland','transformer','cabinet'") || !app.includes("['Cooler condensate outlet','treatment','cooler'")) throw new Error('Equipment connector endpoints must be audited against their owning equipment geometry.');
if (app.includes("support.group,new THREE.TorusGeometry(.18,.025,6,20),M.yellow,[x,.78,0]")) throw new Error('Legacy support clamps must not remain floating midway up the floor-mounted support.');
if (!app.includes("CylinderGeometry(.58,.58,1.55,40,1,true,.62,5.04)") || !app.includes("CylinderGeometry(.51,.51,1.7,40,1,true,.62,5.04)")) throw new Error('Knockout and filter vessels must expose a real cutaway opening.');
for (const required of ["'separator-internals'","'mist-drain'","'filter-cartridge'"]) if (!app.includes(required)) throw new Error('Missing selectable serviceable internals: '+required);
if (!app.includes("new THREE.TorusGeometry(.31,.018,4,24)") || !app.includes("inletBaffle")) throw new Error('Knockout demister and inlet baffle details are missing.');
if (!app.includes("const gasMainDrainRoute=tube(flowGroup,[") || !app.includes("gasMainDrainTapPort") || !app.includes("gasMainDrainPotPort")) throw new Error('Gas main low-point condensate branch must connect to the drain pot.');
if (!app.includes("function beginCoreWorldAsset()") || !app.includes("function finishCoreWorldAsset()") || !app.includes("coreWorldAssetsPending===0")) throw new Error('Loading UI must track completion of the core local 3D assets.');
if (!app.includes("new AbortController()") || !app.includes("controller.abort(),12000") || !app.includes("gltfLoader.parseAsync(buffer,basePath)")) throw new Error('Remote GLB loading must have a bounded timeout and a parsed fallback path.');
if (!app.includes("addFactoryFallback(env,78,-17,.90)") || !app.includes("addFactoryFallback(env,78,17,.78)")) throw new Error('Remote factory fallbacks must stay at the same positions as their intended GLB assets.');
if (!app.includes("function addLocalWorldFallback(") || !app.includes("addLocalWorldFallback(assetName,position)")) throw new Error('Local environment GLB assets must have a procedural fallback.');
if (!app.includes("p.group.traverse(o=>{") || !app.includes("o.userData.partRef=p;")) throw new Error('Every nested mesh must inherit its owning selectable part metadata.');


for (const required of ['engineering-view-lines','engineering-view-datasheets','lineListTable','lineSizingLine','lineSizingPressure','lineSizingTemperature','lineSizingID','lineSizingTarget','lineSizingVelocity','lineSizingRequiredID','datasheetEquipment','datasheetRequired','datasheetVendor']) {
  if (!html.includes('id="'+required+'"')) throw new Error('Missing REV 41 engineering document element: '+required);
}
for (const required of ['function renderEngineeringLineList()','function renderLineSizing()','function renderEquipmentDatasheet()','const ENGINEERING_LINES=','const EQUIPMENT_DATASHEETS=']) {
  if (!app.includes(required)) throw new Error('Missing REV 41 engineering calculation / datasheet logic: '+required);
}
for (const required of ['BG-101','BG-102','FG-101','BG-103A','BG-103B','BG-104','CD-101','CD-102','EL-301']) {
  if (!html.includes('data-line-row="'+required+'"')) throw new Error('Missing line-list entry: '+required);
}
if (!app.includes('const absolutePressure=101.325+gauge') || !app.includes('const actualFlow=flow.value*(temperatureK/273.15)*(101.325/absolutePressure)') || !app.includes('const velocity=(actualFlow/3600)/area')) throw new Error('Gas line calculator must convert standard to actual flow and calculate velocity from internal diameter.');
if (!html.includes('assuming ideal gas (Z = 1)') || !html.includes('Pₙ = 101.325 kPa(a)')) throw new Error('Gas line calculation assumptions must be visible to the learner.');
if (!app.includes("datasheetActionButton.dataset.datasheetAction==='3d'")) throw new Error('Datasheet must link to the corresponding 3D equipment.');
if (!css.includes('.engineering-line-layout') || !css.includes('.engineering-datasheet-layout') || !css.includes('@media(max-width:620px)')) throw new Error('REV 41 engineering document responsive styles are missing.');
console.log('REV 41 line list, line-sizing calculator and datasheet checks passed.');


if (!html.includes('viewport-fit=cover') || !html.includes('data-action="fullscreen"') || !html.includes('data-action="panel"')) throw new Error('REV 42 viewport-fit and screen controls are missing.');
if (!html.includes('class="info-panel is-closed"') || !html.includes('data-action="panel-close"')) throw new Error('Inspector must start as a closed contextual drawer.');
if (!css.includes('height:100dvh') || !css.includes('width:100vw;max-width:none') || !css.includes('position:fixed;inset:0;') || !css.includes('.info-panel.is-open') || !css.includes('grid-template-columns:64px minmax(0,1fr)')) throw new Error('REV 42 full-screen responsive viewport and inspector drawer styles are missing.');
if (!css.includes('.engineering-table th{padding:12px;font-size:11px') || !css.includes('.engineering-note{margin-top:14px;padding:12px 14px;font-size:12px')) throw new Error('Engineering document typography must be increased to readable sizes.');
for (const required of ['function setInspectorOpen(open,{focus=false,restoreFocus=false}={})','function toggleAppFullscreen()','function updateFullscreenButton()','if(action===\'panel\')','if(action===\'fullscreen\')','setInspectorOpen(true)']) if (!app.includes(required)) throw new Error('REV 42 responsive control behaviour is missing: '+required);
console.log('REV 42 full-screen layout, inspector drawer and readable type checks passed.');

if (!css.includes('position:fixed;inset:0;') || !css.includes('@media(max-width:380px)')) throw new Error('REV 42.1 fixed viewport and compact mobile header styles are missing.');
if (!css.includes('@media(max-width:380px)') || !css.includes('position:fixed;inset:0;')) throw new Error('REV 42.1 compact mobile and fixed viewport styles are missing.');
console.log('REV 42.1 compact / portrait / landscape viewport checks passed.');


if (!html.includes('id="panelScrim"') || !html.includes('id="panelCloseButton"') || !html.includes('class="info-panel is-closed"') || !html.includes('aria-hidden="true" inert')) throw new Error('REV 43 contextual inspector drawer markup is incomplete.');
for (const token of ['function setInspectorOpen(open,{focus=false,restoreFocus=false}={})','function scheduleResize()','new ResizeObserver(scheduleResize)','window.visualViewport?.addEventListener(\'resize\',scheduleResize']) if (!app.includes(token)) throw new Error('REV 43 drawer accessibility / viewport resize implementation missing: '+token);
if (!app.includes("$('panelCloseButton')?.focus({preventScroll:true});") || app.includes("requestAnimationFrame(()=> $('panelCloseButton')?.focus({preventScroll:true}));")) throw new Error('Inspector keyboard focus must move immediately without waiting for a 3D animation frame.');
console.log('Inspector focus handoff is synchronous and independent of 3D render timing.');
if (!app.includes('setInspectorOpen(false,{restoreFocus:true})') || !app.includes('setInspectorOpen(!inspectorOpen,{focus:!inspectorOpen,restoreFocus:inspectorOpen})')) throw new Error('REV 43 inspector focus restoration behavior is missing.');
if (!css.includes('.panel-scrim.is-open') || !css.includes('prefers-reduced-motion:reduce') || !css.includes('position:sticky;top:46px;z-index:6;')) throw new Error('REV 43 drawer backdrop, persistent inspector tabs and reduced-motion styling are missing.');
if (!app.includes('setInspectorOpen(false,{restoreFocus:true})') || !app.includes('new ResizeObserver(scheduleResize)')) throw new Error('REV 43 inspector and renderer behavior is missing.');
console.log('REV 43 drawer accessibility, backdrop and viewport-resize checks passed.');

if (!css.includes('top:0;right:0;bottom:0;left:64px') || !css.includes('.panel-scrim{left:52px}')) throw new Error('REV 43 tool rail must remain accessible while the inspector scrim is open.');
console.log('REV 43 tool-rail accessibility beside the inspector backdrop passed.');

if (!landing.includes('<title>Landfill to Energy')) throw new Error('Main landing page title is missing.');
for (const required of ['id="process"','id="systems"','id="faq"','src="./experience.html?embed=1"','href="./experience.html"','data-story-step','data-model-target="landfill"','lfg-story-focus']) {
  if (!landing.includes(required)) throw new Error('Missing landing page feature: ' + required);
}
if (!embedCss.includes('html.embed-mode .viewport') || !embedCss.includes('html.embed-mode .topbar')) throw new Error('Canvas-only embedded 3D layout is missing.');
console.log('Story landing page and embedded 3D experience checks passed.');


for (const required of [
  "const hallObstructionShell=new THREE.Group()",
  "hallObstructionShell.visible=false",
  "document.documentElement.dataset.storyScene='cutaway'",
  "controls.autoRotateSpeed=.48",
  "controls.addEventListener('start'",
  "controls.addEventListener('end'",
  "function setStoryAutoRotate(enabled)",
  "function scheduleStoryAutoRotateResume(delay=1900)",
  "new URLSearchParams(location.search).get('tour')==='1'",
  "startProcessTour()"
]) {
  if (!app.includes(required)) throw new Error('Missing story cutaway / auto-rotation / process-tour feature: ' + required);
}


const focusComponentBlock = app.slice(app.indexOf('function focusComponent(c){'), app.indexOf('function setStoryAutoRotate'));
if (!focusComponentBlock.includes('beginStoryCameraMove(c.id)') || focusComponentBlock.includes('dataset.storyTarget=id')) throw new Error('Embedded component selection must use a valid component id and smooth camera transition.');
for (const token of [
  'function setStoryAutoRotatePreference(enabled)',
  "event.data?.type==='lfg-story-rotate'",
  'storyAutoRotatePreference&&storyMotionAllowed',
  'document.documentElement.dataset.storyAutoRotate=active?',
  'controls.autoRotateSpeed=.48'
]) if (!app.includes(token)) throw new Error('Story auto-rotation preference / parent control is incomplete: '+token);
for (const token of ['id="storyRotateToggle"','storyRotateToggle','sendStoryRotation()','lfg-story-rotate']) if (!landing.includes(token)) throw new Error('Landing preview rotation control is missing: '+token);

for (const token of [
  "initialHallShellVisible:hallObstructionShell.visible",
  "hallObstructionShell.visible=false",
  "document.documentElement.dataset.processTourCutaway='on'",
  "hallObstructionShell.visible=s.initialHallShellVisible",
  "document.documentElement.dataset.processTourCutaway='off'",
  "type:'lfg-story-selection'",
]) if (!app.includes(token)) throw new Error('Process Tour cutaway / preview equipment selection is incomplete: '+token);
if (!landing.includes('id="storySelectionLabel"') || !landing.includes("event.data?.type !== 'lfg-story-selection'")) throw new Error('Story preview equipment selection label is missing.');

if (html.includes(String.fromCharCode(92)+'n')) throw new Error('Literal backslash-n must not appear between HTML head tags.');
if (!html.includes('style.css?v=20261225-58') || !html.includes('app.js?v=20261225-63')) throw new Error('Engineering Lab cache versions must be deterministic.');

for (const token of [
  "function syncHallCutawayButton()",
  "function toggleHallCutaway()",
  "hallObstructionShell.visible=!hallCutawayActive",
  "document.documentElement.dataset.hallCutaway=hallCutawayActive?'on':'off'",
  "if(hallCutawayActive){",
  "if(action==='wall-cutaway'){toggleHallCutaway();return;}"
]) if (!app.includes(token)) throw new Error('Manual Lab Cutaway logic missing: '+token);
if (!html.includes('data-action="wall-cutaway"') || !css.includes('.small-tool[aria-pressed="true"]')) throw new Error('Manual Cutaway button styling/markup missing.');

for (const token of [
  'let inspectorOpenBeforeEngineering=false;',
  'if(!engineeringDeskOpen)inspectorOpenBeforeEngineering=inspectorOpen;',
  'const restoreInspector=inspectorOpenBeforeEngineering;',
  'inspectorOpenBeforeEngineering=false;',
  'if(restoreInspector)setInspectorOpen(true,{focus:true});'
]) if (!app.includes(token)) throw new Error('Engineering Workbench inspector-state restoration is missing: '+token);
if (!fs.readFileSync(path.join(root,'tests/browser-smoke.mjs'),'utf8').includes('Closing Engineering Workbench must restore the inspector state')) throw new Error('Inspector restoration is not covered by the browser smoke test.');
console.log('Engineering Workbench restores the previous inspector state and is covered by browser smoke tests.');

const buildPlantHtml = fs.readFileSync(path.join(root,'build-plant.html'),'utf8');
for (const token of [
  'Build your plant','data-route="recovery"','data-route="power"',
  'data-component-focus="landfill"','data-component-focus="transformer"',
  'experience.html?embed=1&amp;builder=1','lfg-builder-route','lfg-builder-focus',
  'lfg-builder-overview','lfg-builder-labels'
]) if (!buildPlantHtml.includes(token)) throw new Error('Build Your Plant configurator is incomplete: '+token);
if (!buildPlantHtml.includes("main:['landfill','pipe','blower','flare'],branch:[]") || !buildPlantHtml.includes("main:['landfill','pipe','blower','treatment','engine','transformer'],branch:['flare']")) throw new Error('Gas Recovery / Gas to Power Flare routing is not distinguished correctly.');
for (const token of ['id="summaryCountNote"','id="branchTitle"','id="branchDescription"',"routeId==='recovery'?'รวม Flare ซึ่งเป็นปลายทางหลัก","routeId==='recovery'?'Primary destination · Flare'"]) if (!buildPlantHtml.includes(token)) throw new Error('Route-specific Flare destination explanation is missing: '+token);
console.log('Gas Recovery Flare endpoint and Gas to Power safety branch logic checks passed.');
for (const token of [
  'const initialInspectorOpen=inspectorOpen;',
  'if(initialInspectorOpen)setInspectorOpen(false);',
  'initialHallShellVisible:hallObstructionShell.visible,initialInspectorOpen',
  'if(s.initialInspectorOpen)setInspectorOpen(true,{focus:true});'
]) if (!app.includes(token)) throw new Error('Process Tour inspector / scrim state handling is missing: '+token);
if (!fs.readFileSync(path.join(root,'tests/browser-smoke.mjs'),'utf8').includes('Process Tour must remove the inspector scrim')) throw new Error('Process Tour inspector scrim handling is not covered by browser smoke tests.');
console.log('Process Tour inspector close/restore behavior and scrim interaction checks passed.');

for (const required of [
  'function setStoryCameraTransition(move)',
  'function finishStoryCameraTransition(move)',
  'const restoreMinDistance=storyCameraTransition?.minDistance??controls.minDistance',
  'const restoreMaxDistance=storyCameraTransition?.maxDistance??controls.maxDistance',
  "document.documentElement.dataset.storyCameraState='moving'",
  "document.documentElement.dataset.storyCameraState='idle'",
  'move.fallbackTimer=window.setTimeout(()=>finishStoryCameraTransition(move)',
  'if(raw>=1)finishStoryCameraTransition(move)'
]) if (!app.includes(required)) throw new Error('Embedded camera transition recovery / observable state is missing: '+required);
if (!fs.readFileSync(path.join(root,'tests/browser-smoke.mjs'),'utf8').includes("dataset.storyCameraState === 'idle'")) throw new Error('Embedded camera transition completion is not covered by browser smoke tests.');
console.log('Embedded camera transitions, recovery timeout and observable completion state checks passed.');

if (!buildPlantHtml.includes("const routeStep=activeRoute().main.indexOf(id);if(routeStep>=0){stepIndex=routeStep;renderSteps();}")) throw new Error('Equipment library focus must synchronize the active process step.');
console.log('Builder equipment-library selection and process-step synchronization checks passed.');

for (const token of [
  "const builderEmbedMode = new URLSearchParams(location.search).has('builder')",
  'function clearBuilderRouteHighlights()','function setBuilderRouteHighlights(mainIds=[],branchIds=[])',
  "event.data?.type==='lfg-builder-route'","event.data?.type==='lfg-builder-focus'","event.data?.type==='lfg-builder-overview'"
]) if (!app.includes(token)) throw new Error('Build Your Plant 3D integration is incomplete: '+token);
if (!html.includes('builder-mode')) throw new Error('Engineering Lab builder embed mode is missing.');

for (const token of [
  'function animateUiEntry(node)',
  "animateUiEntry(card.querySelector('.tour-machine-card'))",
  "animateUiEntry(card.querySelector('.tour-part-focus'))",
  "animateUiEntry($('tab-'+name))",
  "animateUiEntry($('engineering-view-'+tab))",
  "$('tourStepCount').textContent='ขั้นตอน "
]) if (!app.includes(token)) throw new Error('Process Tour / Engineering Lab view transition is missing: '+token);
for (const token of [
  '.process-tour-card h2{',
  'font-size:22px;',
  '#tourMachineWhat{',
  'font-size:14px;',
  'max-height:min(68vh,680px)',
  '.ui-view-enter{',
  '@keyframes uiViewEnter',
  '@media(prefers-reduced-motion:reduce)'
]) if (!css.includes(token)) throw new Error('Readable Process Tour typography / UI transition styling is missing: '+token);
for (const token of [
  'ขั้นตอน 01 / 08',
  'อุปกรณ์ที่กำลังดู',
  '<small>รับเข้า</small>',
  '<small>ส่งต่อ</small>'
]) if (!html.includes(token)) throw new Error('Plain-language Process Tour labels are missing: '+token);
for (const token of [
  'function animateBuilderEntry(node)',
  'animateBuilderEntry(stepList)',
  'animateBuilderEntry(caption)',
  "animateBuilderEntry(document.querySelector('.route-options'))",
  '.builder-content-enter{animation:builderContentEnter'
]) if (!buildPlantHtml.includes(token)) throw new Error('Builder route / equipment transition is missing: '+token);
const smokeSource=fs.readFileSync(path.join(root,'tests/browser-smoke.mjs'),'utf8');
for (const token of [
  'Process Tour text must be comfortably readable on desktop',
  'Process Tour typography must remain readable on a 390px mobile screen',
  'Switching inspector tabs must animate the new panel content',
  'Switching process routes must animate the route selection area'
]) if (!smokeSource.includes(token)) throw new Error('Browser coverage for readable animated UI is missing: '+token);
console.log('Process Tour typography, plain-language labels and animated view transitions checks passed.');

// REV 47 — actual-vs-potential power, engineering cross-reference audit, Tour transport and touch explorer.
for (const required of [
  'function auditEngineeringReferences()',
  "document.documentElement.dataset.engineeringAudit='passed'",
  'actualGross=engineRunning?gross:0',
  'actualFlareGas=engineRunning?flareGas:flow',
  'const actualFlareGas=running?totalGas*flareShare:totalGas',
  'balanceActualGross','balanceActualNet',
  'function syncProcessTourControls()','function navigateProcessTour(direction)',
  'data-tour-control=',
  'function resetWalkTouchControls()','function updateWalkTouchMove(event)',
  'data-walk-touch-action="jump"'
]) if (!app.includes(required) && !html.includes(required)) throw new Error('REV 47 engineering / interaction implementation missing: '+required);
for (const required of ['id="actualPowerOutput"','id="actualNetPowerOutput"','id="actualPowerNote"','id="balanceActualGross"','id="balanceActualNet"','data-tour-control="prev"','data-tour-control="next"','id="tourSpeed"','id="walkTouchControls"','id="walkTouchMovePad"','id="walkTouchLookPad"']) {
  if (!html.includes(required)) throw new Error('REV 47 user interface element missing: '+required);
}
for (const required of ['.tour-playback{','.walk-touch-controls{','@media(pointer:coarse)']) {
  if (!css.includes(required)) throw new Error('REV 47 responsive controls styling missing: '+required);
}
const browserSmokeSource=fs.readFileSync(path.join(root,'tests/browser-smoke.mjs'),'utf8');
for (const required of ['Actual generation must remain zero while the training engine is STOPPED','Process Tour pause control must pause the running sequence','Touch joystick pointer movement must update virtual walk input']) {
  if (!browserSmokeSource.includes(required)) throw new Error('REV 47 browser coverage missing: '+required);
}
console.log('REV 47 actual power state, process tour transport, engineering references and touch controls checks passed.');


// REV 48 — Keep the walk HUD reachable while the inspector remains open.
for (const required of [
  "scrim.classList.toggle('walk-through',inspectorOpen&&walkMode)",
  "$('panelScrim')?.classList.remove('walk-through')",
  '.panel-scrim.is-open.walk-through{opacity:0;pointer-events:none}'
]) {
  if (!app.includes(required) && !css.includes(required)) throw new Error('REV 48 walk / inspector overlay handling is missing: '+required);
}
for (const required of [
  'Inspector must remain open and usable while walking when it was already open',
  'Inspector backdrop must enter walk-through mode so it cannot block walk HUD controls',
  'Inspector backdrop must return to normal close behavior after walking'
]) if (!smokeSource.includes(required)) throw new Error('REV 48 browser coverage missing: '+required);
console.log('REV 48 walk HUD remains interactive with the inspector open and restores the inspector backdrop after exit.');


// REV 49 — Place the walk exit in the top bar so the inspector drawer cannot cover it.
for (const required of [
  "classList.add('walk-mode-active')",
  "classList.remove('walk-mode-active')",
  'class="header-action walk-exit-header"'
]) if (!app.includes(required) && !html.includes(required)) throw new Error('REV 49 accessible walk exit action is missing: '+required);
for (const required of [
  '.app-shell.walk-mode-active .walk-exit-header{display:inline-flex}',
  '.app-shell.walk-mode-active .walk-launch{display:none}'
]) if (!css.includes(required)) throw new Error('REV 49 walk header styling is missing: '+required);
for (const required of [
  'A walk exit action must remain visible in the top bar above the mobile inspector drawer',
  'The top-bar walk exit action must hide after leaving walk mode'
]) if (!smokeSource.includes(required)) throw new Error('REV 49 browser coverage missing: '+required);
console.log('REV 49 walk exit remains accessible outside the mobile inspector drawer.');
