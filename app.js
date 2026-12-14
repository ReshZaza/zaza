import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const $ = (id) => document.getElementById(id);
const host = $('scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#081722');
scene.fog = new THREE.Fog('#081722', 27, 70);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150);
camera.position.set(17, 13, 20);

const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
host.appendChild(renderer.domElement);
const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.inset = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
labelRenderer.domElement.style.zIndex = '2';
host.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = .06;
controls.target.set(0, 1.1, 0);
controls.minDistance = 9;
controls.maxDistance = 38;
controls.maxPolarAngle = Math.PI * .48;

scene.add(new THREE.HemisphereLight('#c9e9ff','#263a35',2.0));
const keyLight = new THREE.DirectionalLight('#f5fbff',3.1);
keyLight.position.set(8,16,10); keyLight.castShadow=true; keyLight.shadow.mapSize.set(2048,2048); scene.add(keyLight);
const fillLight = new THREE.DirectionalLight('#4f9fba',1.5); fillLight.position.set(-12,7,-8); scene.add(fillLight);
const rimLight = new THREE.PointLight('#56dcb4',65,35); rimLight.position.set(0,6,4); scene.add(rimLight);

const mat = (color, metalness=.25, roughness=.5, emissive=null) => new THREE.MeshStandardMaterial({color,metalness,roughness, ...(emissive?{emissive:new THREE.Color(emissive),emissiveIntensity:.35}:{})});
const M = {
  ground:mat('#1c3034',.15,.92), concrete:mat('#697c80',.25,.76), soil:mat('#514b3c',0,.98),
  grass:mat('#56745b',0,.95), dark:mat('#172932',.45,.55), steel:mat('#80949b',.75,.3),
  tank:mat('#b2c3c5',.55,.32), pipe:mat('#d8ad56',.55,.32), gas:mat('#e5bf69',.4,.28,'#a36d17'),
  blue:mat('#4d98c5',.4,.3), green:mat('#399d7c',.35,.38), red:mat('#cf7051',.35,.4),
  white:mat('#e3e9e7',.25,.32), black:mat('#101a20',.2,.6), glass: new THREE.MeshStandardMaterial({color:'#4a9aab',metalness:.35,roughness:.2,transparent:true,opacity:.48}),
  yellow:mat('#e8b84f',.3,.38), power:mat('#66b6f0',.35,.26,'#1c70b2')
};
const root = new THREE.Group(); scene.add(root);
const components = [];
const clickable = [];
const particles = [];
const paths = [];
const labelObjects = [];
let selected = null, exploded = false, labelsOn = true, playing = true, tourIndex = 0;
const v = (x,y,z)=>new THREE.Vector3(x,y,z);

function mesh(geometry, material, parent, pos=[0,0,0], name=''){
  const o=new THREE.Mesh(geometry,material); o.position.set(...pos); o.castShadow=true; o.receiveShadow=true; if(name)o.name=name; parent.add(o); return o;
}
function box(parent,pos,size,material,name=''){return mesh(new THREE.BoxGeometry(...size),material,parent,pos,name)}
function cyl(parent,pos,r1,r2,h,material,segments=24){return mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material,parent,pos)}
function pipeBetween(parent,a,b,r,material= M.pipe){
  const A=v(...a),B=v(...b),d=new THREE.Vector3().subVectors(B,A);
  const o=cyl(parent,[(A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2],r,r,d.length(),material,12);
  o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize()); return o;
}
function line(points,material,r=.035){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>v(...p)));
  const tube=mesh(new THREE.TubeGeometry(curve,90,r,8,false),material,root);
  paths.push({curve,material}); return curve;
}
function addLabel(group,text,offset=[0,1.4,0]){
  const el=document.createElement('div'); el.className='model-label'; el.textContent=text;
  const obj=new CSS2DObject(el); obj.position.set(...offset); group.add(obj); labelObjects.push(obj); return obj;
}
function register(id,title,tag,summary,fn,equipment,metrics,group){
  group.userData.componentId=id; group.userData.title=title; group.userData.tag=tag; components.push({id,title,tag,summary,fn,equipment,metrics,group});
  group.traverse(o=>{if(o.isMesh){o.userData.componentId=id;clickable.push(o)}});
  return group;
}
function platform(){
  box(root,[0,-.25,0],[22,.5,15],M.ground);
  const grid=new THREE.GridHelper(22,22,'#42616a','#29434d'); grid.position.y=.015; grid.material.transparent=true;grid.material.opacity=.34;root.add(grid);
  box(root,[0,.02,0],[21.5,.08,14.5],M.dark);
  // concrete equipment plinths
  [[-2.4,.12,2.3,6.4,3.2],[4.8,.12,2.0,5.1,3.8],[7.3,.12,-3.4,3.2,2.4],[-6.6,.12,-2.4,4.2,3.2]].forEach(([x,y,z,sx,sz])=>box(root,[x,y,z],[sx,.2,sz],M.concrete));
}
platform();

