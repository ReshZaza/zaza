import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

const htmlIds = new Set([...html.matchAll(/\\bid="([^"]+)"/g)].map((m) => m[1]));
const jsIds = new Set([...app.matchAll(/\\$\\('([^']+)'\\)/g)].map((m) => m[1]));
const missingIds = [...jsIds].filter((id) => !htmlIds.has(id));
if (missingIds.length) {
  throw new Error('Missing HTML element IDs referenced from app.js: ' + missingIds.join(', '));
}
console.log('UI wiring check passed: ' + jsIds.size + ' referenced IDs exist.');

for (const required of ['data-walk-view="first"', 'data-walk-view="third"']) {
  if (!html.includes(required)) throw new Error('Missing explorer view control: ' + required);
}
for (const required of ['function getWalkCameraPose()', 'function setWalkView(mode)', 'function walkForwardVector()', 'const flareRoute=tube(', 'const powerRoute=tube(']) {
  if (!app.includes(required)) throw new Error('Missing explorer/process feature: ' + required);
}
console.log('Dual-view controls and connected process routes check passed.');
if (!app.includes("playerAvatar.root.position.set(5,walkFloorHeight(5,6.5),6.5)")) throw new Error('Explorer spawn must be inside the front hall aisle.');
if (!app.includes("walkYaw=0;walkPitch=.02")) throw new Error('Explorer must face the front entrance on spawn.');
if (!app.includes("tailSegments")) throw new Error('Mecha explorer tail articulation is missing.');
if (!html.includes("app.js?v=20261214-08") || !html.includes("style.css?v=20261214-08")) throw new Error('Cache-busted assets are missing.');
if (!app.includes("new THREE.PerspectiveCamera(38, 1")) throw new Error('Closer default camera framing is missing.');
if (!app.includes("component.group.scale.setScalar(1.12)")) throw new Error('Larger process models are missing.');
if (!app.includes("const looker=new THREE.PerspectiveCamera()")) throw new Error('Walk camera must use camera-forward orientation, not Object3D-forward orientation.');
if (!app.includes("addGround();addRoadsAndCity();createTraffic();addPlantFoundation();")) throw new Error('Roads, landscaping and traffic must be present in the site scene.');
if (!app.includes("addFacilityHall();addWorkerNPCs();loadWorldAssets();")) throw new Error('Decorative GLB environment models must load.');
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