function landfill(){
  const g=new THREE.Group();root.add(g);
  const geo=new THREE.SphereGeometry(1,36,20,0,Math.PI*2,0,Math.PI*.49);
  const mound=mesh(geo,M.soil,g,[-7,0,1]);mound.scale.set(4.7,2.6,3.6);
  const cap=mesh(new THREE.SphereGeometry(1,32,16,0,Math.PI*2,0,Math.PI*.48),M.grass,g,[-7,.23,1]);cap.scale.set(4.35,2.35,3.3);
  // landfill cut-face layers
  for(let i=0;i<5;i++){const layer=mesh(new THREE.TorusGeometry(3.3-i*.42,.055,6,48,Math.PI),mat(i%2?'#725c43':'#8b6949'),g,[-7,.42+i*.24,1]);layer.rotation.x=Math.PI/2;layer.scale.set(1,.7,1)}
  // gas wells
  for(let i=0;i<5;i++){
    const x=-9.8+(i%3)*2.2,z=-.3+Math.floor(i/3)*2.1;
    pipeBetween(g,[x,1.2,z],[x,3.8-(i%2)*.4,z],.075,M.gas);
    cyl(g,[x,3.85-(i%2)*.4,z],.12,.12,.12,M.yellow);
    pipeBetween(g,[x,2.0,z],[x+.45,2.15,z],.055,M.gas);
  }
  // well header
  pipeBetween(g,[-10.2,3.2,-.5],[-3.2,3.2,-.5],.09,M.gas);
  pipeBetween(g,[-10.2,3.2,1.6],[-3.2,3.2,1.6],.09,M.gas);
  pipeBetween(g,[-3.2,3.2,-.5],[-2.3,3.5,0],.1,M.gas);
  addLabel(g,'01  LANDFILL GAS',[-7,4.25,0]);
  register('landfill','หลุมฝังกลบและบ่อรวบรวมก๊าซ','GAS COLLECTION','ขยะอินทรีย์ภายในหลุมฝังกลบย่อยสลายภายใต้สภาวะไร้ออกซิเจน เกิดก๊าซชีวภาพที่มีมีเทนและคาร์บอนไดออกไซด์เป็นองค์ประกอบหลัก', 'บ่อรวบรวมก๊าซแนวดิ่งเชื่อมต่อกับท่อสาขาและท่อเมน เพื่อนำก๊าซเข้าสู่ระบบดูดและปรับสภาพ','บ่อดักก๊าซ · ท่อแนวดิ่ง · ท่อ Header · ชั้นคลุมหลุม',['680','—'],g);
}
function pipeNetwork(){
  const g=new THREE.Group();root.add(g);
  line([[-3,3.35,.2],[-1.8,3.35,.2],[-1.8,1.1,.2],[1.5,1.1,.2],[2.8,1.1,.2]],M.pipe,.095);
  line([[-1.8,1.1,.2],[.1,1.1,2.0],[2.2,1.1,2.0]],M.pipe,.065);
  // supports
  [[-1.7,.6,.2],[.1,.6,2],[2.3,.6,2]].forEach(([x,y,z])=>{box(g,[x,y,z],[.12,.8,.12],M.steel);box(g,[x,y-.35,z],[.42,.08,.35],M.dark)});
  // flanges and valve wheel
  cyl(g,[-.35,1.1,.2],.19,.19,.12,M.steel).rotation.z=Math.PI/2;
  const wheel=new THREE.Group();wheel.position.set(-.35,1.45,.2);g.add(wheel);
  const tor=mesh(new THREE.TorusGeometry(.22,.035,8,24),M.red,wheel);tor.rotation.x=Math.PI/2;
  pipeBetween(wheel,[0,-.25,0],[0,.1,0],.045,M.steel);
  addLabel(g,'02  GAS HEADER',[-.8,2.1,1]);
  register('pipe','ระบบท่อรวบรวมก๊าซ','GAS HEADER','เครือข่ายท่อรวบรวมก๊าซจากบ่อแนวดิ่งเข้าสู่ท่อเมน ควรมีความลาดเอียงและจุดระบายคอนเดนเสทตามการออกแบบจริง','ท่อสาขาเชื่อมต่อเข้าท่อเมน มีวาล์วแยกส่วนและจุดตรวจวัด เพื่อควบคุมการไหลและบำรุงรักษา','ท่อ HDPE/เหล็ก · วาล์ว · จุดเก็บตัวอย่าง · จุดระบายคอนเดนเสท',['680','3.2'],g);
}
function blower(){
  const g=new THREE.Group();root.add(g);
  box(g,[0,.85,0],[2.1,1.2,1.5],M.blue);
  box(g,[0,1.48,0],[1.8,.12,1.25],M.steel);
  // blower housing
  cyl(g,[-.2,1.65,0],.62,.62,.62,M.steel,32).rotation.z=Math.PI/2;
  cyl(g,[-.2,1.65,.34],.37,.37,.08,M.dark,32).rotation.x=Math.PI/2;
  for(let i=0;i<8;i++){const a=i*Math.PI/4;box(g,[-.2+Math.cos(a)*.22,1.65+Math.sin(a)*.22,.39],[.3,.045,.035],M.gas).rotation.z=a}
  cyl(g,[.78,1.4,0],.25,.25,.55,M.dark).rotation.z=Math.PI/2;
  box(g,[0,.2,0],[2.5,.18,1.8],M.concrete);
  addLabel(g,'03  BLOWER / BOOSTER',[0,2.5,0]);
  register('blower','เครื่องเป่าก๊าซ / Gas Booster','GAS BOOSTER','สร้างความดันต่างเพื่อดูดก๊าซจากหลุมฝังกลบและส่งผ่านชุดปรับปรุงคุณภาพก๊าซ โดยต้องควบคุมการรั่วและสภาวะการทำงาน','ชุดใบพัดหรือ Roots blower ขับด้วยมอเตอร์ พร้อมวาล์วกันกลับและเครื่องมือวัดความดัน','Blower · มอเตอร์ · Check valve · Pressure gauge',['680','4.8'],g);
}
function treatment(){
  const g=new THREE.Group();root.add(g);
  // knockout vessel
  const v1=new THREE.Group();g.add(v1);v1.position.set(-1.0,0,0);
  cyl(v1,[0,1.25,0],.58,.58,1.8,M.tank,32);
  mesh(new THREE.SphereGeometry(.58,32,16,0,Math.PI*2,0,Math.PI/2),M.tank,v1,[0,2.15,0]);
  mesh(new THREE.SphereGeometry(.58,32,16,0,Math.PI*2,Math.PI/2,Math.PI/2),M.tank,v1,[0,.35,0]);
  cyl(v1,[0,2.42,0],.12,.12,.22,M.dark);
  // filter vessel
  const v2=new THREE.Group();g.add(v2);v2.position.set(1.05,0,0);
  cyl(v2,[0,1.1,0],.48,.48,1.55,M.white,32);
  cyl(v2,[0,1.95,0],.5,.5,.18,M.steel);
  cyl(v2,[0,.3,0],.5,.5,.18,M.steel);
  for(let i=0;i<3;i++)box(v2,[0,.75+i*.32,.49],[.42,.08,.04],M.blue);
  // cooler coil / fan
  box(g,[2.1,.78,0],[.65,1.45,1.0],M.green);
  for(let i=0;i<4;i++)box(g,[2.1,.28+i*.3,.53],[.43,.07,.05],M.steel);
  // manifolds
  pipeBetween(g,[-1,2.25,0],[1.05,2.1,0],.065,M.pipe);
  pipeBetween(g,[1.05,1.9,0],[2.1,1.9,0],.065,M.pipe);
  box(g,[.4,.2,0],[4.2,.16,1.9],M.concrete);
  addLabel(g,'04  GAS TREATMENT',[.4,2.8,0]);
  register('treatment','ชุดปรับปรุงคุณภาพก๊าซ','GAS CONDITIONING','ลดความชื้นและสิ่งปนเปื้อนที่อาจส่งผลต่อเครื่องยนต์ เช่น หยดน้ำ ฝุ่น และสารประกอบบางชนิด ตามข้อกำหนดของผู้ผลิตเครื่องยนต์','ตัวอย่างแนวคิดประกอบด้วยถัง Knockout แยกของเหลว ตัวกรอง และชุดทำความเย็น/ควบแน่น โดยระบบจริงต้องออกแบบตามองค์ประกอบก๊าซ','Knockout drum · Filter vessel · Gas cooler · Drain pot',['650','-10'],g);
}
function flare(){
  const g=new THREE.Group();root.add(g);
  const base=cyl(g,[0,.32,0],.75,.75,.45,M.concrete);
  cyl(g,[0,2.15,0],.19,.28,3.3,M.steel,20);
  // guy wires
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;pipeBetween(g,[0,2.6,0],[Math.cos(a)*1.15,.25,Math.sin(a)*1.15],.018,M.white)}
  cyl(g,[0,3.95,0],.27,.2,.22,M.dark);
  const flame=new THREE.Group();g.add(flame);flame.position.y=4.55;
  const f1=mesh(new THREE.ConeGeometry(.24,1.05,16),mat('#ff8f4c',.1,.3,'#ff4c16'),flame,[0,0,0]);f1.scale.set(1,1.2,1);
  const f2=mesh(new THREE.ConeGeometry(.11,.63,16),mat('#ffcf69',.1,.25,'#ffc14f'),flame,[0,-.1,0]);f2.scale.set(1,1.1,1);
  g.userData.flame=flame;
  addLabel(g,'05  GAS FLARE',[0,5.5,0]);
  register('flare','ระบบเผาก๊าซส่วนเกิน (Flare)','SAFETY FLARE','เผาทำลายก๊าซส่วนเกินหรือก๊าซที่ไม่สามารถส่งเข้าเครื่องยนต์ได้ในช่วงที่ระบบไม่พร้อมใช้งาน เพื่อลดการปล่อยมีเทนโดยตรง','ประกอบด้วยท่อส่งก๊าซ หัวเผา ระบบจุดติดไฟ และอุปกรณ์ตรวจจับเปลวไฟ/ระบบนิรภัยตามข้อกำหนด','Flare stack · Burner tip · Ignition · Flame detector',['30','900'],g);
}
function engine(){
  const g=new THREE.Group();root.add(g);
  box(g,[0,.85,0],[3.0,1.3,1.9],M.dark);
  // engine block banks
  for(let i=0;i<4;i++){box(g,[-.9+i*.6,1.72,-.38],[.42,.75,.88],M.red);cyl(g,[-.9+i*.6,2.13,-.38],.18,.18,.08,M.steel)}
  // alternator
  cyl(g,[1.95,1.1,0],.68,.68,1.3,M.blue,32).rotation.z=Math.PI/2;
  cyl(g,[2.64,1.1,0],.5,.5,.12,M.steel,32).rotation.z=Math.PI/2;
  // exhaust pipe and radiator
  pipeBetween(g,[-1.2,2.05,.3],[-1.2,2.9,.3],.12,M.steel);
  pipeBetween(g,[-1.2,2.9,.3],[-.4,2.9,.3],.12,M.steel);
  box(g,[-1.2,1.0,1.1],[.8,1.4,.35],M.green);
  for(let i=0;i<5;i++)box(g,[-1.5+i*.15,1,1.3],[.025,1.05,.05],M.steel);
  box(g,[.4,.2,0],[4.5,.18,2.8],M.concrete);
  addLabel(g,'06  GAS ENGINE + GENERATOR',[.2,3.35,0]);
  register('engine','เครื่องยนต์ก๊าซและเครื่องกำเนิดไฟฟ้า','POWER GENERATION','เผาไหม้ก๊าซชีวภาพในเครื่องยนต์เพื่อเปลี่ยนพลังงานเคมีเป็นพลังงานกล จากนั้นเพลาขับหมุนเครื่องกำเนิดไฟฟ้าเพื่อผลิตพลังงานไฟฟ้า','ชุดเครื่องยนต์แบบใช้ก๊าซ พร้อมระบบจ่ายเชื้อเพลิง ระบบระบายความร้อน ระบบไอเสีย และ Alternator','Gas engine · Alternator · Radiator · Exhaust · Control panel',['500','38'],g);
}
function transformer(){
  const g=new THREE.Group();root.add(g);
  box(g,[0,.75,0],[1.8,1.25,1.45],M.yellow);
  for(let i=0;i<3;i++){cyl(g,[-.5+i*.5,1.55,0],.18,.18,.45,M.steel);cyl(g,[-.5+i*.5,1.85,0],.1,.1,.16,M.dark)}
  for(let i=0;i<5;i++)box(g,[.95,.75,-.55+i*.27],[.16,.9,.12],M.steel);
  box(g,[0,.12,0],[2.3,.18,1.9],M.concrete);
  // power cable toward edge
  pipeBetween(g,[-.9,1.7,0],[-2,2.4,0],.055,M.power);
  pipeBetween(g,[-2,2.4,0],[-2.6,2.4,0],.055,M.power);
  addLabel(g,'07  TRANSFORMER',[0,2.45,0]);
  register('transformer','หม้อแปลงและระบบส่งกำลังไฟฟ้า','POWER DISTRIBUTION','ปรับระดับแรงดันไฟฟ้าจากเครื่องกำเนิดให้เหมาะสมกับระบบจำหน่ายหรือโหลดปลายทาง พร้อมอุปกรณ์ป้องกันและตัดแยกวงจร','รับพลังงานจากเครื่องกำเนิดไฟฟ้าผ่านตู้สวิตช์เกียร์ ก่อนส่งเข้า Transformer และระบบจำหน่าย','Switchgear · Transformer · Protection relay · Metering',['0.4','500'],g);
}
landfill();pipeNetwork();blower();treatment();flare();engine();transformer();

// route lines for schematic flow: collection -> booster -> treatment -> engine -> transformer
const gasCurve=line([[-3.2,1.35,.2],[-1.6,1.1,.2],[0,1.1,.1],[1.8,1.3,.1],[3.2,1.2,0],[4.1,1.15,-1.1]],M.gas,.045);
const flareCurve=line([[1.5,1.1,.2],[3.3,1.1,.2],[5.9,1.0,-3.2]],M.red,.035);
const powerCurve=line([[5.0,1.5,1.6],[6.5,1.9,1.2],[7.7,1.8,-.4]],M.power,.04);
function makeParticle(curve,color,speed,offset){const p=mesh(new THREE.SphereGeometry(.09,12,12),mat(color,.2,.2,color),root);particles.push({mesh:p,curve,speed,offset});}
for(let i=0;i<16;i++)makeParticle(gasCurve,'#f4c76c',.055,i/16);
for(let i=0;i<8;i++)makeParticle(powerCurve,'#72c4ff',.07,i/8);
for(let i=0;i<6;i++)makeParticle(flareCurve,'#ff8a59',.045,i/6);

// Place major groups across plant footprint
const layout={landfill:[0,0,0],pipe:[0,0,0],blower:[-.2,0,-.6],treatment:[2.2,0,2.1],flare:[6.7,0,-3.6],engine:[5.3,0,2.1],transformer:[8.2,0,-.3]};
for(const c of components){c.group.position.add(v(...layout[c.id]));c.original=c.group.position.clone();c.group.traverse(o=>{if(o.isMesh&&o.material?.emissiveIntensity!==undefined)o.material=o.material.clone()})}

function updatePanel(c){
  selected=c;
  components.forEach(item=>item.group.traverse(o=>{if(o.isMesh&&o.material?.emissive){o.material.emissive.set('#000000');o.material.emissiveIntensity=.12;}}));
  if(c)c.group.traverse(o=>{if(o.isMesh&&o.material?.emissive){o.material.emissive.set('#257d68');o.material.emissiveIntensity=.65;}});
  if(!c){$('detailTag').textContent='SYSTEM OVERVIEW';$('detailTitle').textContent='ภาพรวมระบบ';$('detailSummary').textContent='เลือกอุปกรณ์บนโมเดลเพื่อเรียนรู้หน้าที่และลำดับการทำงานของระบบ';$('detailFunction').textContent='รวบรวมก๊าซจากหลุมฝังกลบ ปรับปรุงคุณภาพก๊าซ และเปลี่ยนพลังงานในก๊าซเป็นพลังงานไฟฟ้า';$('detailEquipment').innerHTML='<li>ระบบรวบรวมก๊าซ</li><li>ระบบปรับปรุงคุณภาพก๊าซ</li><li>ระบบผลิตและส่งจ่ายไฟฟ้า</li>';$('panelIndex').textContent='00 / 07';$('metricOne').textContent='680';$('metricTwo').textContent='4.8';$('metricOneLabel').textContent='อัตราการไหล';$('metricOneUnit').textContent='Nm³/h';$('metricTwoLabel').textContent='ความดัน';$('metricTwoUnit').textContent='kPa';return;}
  $('detailTag').textContent=c.tag;$('detailTitle').textContent=c.title;$('detailSummary').textContent=c.summary;$('detailFunction').textContent=c.fn;
  $('detailEquipment').innerHTML=c.equipment.split(' · ').map(x=>'<li>'+x+'</li>').join('');
  $('panelIndex').textContent=String(components.indexOf(c)+1).padStart(2,'0')+' / 07';
  $('metricOne').textContent=c.metrics[0];$('metricTwo').textContent=c.metrics[1];
  const meta={
    landfill:[['อัตราการไหลก๊าซ','มีเทน'],['Nm³/h','%']],
    pipe:[['อัตราการไหล','ความดัน'],['Nm³/h','kPa']],
    blower:[['อัตราการไหล','แรงดันส่ง'],['Nm³/h','kPa']],
    treatment:[['ก๊าซหลังบำบัด','จุดน้ำค้าง'],['Nm³/h','°C']],
    flare:[['ก๊าซส่วนเกิน','อุณหภูมิเปลวไฟ'],['Nm³/h','°C']],
    engine:[['กำลังไฟฟ้า','ประสิทธิภาพ'],['kW','%']],
    transformer:[['แรงดันด้านออก','กำลังปรากฏ'],['kV','kVA']]
  };
  const m=meta[c.id]||[['ค่าจำลอง','ค่าจำลอง'],['—','—']];
  $('metricOneLabel').textContent=m[0][0];$('metricTwoLabel').textContent=m[0][1];
  $('metricOneUnit').textContent=m[1][0];$('metricTwoUnit').textContent=m[1][1];
}
updatePanel(null);

const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown',(e)=>{const rect=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(clickable,false);if(hits.length){const id=hits[0].object.userData.componentId;const c=components.find(x=>x.id===id);if(c){updatePanel(c);$('sceneStatus').textContent='SELECTED: '+c.id.toUpperCase();}}});

function setExploded(on){
  exploded=on;
  const offsets={landfill:[-1,1.0,0],pipe:[-1.2,.55,0],blower:[0,.9,-.7],treatment:[1,1.0,.5],flare:[1.0,1.3,-.5],engine:[0,.9,1.0],transformer:[1.4,1.0,0]};
  components.forEach(c=>{const target=on?c.original.clone().add(v(...offsets[c.id])):c.original.clone();c.group.userData.target=target;});
  document.querySelectorAll('[data-action="explode"]').forEach(b=>b.classList.toggle('active',on));
  $('sceneStatus').textContent=on?'EXPLODED VIEW':'ASSEMBLED VIEW';
}
function setLabels(on){labelsOn=on;labelObjects.forEach(o=>o.element.style.display=on?'block':'none');document.querySelectorAll('[data-action="labels"]').forEach(b=>b.classList.toggle('active',on));}
function setView(mode){
  if(mode==='top'){camera.position.set(0,26,.1);controls.target.set(0,0,0)}
  else if(mode==='side'){camera.position.set(0,8,26);controls.target.set(0,1,0)}
  else {camera.position.set(17,13,20);controls.target.set(0,1,0)}
  controls.update();
}
function nextTour(){
  const c=components[tourIndex%components.length];updatePanel(c);
  const offset=new THREE.Vector3(6,4,7);camera.position.copy(c.group.position.clone().add(offset));controls.target.copy(c.group.position.clone().add(v(0,1,0)));controls.update();
  tourIndex++;$('processLabel').textContent='นำชม: '+c.title;$('timelineProgress').style.width=(tourIndex/components.length*100)+'%';
}
function action(a){
  if(a==='explode')setExploded(!exploded);
  if(a==='overview'){updatePanel(null);setExploded(false);setView('fit')}
  if(a==='labels')setLabels(!labelsOn);
  if(a==='tour')nextTour();
  if(a==='reset'){setExploded(false);setView('fit');updatePanel(null)}
  if(a==='top'||a==='side')setView(a);
  if(a==='play'){playing=!playing;$('playButton').innerHTML=playing?'<span>Ⅱ</span> หยุดภาพเคลื่อนไหว':'<span>▶</span> เล่นภาพเคลื่อนไหว';$('sceneStatus').textContent=playing?'ANIMATION RUNNING':'ANIMATION PAUSED'}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b)action(b.dataset.action)});

const clock=new THREE.Clock();
function resize(){const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);labelRenderer.setSize(w,h)}
window.addEventListener('resize',resize);resize();
let frames=0,lastFps=performance.now();
function animate(){
  requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);controls.update();
  if(playing){
    const t=clock.elapsedTime;
    particles.forEach(p=>{const u=(t*p.speed+p.offset)%1;p.mesh.position.copy(p.curve.getPointAt(u));});
    const flame=components.find(c=>c.id==='flare')?.group.userData.flame;if(flame){flame.scale.y=.92+Math.sin(t*8)*.12;flame.scale.x=.92+Math.sin(t*11)*.09}
    $('timelineProgress').style.width=(Math.abs(Math.sin(t*.18))*100)+'%';
  }
  components.forEach(c=>{if(c.group.userData.target)c.group.position.lerp(c.group.userData.target,1-Math.pow(.002,dt));});
  renderer.render(scene,camera);labelRenderer.render(scene,camera);
  frames++;const now=performance.now();if(now-lastFps>1000){$('fps').textContent=String(Math.min(60,Math.round(frames*1000/(now-lastFps))));frames=0;lastFps=now;}
}
animate();
$('loading').classList.add('hidden');
