import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = (id) => document.getElementById(id);
const builderEmbedMode = new URLSearchParams(location.search).has('builder');
const host = $('scene');
const partExplorerNode = $('part-explorer');
const partExplorerHome = partExplorerNode?.parentNode;
const partExplorerHomeNext = partExplorerNode?.nextSibling || null;
const scene = new THREE.Scene();
const sceneTone = builderEmbedMode ? '#efede2' : '#b7d0da';
scene.background = new THREE.Color(sceneTone);
scene.fog = new THREE.Fog(sceneTone, 120, 230);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 280);
camera.position.set(82, 92, 88);
const renderer = new THREE.WebGLRenderer({antialias:!builderEmbedMode, alpha:false});
// The Builder preview is embedded beside live controls: cap its GPU cost while
// keeping the full-quality shadowed renderer in the standalone Engineering Lab.
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, builderEmbedMode?1.15:1.6));
renderer.shadowMap.enabled = !builderEmbedMode;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
host.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.style.position='absolute';
labelRenderer.domElement.style.inset='0';
labelRenderer.domElement.style.pointerEvents='none';
labelRenderer.domElement.style.zIndex='2';
host.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping=true;
controls.dampingFactor=.055;
controls.target.set(0,0.5,0);
controls.minDistance=7;
controls.maxDistance=210;
controls.maxPolarAngle=Math.PI*.47;

scene.add(new THREE.HemisphereLight('#eefaff','#526747',2.0));
const sun=new THREE.DirectionalLight('#fff4df',3.0);
sun.position.set(-28,48,22);
sun.castShadow=!builderEmbedMode;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-62;sun.shadow.camera.right=62;sun.shadow.camera.top=62;sun.shadow.camera.bottom=-62;
sun.shadow.camera.near=.5;sun.shadow.camera.far=150;
sun.shadow.normalBias=.035;
sun.shadow.bias=-.00008;
scene.add(sun);
const fill=new THREE.DirectionalLight('#b7e0ee',1.15);fill.position.set(36,18,-28);scene.add(fill);
const ambient=new THREE.AmbientLight('#d2e2e6',.55);scene.add(ambient);

const mat=(color,metalness=.15,roughness=.7,emissive=null)=>new THREE.MeshStandardMaterial({
  color,metalness,roughness,
  ...(emissive?{emissive:new THREE.Color(emissive),emissiveIntensity:.25}:{})
});
const M={
  grass:mat('#7fb65f',0,.98),grass2:mat('#6e9e4f',0,.98),soil:mat('#725039',0,.95),
  concrete:mat('#b8c3c0',.10,.86),road:mat('#56636a',.03,.94),line:mat('#e9dfbc',0,.8),
  curb:mat('#c0c5be',.05,.8),steel:mat('#91aab0',.58,.36),steelDark:mat('#536b73',.48,.42),
  white:mat('#d7e0dc',.25,.4),tank:mat('#c1ccca',.45,.3),pipe:mat('#d1a34d',.45,.35),
  gas:mat('#f0c46a',.25,.3,'#9a6616'),blue:mat('#518eae',.35,.38),green:mat('#438a68',.2,.48),
  red:mat('#c96d50',.3,.4),yellow:mat('#e7b84d',.2,.38),dark:mat('#34464c',.22,.62),
  power:mat('#68b9ee',.2,.3,'#1b6ca3'),glass:new THREE.MeshStandardMaterial({color:'#8fc4d2',metalness:.35,roughness:.18,transparent:true,opacity:.62}),
  window:new THREE.MeshStandardMaterial({color:'#f4d99b',emissive:'#8d6e32',emissiveIntensity:.22,roughness:.35}),
  bark:mat('#765039',0,.95),foliage:mat('#579449',0,.95),foliage2:mat('#83b955',0,.95),
  water:new THREE.MeshStandardMaterial({color:'#6ea8b5',metalness:.15,roughness:.26,transparent:true,opacity:.85}),
  orange:mat('#e58a45',.18,.42),black:mat('#12191d',.1,.65)
};

const world=new THREE.Group();scene.add(world);
const env=new THREE.Group();world.add(env);
const plant=new THREE.Group();world.add(plant);
const hallObstructionShell=new THREE.Group();hallObstructionShell.name='facility-hall-obstruction-shell';plant.add(hallObstructionShell);
let hallCutawayActive=false;
const flowGroup=new THREE.Group();world.add(flowGroup);
const components=[];
const instruments=[];
const instrumentTagObjects=[];
const particles=[];
const pathCurves=[];
const carActors=[];
const labelObjects=[];
const gltfLoader=new GLTFLoader();
const loadedWorldAssets=[];
const environmentHitTargets=[];
let loadedWorldAssetCount=0;
let coreWorldAssetsPending=0,coreWorldAssetsTotal=0,coreWorldAssetsDone=0;
function beginCoreWorldAsset(){
  coreWorldAssetsTotal++;coreWorldAssetsPending++;
  const loading=$('loading');
  if(loading){
    loading.classList.remove('hidden');
    loading.textContent='กำลังโหลดโมเดลหลัก '+coreWorldAssetsDone+'/'+coreWorldAssetsTotal+'…';
  }
}
function finishCoreWorldAsset(){
  coreWorldAssetsDone=Math.min(coreWorldAssetsTotal,coreWorldAssetsDone+1);
  coreWorldAssetsPending=Math.max(0,coreWorldAssetsPending-1);
  const loading=$('loading');
  if(loading){
    loading.textContent='กำลังโหลดโมเดลหลัก '+coreWorldAssetsDone+'/'+coreWorldAssetsTotal+'…';
    if(coreWorldAssetsPending===0)loading.classList.add('hidden');
  }
}
let selected=null,selectedPart=null,exploded=false,labelsOn=true,playing=true,tourIndex=0;
let selectedInstrument=null,instrumentHelper=null,alarmBeacon=null,currentAlarmSeverity='normal',currentAlarmCount=0;
let engineControlState='stopped',engineSequenceIndex=0,engineSequenceElapsed=0,engineSequenceLastTick=0,engineTripReason='',engineControlMessage='เครื่องยนต์อยู่ในสถานะ STOPPED · ตรวจสอบเงื่อนไขก่อนเริ่ม';
let boxHelper=null;
let walkMode=false,walkTransition=null,walkReturn=null,walkView='third';
let storyCameraTransition=null;
let builderRouteHelpers=[];
const walkKeys=new Set();
const walkTouchState={movePointer:null,lookPointer:null,moveX:0,moveY:0,lookX:0,lookY:0,run:false,jumpRequested:false};
const walkRaycaster=new THREE.Raycaster();walkRaycaster.far=18;
const walkForward=new THREE.Vector3(),walkRight=new THREE.Vector3();
const walkColliders=[];
const npcActors=[];
let playerAvatar=null,walkYaw=Math.PI,walkPitch=.12,jumpVelocity=0,jumpOffset=0,playerGrounded=true;
let lastWalkAmount=0;
let sceneFadeTargets=[],sceneFadeLabels=[],sceneFadeProgress=0,sceneFadeTransition=null;
let landfillDumpSystem=null,processTour=null;
const storyEmbedMode=document.documentElement.classList.contains('embed-mode');
const storyMotionAllowed=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let storyAutoRotateTimer=null;
let storyAutoRotatePreference=true;
let tourComponentHelper=null,tourPartHelper=null,tourLight=null,tourHalo=null;
const v=(x,y,z)=>new THREE.Vector3(x,y,z);

function shouldCastShadow(geometry){
  const p=geometry.parameters||{};
  let largest=Infinity;
  if(geometry.type==='BoxGeometry'||geometry.type==='PlaneGeometry')largest=Math.max(p.width||0,p.height||0,p.depth||0);
  else if(geometry.type==='CylinderGeometry')largest=Math.max(p.radiusTop||0,p.radiusBottom||0,p.height||0);
  else if(geometry.type==='SphereGeometry')largest=p.radius||0;
  else if(geometry.type==='TorusGeometry')largest=(p.radius||0)+(p.tube||0);
  else if(geometry.type==='CircleGeometry')largest=p.radius||0;
  else if(geometry.type==='DodecahedronGeometry'||geometry.type==='IcosahedronGeometry'||geometry.type==='OctahedronGeometry')largest=p.radius||0;
  return largest===Infinity||largest>=.34;
}
function mesh(parent,geometry,material,pos=[0,0,0],cast=true){
  const o=new THREE.Mesh(geometry,material);o.position.set(...pos);
  o.castShadow=cast&&shouldCastShadow(geometry);o.receiveShadow=true;parent.add(o);return o;
}
function box(parent,pos,size,material,cast=true){
  const geometry=new THREE.BoxGeometry(...size);
  return mesh(parent,geometry,material,pos,cast&&Math.max(...size)>=.34);
}
function cyl(parent,pos,rTop,rBottom,height,material,segments=28){
  const geometry=new THREE.CylinderGeometry(rTop,rBottom,height,segments);
  return mesh(parent,geometry,material,pos,Math.max(rTop,rBottom,height)>=.34);
}
function sphere(parent,pos,scale,material,segments=24){
  const geometry=new THREE.SphereGeometry(1,segments,Math.max(12,Math.floor(segments*.6)));
  const o=mesh(parent,geometry,material,pos,Math.max(...scale)>=.55);
  o.scale.set(...scale);return o;
}
function pipe(parent,a,b,r,material=M.pipe){
  const A=v(...a),B=v(...b),d=new THREE.Vector3().subVectors(B,A);
  const o=cyl(parent,[(A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2],r,r,d.length(),material,16);
  o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());return o;
}
function tube(parent,points,r,material){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>v(...p)));
  const obj=mesh(parent,new THREE.TubeGeometry(curve,110,r,9,false),material);
  pathCurves.push(curve);return curve;
}
function label(parent,text,position){
  const el=document.createElement('div');el.className='model-label';el.textContent=text;
  const obj=new CSS2DObject(el);obj.position.set(...position);parent.add(obj);labelObjects.push(obj);return obj;
}

function addInstrument(parent,component,partRef,spec){
  const root=new THREE.Group();
  root.name=spec.tag;
  root.position.set(...spec.position);
  parent.add(root);
  const ins={...spec,root,component,part:partRef,value:0,valueText:'—',alarm:null,needle:null,levelFill:null,positionIndicator:null};
  if(spec.kind==='dial'){
    pipe(root,[0,-.25,0],[0,-.105,0],.026,M.steelDark);
    const bezel=cyl(root,[0,0,0],.225,.225,.105,M.steelDark,32);bezel.rotation.x=Math.PI/2;
    const face=cyl(root,[0,0,.062],.191,.191,.025,M.white,32);face.rotation.x=Math.PI/2;
    const ring=mesh(root,new THREE.TorusGeometry(.197,.012,6,36),M.yellow,[0,0,.081]);
    for(let i=0;i<=10;i++){
      const a=THREE.MathUtils.lerp(-2.18,2.18,i/10);
      const tick=box(root,[Math.sin(a)*.151,Math.cos(a)*.151,.083],[.018,.035,.014],M.steelDark,false);
      tick.rotation.z=-a;
    }
    const pivot=new THREE.Group();pivot.position.set(0,0,.094);root.add(pivot);
    box(pivot,[0,.052,0],[.014,.118,.012],M.red,false);
    sphere(pivot,[0,0,.004],[.027,.027,.018],M.steelDark,12);
    ins.needle=pivot;
    sphere(root,[0,-.145,.088],[.035,.035,.018],M.steelDark,12);
  }else if(spec.kind==='level'){
    pipe(root,[0,-.34,-.01],[0,-.16,-.01],.028,M.steelDark);
    box(root,[0,0,0],[.27,.62,.14],M.steelDark);
    box(root,[0,0,.078],[.16,.49,.018],M.glass,false);
    box(root,[0,0,.091],[.105,.43,.012],M.dark,false);
    const fill=box(root,[0,-.20,.101],[.078,.04,.014],M.blue,false);
    ins.levelFill=fill;
    for(const y of [-.16,-.04,.08,.20]){
      box(root,[.105,y,.101],[.025,.012,.014],M.yellow,false);
    }
  }else if(spec.kind==='controlValve'){
    pipe(root,[0,-.19,0],[0,-.06,0],.035,M.steelDark);
    box(root,[0,.015,0],[.34,.22,.30],M.steelDark);
    box(root,[0,.03,.158],[.24,.12,.018],M.glass,false);
    const indicator=new THREE.Group();indicator.position.set(0,.03,.173);root.add(indicator);
    box(indicator,[0,.035,0],[.018,.085,.012],M.yellow,false);
    ins.positionIndicator=indicator;
    sphere(root,[.145,-.07,.14],[.035,.035,.018],M.green,10);
  }else{
    pipe(root,[0,-.25,0],[0,-.10,0],.026,M.steelDark);
    box(root,[0,0,0],[.36,.27,.16],M.steelDark);
    box(root,[0,.015,.091],[.245,.125,.018],M.glass,false);
    box(root,[0,-.095,.092],[.12,.018,.018],M.green,false);
    sphere(root,[-.145,-.095,.09],[.028,.028,.018],M.green,10);
    for(const x of [-.12,.12])box(root,[x,-.16,.02],[.025,.055,.025],M.steel);
  }
  root.traverse(o=>{
    if(o.isMesh){
      o.userData.componentRef=component;
      o.userData.partRef=partRef;
      o.userData.instrumentRef=ins;
    }
  });
  root.userData.componentRef=component;
  root.userData.partRef=partRef;
  root.userData.instrumentRef=ins;
  const tag=label(root,spec.tag,[0,.36,.015]);
  tag.element.classList.add('instrument-label');
  instrumentTagObjects.push(tag);
  ins.tagObject=tag;
  instruments.push(ins);
  return ins;
}
function addAlarmBeacon(panelPart){
  const root=new THREE.Group();
  root.position.set(0,1.52,.05);
  panelPart.group.add(root);
  cyl(root,[0,.02,0],.085,.085,.10,M.steelDark,16);
  const greenMaterial=mat('#279b63',.08,.22,'#22d77f');
  const amberMaterial=mat('#c88a26',.08,.22,'#f2a62c');
  const redMaterial=mat('#b83c38',.08,.22,'#ff4037');
  const green=sphere(root,[0,.16,0],[.072,.09,.072],greenMaterial,14);
  const amber=sphere(root,[0,.31,0],[.072,.09,.072],amberMaterial,14);
  const red=sphere(root,[0,.46,0],[.072,.09,.072],redMaterial,14);
  for(const light of [green,amber,red]){
    light.userData.componentRef=panelPart.component;
    light.userData.partRef=panelPart;
  }
  alarmBeacon={root,green,amber,red};
}
function addPlantInstrumentation(){
  const findPart=(componentId,partId)=>{
    const component=components.find(c=>c.id===componentId);
    const partRef=component?.parts.find(p=>p.id===partId);
    if(!component||!partRef)throw new Error('Instrumentation mount missing: '+componentId+'/'+partId);
    return {component,partRef};
  };
  const mount=(componentId,partId,spec)=>{
    const {component,partRef}=findPart(componentId,partId);
    return addInstrument(partRef.group,component,partRef,spec);
  };
  mount('pipe','main',{
    tag:'PT-101',title:'Pressure Transmitter · แรงดันก๊าซขาเข้า',
    type:'PRESSURE TRANSMITTER',kind:'dial',position:[0,1.40,.18],
    unit:'kPa',decimals:1,min:0,max:15,normal:'2.0–8.0 kPa',
    location:'ท่อเมนก๊าซก่อนเข้า Blower',purpose:'ติดตามแรงดัน/แรงดูดของระบบรวบรวมก๊าซก่อนเข้าสู่ชุดเพิ่มความดัน',
    description:'ตัวส่งสัญญาณแรงดันรับค่าจากจุด Tap บนท่อก๊าซ แล้วส่งค่าจำลองไปยังแผงตรวจวัดเพื่อใช้เฝ้าระวังแรงดันต่ำหรือสูงผิดปกติ',
    action:'ตรวจสอบแนวท่อ จุดอุดตัน การรั่ว และการทำงานของ Blower ตามขั้นตอนปฏิบัติงาน',
    limits:{lowCritical:1.2,low:2.0,high:8.0,highCritical:12.0},
    read:s=>s.pressure
  });
  mount('blower','casing',{
    tag:'FT-101',title:'Flow Transmitter · อัตราการไหลก๊าซดิบ',
    type:'GAS FLOW TRANSMITTER',kind:'transmitter',position:[0,1.38,.80],
    unit:'Nm³/h',decimals:0,min:0,max:1200,normal:'80–900 Nm³/h',
    location:'ชุดจ่ายก๊าซหลัง Blower',purpose:'ติดตามอัตราการไหลก๊าซดิบที่ผ่านชุด Blower เพื่อดูแนวโน้มปริมาณก๊าซที่ระบบรวบรวมได้',
    description:'เครื่องมือวัดอัตราการไหลแสดงค่าปริมาณก๊าซเชิงปริมาตรต่อชั่วโมงในหน่วย Nm³/h ค่าจำลองผูกกับตัวเลื่อนอัตราการไหลก๊าซในหน้า ทดลองค่า',
    action:'เปรียบเทียบกับแรงดันและสถานะเครื่องจักร ตรวจสัญญาณเครื่องมือและแนวโน้มการไหล',
    limits:{lowCritical:50,low:80,high:900,highCritical:1100},
    read:s=>s.flow
  });
  mount('treatment','cooler',{
    tag:'TT-101',title:'Temperature Transmitter · อุณหภูมิก๊าซหลัง Cooler',
    type:'GAS TEMPERATURE TRANSMITTER',kind:'transmitter',position:[.38,1.48,.66],
    unit:'°C',decimals:1,min:10,max:45,normal:'12–35 °C',
    location:'ทางออก Gas Cooler',purpose:'ติดตามอุณหภูมิก๊าซหลังการทำความเย็นก่อนส่งไปยังเครื่องยนต์',
    description:'ค่าตัวส่งสัญญาณอุณหภูมิใช้แสดงอุณหภูมิก๊าซหลัง Cooler เพื่อประกอบการพิจารณาการควบแน่นของความชื้นและข้อกำหนดก๊าซเชื้อเพลิงของเครื่องยนต์',
    action:'ตรวจชุดทำความเย็น พัดลม/วงจรหล่อเย็น และตรวจสอบค่าจริงเทียบกับเครื่องมืออ้างอิง',
    limits:{lowCritical:9,low:12,high:35,highCritical:42},
    read:s=>s.gasTemperature
  });
  mount('treatment','drain',{
    tag:'LT-101',title:'Level Transmitter · ระดับคอนเดนเสท',
    type:'CONDENSATE LEVEL TRANSMITTER',kind:'level',position:[0,.52,.36],
    unit:'%',decimals:0,min:0,max:100,normal:'0–80 %',
    location:'ถังรวบรวมคอนเดนเสท',purpose:'ติดตามระดับของเหลวที่รวบรวมจาก Knockout Drum, Filter และ Cooler',
    description:'ระดับของเหลวที่สูงเกินไปอาจทำให้ความสามารถในการรองรับคอนเดนเสทลดลง จึงควรมีการแจ้งเตือนก่อนถึงระดับสูงมาก',
    action:'ตรวจวาล์วระบาย แนวท่อระบาย ภาชนะรองรับ และการจัดการน้ำเสียอย่างปลอดภัย',
    limits:{high:80,highCritical:92},
    read:s=>s.condensateLevel
  });
  mount('engine','radiator',{
    tag:'TT-201',title:'Temperature Transmitter · อุณหภูมิน้ำหล่อเย็น',
    type:'ENGINE COOLANT TEMPERATURE',kind:'transmitter',position:[0,1.48,.34],
    unit:'°C',decimals:1,min:70,max:110,normal:'78–96 °C',
    location:'ทางออกระบบหล่อเย็นเครื่องยนต์',purpose:'ติดตามอุณหภูมิน้ำหล่อเย็นเพื่อเฝ้าระวังภาวะเครื่องยนต์ร้อนเกิน',
    description:'ค่าจำลองอุณหภูมิน้ำหล่อเย็นสัมพันธ์กับตัวแปร TT-201 ในหน้าทดลองค่า ใช้สาธิตแนวคิดการเตือนอุณหภูมิต่ำ/สูง',
    action:'ตรวจระดับน้ำหล่อเย็น ปั๊ม หม้อน้ำ พัดลม และการอุดตันตามคู่มือผู้ผลิต',
    limits:{lowCritical:70,low:78,high:96,highCritical:103},
    read:s=>s.coolantTemperature
  });
  mount('flare','gasline',{
    tag:'CV-101',title:'Control Valve · วาล์วควบคุมก๊าซไป Flare',
    type:'MODULATING CONTROL VALVE',kind:'controlValve',position:[-1.55,.72,.16],
    unit:'%',decimals:0,min:0,max:100,normal:'0–100 % travel',
    location:'ท่อสาขาก๊าซเข้าสู่ระบบ Flare',purpose:'สาธิตการควบคุมสัดส่วนก๊าซที่แบ่งไปยัง Flare',
    description:'ตำแหน่งวาล์วจำลองเชื่อมกับตัวเลื่อนสัดส่วนก๊าซส่งเข้า Flare โดย 0% หมายถึงปิดตามโมเดล และ 100% หมายถึงเปิดเต็มช่วงการเคลื่อนที่ที่กำหนด',
    action:'ตรวจสอบคำสั่งเปิด/ปิด ตำแหน่งก้านวาล์ว และสัญญาณ Position Feedback โดยยึดลำดับความปลอดภัยของระบบจริง',
    limits:null,
    read:s=>s.flareShare*2
  });
  const enginePanel=components.find(c=>c.id==='engine')?.parts.find(p=>p.id==='control');
  if(enginePanel)addAlarmBeacon(enginePanel);
}
function evaluateInstrumentAlarm(ins,value){
  const limits=ins.limits;
  if(!limits)return {code:'NORMAL',label:ins.kind==='controlValve'?'AUTO':'NORMAL',severity:'normal',message:'อยู่ในสถานะพร้อมใช้งาน'};
  if(limits.lowCritical!==undefined&&value<=limits.lowCritical)return {code:'LOLO',label:'LOLO',severity:'critical',message:'ค่าต่ำกว่าขีดจำกัดต่ำมาก'};
  if(limits.low!==undefined&&value<limits.low)return {code:'LO',label:'LO',severity:'warning',message:'ค่าต่ำกว่าช่วงปกติ'};
  if(limits.highCritical!==undefined&&value>=limits.highCritical)return {code:'HH',label:'HH',severity:'critical',message:'ค่าสูงเกินขีดจำกัดสูงมาก'};
  if(limits.high!==undefined&&value>limits.high)return {code:'HI',label:'HI',severity:'warning',message:'ค่าสูงกว่าช่วงปกติ'};
  return {code:'NORMAL',label:'NORMAL',severity:'normal',message:'อยู่ในช่วงปกติของแบบจำลอง'};
}
function formatInstrumentValue(ins,value){
  return Number(value).toLocaleString('en-US',{minimumFractionDigits:ins.decimals,maximumFractionDigits:ins.decimals});
}
function updateInstrumentationReadings(state){
  instruments.forEach(ins=>{
    ins.value=Number(ins.read(state));
    ins.valueText=formatInstrumentValue(ins,ins.value);
    ins.alarm=evaluateInstrumentAlarm(ins,ins.value);
    const n=THREE.MathUtils.clamp((ins.value-ins.min)/Math.max(.0001,ins.max-ins.min),0,1);
    if(ins.needle)ins.needle.rotation.z=THREE.MathUtils.lerp(-2.18,2.18,n);
    if(ins.levelFill){
      ins.levelFill.scale.y=Math.max(.035,n);
      ins.levelFill.position.y=-.205+(n*.215);
    }
    if(ins.positionIndicator)ins.positionIndicator.rotation.z=THREE.MathUtils.lerp(-.9,.9,n);
  });
  const active=instruments.filter(ins=>ins.alarm?.severity!=='normal');
  currentAlarmCount=active.length;
  currentAlarmSeverity=active.some(ins=>ins.alarm.severity==='critical')?'critical':active.length?'warning':'normal';
  renderInstrumentationPanel();
  syncEngineInterlock();
}
function renderInstrumentationPanel(){
  if(!$('instrumentList'))return;
  const active=instruments.filter(ins=>ins.alarm&&ins.alarm.severity!=='normal');
  $('instrumentSystemState').textContent=currentAlarmSeverity==='critical'?'ALARM · CRITICAL':currentAlarmSeverity==='warning'?'ALARM · WARNING':'ALL INSTRUMENTS NORMAL';
  $('instrumentSystemState').dataset.severity=currentAlarmSeverity;
  $('instrumentAlarmCount').textContent=String(currentAlarmCount);
  $('instrumentList').innerHTML=instruments.map(ins=>
    '<button type="button" class="instrument-card '+(selectedInstrument===ins?'active':'')+'" data-instrument="'+ins.tag+'">'+
      '<span class="instrument-card-tag">'+ins.tag+'</span>'+
      '<b>'+ins.title+'</b>'+
      '<span class="instrument-card-reading">'+ins.valueText+' <small>'+ins.unit+'</small></span>'+
      '<span class="instrument-card-status" data-severity="'+ins.alarm.severity+'">'+ins.alarm.label+'</span>'+
    '</button>'
  ).join('');
  $('alarmList').innerHTML=active.length?active.map(ins=>
    '<div class="alarm-row" data-severity="'+ins.alarm.severity+'">'+
      '<b>'+ins.alarm.label+'</b><span>'+ins.tag+' · '+ins.title+'</span>'+
      '<small>'+ins.valueText+' '+ins.unit+' — '+ins.alarm.message+'</small>'+
    '</div>'
  ).join(''):'<div class="alarm-empty">ไม่มีสัญญาณเตือน · เครื่องมือวัดอยู่ในช่วงปกติของแบบจำลอง</div>';
  const detail=selectedInstrument||instruments[0];
  if(!detail)return;
  $('instrumentDetailTag').textContent=detail.tag+' · '+detail.type;
  $('instrumentDetailTitle').textContent=detail.title;
  $('instrumentDetailValue').textContent=detail.valueText+' '+detail.unit;
  $('instrumentDetailStatus').textContent=detail.alarm.label;
  $('instrumentDetailStatus').dataset.severity=detail.alarm.severity;
  $('instrumentDetailNormal').textContent=detail.normal;
  $('instrumentDetailLocation').textContent=detail.location;
  $('instrumentDetailPurpose').textContent=detail.purpose;
  $('instrumentDetailDescription').textContent=detail.description;
  $('instrumentDetailAction').textContent=detail.action;
}

const ENGINE_START_STEPS=[
  '1/4 ตรวจสอบ Start permissive และสถานะ Alarm',
  '2/4 ตรวจสอบความพร้อมของระบบก๊าซและอุปกรณ์ปรับสภาพ',
  '3/4 ตรวจสอบระบบหล่อเย็นและเงื่อนไขเครื่องยนต์',
  '4/4 จำลองคำสั่ง Start และยืนยันสถานะเดินเครื่อง'
];
function getEnginePermissives(){
  const valueOf=(tag)=>instruments.find(ins=>ins.tag===tag)?.value??Number.NaN;
  const methane=Number($('methaneInput')?.value);
  const checks=[
    {tag:'PT-101',name:'แรงดันก๊าซ',value:valueOf('PT-101'),unit:'kPa',range:'2.0–8.0 kPa',min:2,max:8,decimals:1},
    {tag:'FT-101',name:'อัตราการไหลก๊าซ',value:valueOf('FT-101'),unit:'Nm³/h',range:'80–900 Nm³/h',min:80,max:900,decimals:0},
    {tag:'TT-101',name:'อุณหภูมิก๊าซหลัง Cooler',value:valueOf('TT-101'),unit:'°C',range:'12–35 °C',min:12,max:35,decimals:1},
    {tag:'LT-101',name:'ระดับคอนเดนเสท',value:valueOf('LT-101'),unit:'%',range:'ไม่เกิน 80%',min:0,max:80,decimals:0},
    {tag:'TT-201',name:'อุณหภูมิน้ำหล่อเย็น',value:valueOf('TT-201'),unit:'°C',range:'78–96 °C',min:78,max:96,decimals:1},
    {tag:'CH₄',name:'สัดส่วนมีเทนในก๊าซ',value:methane,unit:'%',range:'อย่างน้อย 35%',min:35,max:70,decimals:0}
  ];
  checks.forEach(check=>{
    check.ok=Number.isFinite(check.value)&&check.value>=check.min&&check.value<=check.max;
    check.valueText=Number.isFinite(check.value)
      ?check.value.toLocaleString('en-US',{minimumFractionDigits:check.decimals,maximumFractionDigits:check.decimals})
      :'—';
  });
  return checks;
}
function getEngineCriticalTrips(){
  return instruments.filter(ins=>ins.kind!=='controlValve'&&ins.alarm?.severity==='critical');
}
function updatePowerGenerationVisuals(){
  const output=Number(($('powerOutput')?.textContent||'0').replaceAll(',',''));
  const running=engineControlState==='running';
  const visible=running&&output>1;
  const totalGas=Number($('flowInput')?.value||0);
  const flareShare=Number($('flareInput')?.value||0)/100;
  // In this training scenario, the gas stream is routed to Flare while the engine is not running.
  const actualFlareGas=running?totalGas*flareShare:totalGas;
  particles.forEach((particle,index)=>{
    if(index>=41&&index<49){
      particle.speed=.035*Math.max(.15,actualFlareGas/13);
      particle.mesh.visible=actualFlareGas>.1;
    }else if(index>=49&&index<59){
      particle.mesh.visible=visible;
      particle.speed=.055*Math.max(.2,output/465);
    }
  });
  const flareUnit=components.find(component=>component.id==='flare');
  if(flareUnit?.flame){
    flareUnit.flame.visible=actualFlareGas>.1;
    flareUnit.flameInner.visible=actualFlareGas>.1;
  }
}
function renderEngineInterlockPanel(){
  const stateNode=$('engineControlState');
  if(!stateNode)return;
  const checks=getEnginePermissives();
  const readyCount=checks.filter(check=>check.ok).length;
  const allReady=readyCount===checks.length;
  const currentCritical=getEngineCriticalTrips();
  const labels={stopped:'STOPPED',starting:'STARTING',running:'RUNNING',tripped:'TRIPPED'};
  stateNode.textContent=labels[engineControlState]||'UNKNOWN';
  stateNode.dataset.state=engineControlState;
  stateNode.dataset.sequenceIndex=String(engineSequenceIndex);
  stateNode.dataset.sequenceElapsed=engineSequenceElapsed.toFixed(2);
  $('enginePermissiveSummary').textContent=readyCount+'/'+checks.length+(allReady?' READY':' · NOT READY');
  $('enginePermissiveSummary').dataset.ready=String(allReady);
  $('enginePermissiveList').innerHTML=checks.map(check=>
    '<div class="engine-permissive-row" data-ready="'+String(check.ok)+'">'+
      '<span class="engine-permissive-tag">'+check.tag+'</span>'+
      '<span class="engine-permissive-name">'+check.name+'</span>'+
      '<span class="engine-permissive-value">'+check.valueText+' '+check.unit+'</span>'+
      '<span class="engine-permissive-status">'+(check.ok?'READY':'BLOCKED')+'</span>'+
    '</div>'
  ).join('');
  const stepText=engineControlState==='starting'
    ?ENGINE_START_STEPS[Math.min(engineSequenceIndex,ENGINE_START_STEPS.length-1)]
    :engineControlState==='running'?'ลำดับเริ่มเดินเครื่องเสร็จสมบูรณ์ · เครื่องยนต์อยู่ในสถานะ RUNNING'
    :engineControlState==='tripped'?'ตรวจพบเงื่อนไข Trip · ต้องแก้สาเหตุและกด Reset ด้วยตนเอง'
    :'รอคำสั่งเริ่มเดินเครื่อง · ระบบจะแสดงเงื่อนไขที่ต้องผ่านก่อน Start';
  $('engineSequenceStatus').textContent=stepText;
  $('engineSequenceProgress').style.width=(engineControlState==='running'?100:engineControlState==='starting'?(engineSequenceIndex/ENGINE_START_STEPS.length)*100:0)+'%';
  $('engineTripReason').textContent=engineControlState==='tripped'
    ?'TRIP LATCHED · '+(engineTripReason||'ตรวจพบค่าเครื่องมือวัดผิดปกติ')
    :engineControlState==='starting'?'ระบบกำลังดำเนินลำดับเริ่มเดินเครื่อง'
    :engineControlState==='running'?'ไม่พบ Trip ที่กำลังค้างอยู่':'ไม่มี Trip ค้างอยู่';
  $('engineControlMessage').textContent=engineControlMessage;
  $('engineStartButton').disabled=engineControlState!=='stopped';
  $('engineStopButton').disabled=engineControlState!=='starting'&&engineControlState!=='running';
  $('engineTripResetButton').disabled=engineControlState!=='tripped'||currentCritical.length>0;
  updatePowerGenerationVisuals();
  renderEngineeringLiveData();
}
function syncEngineInterlock(){
  const critical=getEngineCriticalTrips();
  if(engineControlState==='running'&&critical.length){
    engineControlState='tripped';
    engineSequenceIndex=0;engineSequenceElapsed=0;engineSequenceLastTick=0;
    engineTripReason=critical.map(ins=>ins.tag+' '+ins.valueText+' '+ins.unit).join(' · ');
    engineControlMessage='TRIP LATCHED · จำลองการหยุดเครื่องยนต์จากสัญญาณ Critical: '+critical.map(ins=>ins.tag).join(', ');
  }else if(engineControlState==='starting'&&!getEnginePermissives().every(check=>check.ok)){
    const blocked=getEnginePermissives().filter(check=>!check.ok);
    engineControlState='stopped';
    engineSequenceIndex=0;engineSequenceElapsed=0;engineSequenceLastTick=0;
    engineControlMessage='START ABORTED · เงื่อนไขเริ่มเดินเครื่องไม่ครบ: '+blocked.map(check=>check.tag).join(', ');
  }else if(engineControlState==='tripped'&&!critical.length&&engineControlMessage.startsWith('TRIP LATCHED')){
    engineControlMessage='เงื่อนไข Critical ถูกแก้ไขแล้ว · Trip ยังค้าง ต้องกด Reset ด้วยตนเอง';
  }
  renderEngineInterlockPanel();
}
function requestEngineStart(){
  if(engineControlState!=='stopped'){
    engineControlMessage=engineControlState==='tripped'
      ?'START INHIBIT · ต้องแก้สาเหตุและ Reset Trip ก่อน'
      :'ไม่สามารถ Start ได้ · เครื่องยนต์ไม่ได้อยู่ในสถานะ STOPPED';
    renderEngineInterlockPanel();return;
  }
  const blocked=getEnginePermissives().filter(check=>!check.ok);
  if(blocked.length){
    engineControlMessage='START INHIBIT · เงื่อนไขไม่ผ่าน: '+blocked.map(check=>check.tag+' ('+check.range+')').join(', ');
    renderEngineInterlockPanel();return;
  }
  engineControlState='starting';engineSequenceIndex=0;engineSequenceElapsed=0;engineSequenceLastTick=performance.now();
  engineControlMessage='เริ่มลำดับ Start แบบจำลอง · กำลังตรวจสอบเงื่อนไขทีละขั้น';
  renderEngineInterlockPanel();
}
function requestEngineStop(){
  if(engineControlState!=='starting'&&engineControlState!=='running')return;
  engineControlState='stopped';engineSequenceIndex=0;engineSequenceElapsed=0;engineSequenceLastTick=0;
  engineControlMessage='ได้รับคำสั่ง Stop · เครื่องยนต์อยู่ในสถานะ STOPPED';
  renderEngineInterlockPanel();
}
function resetEngineTrip(){
  if(engineControlState!=='tripped')return;
  const critical=getEngineCriticalTrips();
  if(critical.length){
    engineControlMessage='RESET INHIBIT · ยังมีสัญญาณ Critical: '+critical.map(ins=>ins.tag).join(', ');
    renderEngineInterlockPanel();return;
  }
  engineControlState='stopped';engineSequenceIndex=0;engineSequenceElapsed=0;engineSequenceLastTick=0;
  engineTripReason='';
  engineControlMessage='Reset Trip สำเร็จ · เครื่องยนต์ยังคง STOPPED และต้องสั่ง Start ใหม่';
  renderEngineInterlockPanel();
}
function updateEngineControl(dt){
  if(engineControlState!=='starting')return;
  if(!getEnginePermissives().every(check=>check.ok)){
    syncEngineInterlock();return;
  }
  // Sequence timing uses monotonic wall-clock time, not the clamped render delta.
  // This keeps start/stop logic responsive on low-FPS software-rendered browsers.
  const now=performance.now();
  const elapsed=Math.max(0,now-engineSequenceLastTick);
  engineSequenceElapsed=Math.min(.85,elapsed/1000);
  if(elapsed>=850){
    engineSequenceLastTick=now;
    engineSequenceElapsed=0;
    engineSequenceIndex++;
    if(engineSequenceIndex>=ENGINE_START_STEPS.length){
      engineControlState='running';engineSequenceIndex=0;engineSequenceElapsed=0;engineSequenceLastTick=0;
      engineControlMessage='เครื่องยนต์ RUNNING · เงื่อนไขจำลองอยู่ในช่วงอนุญาตเดินเครื่อง';
    }
    renderEngineInterlockPanel();
  }
}

function clearInstrumentHelper(){
  if(instrumentHelper){scene.remove(instrumentHelper);instrumentHelper.geometry.dispose();instrumentHelper.material.dispose();instrumentHelper=null;}
}
function selectInstrument(ins){
  if(!ins)return;
  stopProcessTour(false);
  if(walkMode)exitWalkMode();
  if(exploded)exitExploded(true);
  selectedInstrument=ins;
  clearInstrumentHelper();
  ins.root.updateMatrixWorld(true);
  instrumentHelper=new THREE.BoxHelper(ins.root,new THREE.Color('#ffd276'));
  instrumentHelper.material.depthTest=false;
  instrumentHelper.material.transparent=true;
  instrumentHelper.material.opacity=.95;
  scene.add(instrumentHelper);
  const target=ins.root.getWorldPosition(new THREE.Vector3());
  controls.target.copy(target);
  camera.position.copy(target.clone().add(v(3.2,2.25,4.2)));
  controls.minDistance=1.8;controls.maxDistance=140;controls.update();
  setTab('instrumentation');setInspectorOpen(true);
  renderInstrumentationPanel();
  $('sceneStatus').textContent='INSTRUMENT SELECTED · '+ins.tag;
}

function makeComponent(id,title,tag,summary,fn,metrics,position){
  const group=new THREE.Group();group.position.set(...position);plant.add(group);
  const c={id,title,tag,summary,fn,metrics,group,parts:[],originalPosition:group.position.clone()};
  components.push(c);return c;
}
function part(c,id,title,description,position){
  const g=new THREE.Group();g.position.set(...position);g.userData.partRef=null;c.group.add(g);
  const p={id,title,description,group:g,component:c,originalPosition:g.position.clone(),originalRotation:g.rotation.clone(),originalQuaternion:g.quaternion.clone()};
  g.userData.partRef=p;c.parts.push(p);return p;
}
function partBox(p,pos,size,material){const o=box(p.group,pos,size,material);o.userData.partRef=p;return o;}
function partCyl(p,pos,rt,rb,h,material,segments=28){const o=cyl(p.group,pos,rt,rb,h,material,segments);o.userData.partRef=p;return o;}
function partSphere(p,pos,scale,material){const o=sphere(p.group,pos,scale,material);o.userData.partRef=p;return o;}
function partPipe(p,a,b,r,material=M.pipe){const o=pipe(p.group,a,b,r,material);o.userData.partRef=p;return o;}
function finishComponent(c,labelText,labelPos){
  c.group.traverse(o=>{if(o.isMesh)o.userData.componentRef=c;});
  label(c.group,labelText,labelPos);
}
function addGround(){
  // Wide campus lawn with only low distant mounds, leaving sightlines to the plant.
  const ground=mesh(env,new THREE.PlaneGeometry(190,170),M.grass,[0,-.72,0],false);
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  const apron=mesh(env,new THREE.PlaneGeometry(104,76),M.concrete,[0,-.665,0],false);
  apron.rotation.x=-Math.PI/2;apron.receiveShadow=true;
  const distantHills=[
    [-82,-.45,-69,14,3.2,12],[-54,-.48,-76,16,3.8,12],
    [-12,-.50,-78,18,4.0,13],[32,-.46,-78,17,3.6,13],
    [72,-.48,-69,17,3.2,12],[-82,-.48,64,16,3.2,12],
    [-38,-.5,76,18,3.5,12],[8,-.48,78,20,3.8,13],
    [52,-.48,74,17,3.2,12],[84,-.48,42,13,3.0,12]
  ];
  distantHills.forEach(([x,y,z,sx,sy,sz],i)=>{
    sphere(env,[x,y,z],[sx,Math.min(sy*.38,1.35),sz],i%2?M.grass2:M.foliage,20);
  });
}

function addTree(parent,x,z,s=1){
  const g=new THREE.Group();g.position.set(x,-.65,z);g.scale.setScalar(s);parent.add(g);
  cyl(g,[0,.9,0],.18,.24,1.8,M.bark,10);
  sphere(g,[0,2.05,0],[1.15,1.45,1.05],M.foliage,18);
  sphere(g,[-.48,2.35,.1],[.72,.92,.7],M.foliage2,16);
  sphere(g,[.48,2.42,-.08],[.76,.94,.72],M.foliage,16);
  return g;
}
function addBush(parent,x,z,s=1){
  sphere(parent,[x,-.65+.48*s,z],[.72*s,.52*s,.62*s],M.foliage2,14);
  sphere(parent,[x+.32*s,-.65+.52*s,z-.2*s],[.5*s,.43*s,.5*s],M.foliage,14);
}
function addBuilding(x,z,w,d,h,seed){
  const g=new THREE.Group();g.position.set(x,-.65,z);env.add(g);
  const colors=['#aeb9b7','#d1c7ae','#aab9c0','#b7b4a7','#839ba3','#d9d5c7'];
  const wall=mat(colors[seed%colors.length],.08,.83);
  box(g,[0,h/2,0],[w,h,d],wall);
  box(g,[0,h+.14,0],[w+.28,.28,d+.28],M.steelDark);
  const floors=Math.max(2,Math.floor(h/2.1));
  const cols=Math.max(2,Math.floor(w/1.05));
  const winW=Math.min(.48,w/(cols+1)*.48);
  for(let f=0;f<floors;f++){
    const yy=.95+f*(h-.9)/floors;
    for(let c=0;c<cols;c++){
      const xx=-w/2+(c+1)*w/(cols+1);
      box(g,[xx,yy,d/2+.012],[winW,.72,.035],M.glass,false);
      box(g,[xx,yy,-d/2-.012],[winW,.72,.035],M.glass,false);
    }
  }
  // Ground-floor shop fronts and a small entrance canopy
  box(g,[0,.48,d/2+.16],[w*.65,.75,.12],M.dark,false);
  box(g,[0,1.05,d/2+.28],[w*.78,.08,.65],M.curb,false);
  return g;
}
function addStreetLamp(parent,x,z){
  const g=new THREE.Group();g.position.set(x,-.49,z);parent.add(g);
  cyl(g,[0,2.1,0],.055,.075,4.2,M.steelDark,10);
  pipe(g,[0,4,0],[.65,4.35,0],.045,M.steelDark);
  sphere(g,[.68,4.29,0],[.22,.09,.18],M.window,12);
}

function addParkBench(parent,x,z,rotation=0){
  const g=new THREE.Group();g.position.set(x,-.65,z);g.rotation.y=rotation;parent.add(g);
  box(g,[0,.58,0],[1.65,.13,.48],M.bark);
  box(g,[0,1.02,-.19],[1.65,.72,.12],M.bark);
  for(const sx of [-.62,.62]){
    box(g,[sx,.28,0],[.11,.56,.12],M.steelDark);
    box(g,[sx,.82,-.18],[.10,.5,.11],M.steelDark);
  }
  return g;
}
function addLitterBin(parent,x,z){
  const g=new THREE.Group();g.position.set(x,-.65,z);parent.add(g);
  cyl(g,[0,.48,0],.28,.25,.92,M.green,18);
  cyl(g,[0,.96,0],.31,.31,.10,M.steelDark,18);
  box(g,[0,.63,.245],[.20,.22,.025],M.dark,false);
  return g;
}
function addFlowerBed(parent,x,z,scale=1){
  box(parent,[x,-.55,z],[2.8*scale,.20,1.25*scale],M.curb,false);
  box(parent,[x,-.43,z],[2.5*scale,.12,.96*scale],M.soil,false);
  for(let i=0;i<9;i++){
    const fx=x-1.0*scale+(i%5)*.5*scale;
    const fz=z+(i<5?-.22:.25)*scale;
    cyl(parent,[fx,-.22,fz],.025,.025,.42*scale,M.green,8);
    sphere(parent,[fx,-.01,fz],[.13*scale,.10*scale,.13*scale],i%3===0?M.yellow:M.orange,10);
  }
}


const campusRoadPoints=[
  [-51,-43.5],[-58.5,-36],[-58.5,36],[-51,43.5],
  [51,43.5],[58.5,36],[58.5,-36],[51,-43.5]
];
function makeCampusRoadCurve(){
  return new THREE.CatmullRomCurve3(
    campusRoadPoints.map(([x,z])=>v(x,0,z)),true,'centripetal',.18
  );
}
function addRoadRibbon(parent,curve,width,y,material,segments=280){
  const positions=[],indices=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPointAt(t),tan=curve.getTangentAt(t);
    const sideX=tan.z,sideZ=-tan.x,half=width*.5;
    positions.push(p.x+sideX*half,y+p.y,p.z+sideZ*half);
    positions.push(p.x-sideX*half,y+p.y,p.z-sideZ*half);
    if(i<segments){
      const k=i*2,n=k+2;
      indices.push(k,n,k+1,k+1,n,n+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const roadMaterial=material.clone();roadMaterial.side=THREE.DoubleSide;
  const roadMesh=new THREE.Mesh(geometry,roadMaterial);
  roadMesh.receiveShadow=true;parent.add(roadMesh);return roadMesh;
}
function addRoadCenterDashes(parent,curve,count=48,length=1.5,width=.10){
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,p=curve.getPointAt(t),tan=curve.getTangentAt(t);
    const dash=box(parent,[p.x,-.452+p.y,p.z],[width,.025,length],M.line,false);
    dash.rotation.y=Math.atan2(tan.x,tan.z);
  }
}
function addAccessSpur(parent,points,width=5.2,segments=100){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>v(...p)),false,'centripetal',.12);
  addRoadRibbon(parent,curve,width+.62,-.545,M.curb,segments);
  addRoadRibbon(parent,curve,width,-.485,M.road,segments);
  return curve;
}
function addRoadsAndCity(){
  const roadCurve=makeCampusRoadCurve();
  // One continuous rounded perimeter road; spurs terminate precisely at its inner edge.
  addRoadRibbon(env,roadCurve,5.42,-.545,M.curb);
  addRoadRibbon(env,roadCurve,4.78,-.485,M.road);
  addRoadCenterDashes(env,roadCurve,52,1.55,.11);

  // Main vehicle gate: north road to the gate, without crossing the site a second time.
  const gateDrive=addAccessSpur(env,[
    [0,0,-41.11],[0,.10,-34.5],[0,.27,-27],[0,.42,-20],[0,.485,-16.0]
  ],5.25,120);
  for(let z=-37.2;z>=-19.4;z-=4.5){
    const y=THREE.MathUtils.lerp(0,.485,(41.11+z)/(41.11-16.0));
    box(env,[0,-.452+y,z],[.11,.025,1.55],M.line,false);
  }

  // Dedicated west-side access to the waste receiving bay. The truck approaches from this spur.
  addAccessSpur(env,[
    [-56.11,0,19.6],[-55.2,.10,19.6],[-54.1,.30,19.6],[-53.05,.485,19.6]
  ],4.8,55);

  // Short east-side service access to the tank / switchgear yard.
  addAccessSpur(env,[
    [56.11,0,2.0],[53.0,.12,2.0],[49.5,.30,2.0],[46.7,.485,2.0],[44.55,.485,2.0]
  ],4.8,70);

  // Pedestrian crossing, lamps and a green buffer outside the asphalt.
  for(let i=0;i<6;i++)box(env,[-2.1+i*.84,-.452+.42,-16.8],[.52,.025,.42],M.white,false);
  for(let x=-42;x<=42;x+=14){addStreetLamp(env,x,-49);addStreetLamp(env,x,49);}
  for(let z=-28;z<=28;z+=14){addStreetLamp(env,-66,z);addStreetLamp(env,66,z);}

  const blocks=[
    [-76,-55,13,9,6],[-57,-57,12,9,7],[-31,-57,14,10,6.5],
    [0,-57,14,10,7.5],[31,-57,14,10,6.5],[57,-57,12,9,7],
    [76,-55,13,9,6],[-76,55,13,9,6],[-53,57,12,9,7],
    [-25,57,14,10,6.5],[25,57,14,10,6.5],[53,57,12,9,7],[76,55,13,9,6]
  ];
  blocks.forEach((b,i)=>addBuilding(b[0],b[1],b[2],b[3],b[4],i));

  for(let x=-47;x<=47;x+=6.5){
    addTree(env,x,-50,.56+(Math.abs(x)%3)*.035);
    addTree(env,x,50,.58);
  }
  for(let z=-28;z<=28;z+=6.5){
    addTree(env,-67,z,.58);
    addTree(env,67,z,.57);
  }
  for(let i=0;i<18;i++){
    const x=-43+(i%9)*10.5,z=i<9?-30:30;
    addBush(env,x,z,.50);
  }
  const pond=mesh(env,new THREE.CircleGeometry(7.5,48),M.water,[-76,-.59,0],false);
  pond.rotation.x=-Math.PI/2;
  for(let i=0;i<14;i++){
    const a=i*Math.PI*2/14;
    addTree(env,-76+Math.cos(a)*9.3,Math.sin(a)*9.3,.52);
  }
  addParkBench(env,-75,-11,.3);addParkBench(env,-69,12,Math.PI/2);
  addParkBench(env,-4,54,Math.PI);addParkBench(env,3,54,Math.PI);
  addLitterBin(env,-66,-10);addLitterBin(env,-63,13);
  addFlowerBed(env,-69,-15,.9);addFlowerBed(env,-47,53,1.0);addFlowerBed(env,12,53,.9);
}

function addCar(color,offset,speed,assetKind='car'){
  const g=new THREE.Group();
  const bodyMat=mat(color,.3,.34),tire=mat('#171c1f',.05,.9),rim=mat('#9ca8a8',.65,.3);
  // Keep a light procedural fallback until the licensed GLB finishes loading.
  box(g,[0,.53,0],[1.75,.62,3.35],bodyMat);
  box(g,[0,1.02,-.25],[1.42,.65,1.72],M.glass);
  box(g,[0,.88,1.12],[1.48,.22,.74],bodyMat);
  box(g,[-.67,.73,1.69],[.22,.15,.07],M.window,false);
  box(g,[.67,.73,1.69],[.22,.15,.07],M.window,false);
  box(g,[-.69,.7,-1.69],[.2,.14,.07],M.red,false);
  box(g,[.69,.7,-1.69],[.2,.14,.07],M.red,false);
  for(const x of [-.91,.91])for(const z of [-1.05,1.05]){
    const w=cyl(g,[x,.37,z],.38,.38,.18,tire,16);w.rotation.z=Math.PI/2;
    const hub=cyl(g,[x*1.01,.37,z],.18,.18,.19,rim,16);hub.rotation.z=Math.PI/2;
  }
  env.add(g);
  carActors.push({group:g,offset,speed,assetKind,modelLoaded:false});
}
function fitGLTFModel(model,targetFootprint){
  model.updateMatrixWorld(true);
  const before=new THREE.Box3().setFromObject(model);
  const size=before.getSize(new THREE.Vector3());
  const footprint=Math.max(size.x,size.z,.001);
  model.scale.multiplyScalar(targetFootprint/footprint);
  model.updateMatrixWorld(true);
  const after=new THREE.Box3().setFromObject(model);
  const center=after.getCenter(new THREE.Vector3());
  model.position.x-=center.x;
  model.position.z-=center.z;
  model.position.y-=after.min.y;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  return model;
}
function addLocalWorldFallback(assetName,position){
  const [x,,z]=position;
  if(assetName==='arvores_mata'){
    for(let i=0;i<9;i++){
      const a=i*2.399,r=1.2+(i%3)*1.1;
      addTree(env,x+Math.cos(a)*r,z+Math.sin(a)*r,.72+(i%4)*.08);
    }
  }else if(assetName==='estacao_gas'){
    addFactoryFallback(env,x,z,.52);
  }else if(assetName==='subestacao'){
    addFactoryFallback(env,x,z,.48);
  }else if(assetName==='parque_linear'){
    for(let i=0;i<7;i++)addTree(env,x-9+i*3,z,.65);
    addParkBench(env,x-3,z+3,Math.PI);
    addParkBench(env,x+5,z+3,Math.PI);
  }
}
function loadWorldModel(assetName,position,targetFootprint,rotationY=0,linkedComponentId=null){
  beginCoreWorldAsset();
  let settled=false;
  const settle=()=>{if(settled)return;settled=true;finishCoreWorldAsset();};
  gltfLoader.load('./assets/3d/'+assetName+'.glb',gltf=>{
    const model=fitGLTFModel(gltf.scene,targetFootprint);
    model.position.add(v(...position));
    model.rotation.y=rotationY;
    env.add(model);
    loadedWorldAssets.push(model);
    if(exploded)trackFadeRoot(model);
    if(linkedComponentId){
      const linked=components.find(c=>c.id===linkedComponentId);
      if(linked){
        model.traverse(o=>{o.userData.componentRef=linked;});
        environmentHitTargets.push(model);
      }
    }
    loadedWorldAssetCount++;
    $('sceneStatus').textContent='3D ASSETS LOADED · '+loadedWorldAssetCount;
    settle();
  },undefined,error=>{
    console.warn('GLB asset could not be loaded:',assetName,error);
    addLocalWorldFallback(assetName,position);
    $('sceneStatus').textContent='LOCAL 3D FALLBACK · '+assetName;
    settle();
  });
}
async function loadRemoteWorldModel(url,name,position,targetFootprint,rotationY=0,onFailure=null){
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(url,{signal:controller.signal,mode:'cors'});
    if(!response.ok)throw new Error('HTTP '+response.status);
    const buffer=await response.arrayBuffer();
    const basePath=url.slice(0,url.lastIndexOf('/')+1);
    const gltf=await gltfLoader.parseAsync(buffer,basePath);
    const model=fitGLTFModel(gltf.scene,targetFootprint);
    model.position.add(v(...position));model.rotation.y=rotationY;env.add(model);
    loadedWorldAssets.push(model);if(exploded)trackFadeRoot(model);loadedWorldAssetCount++;
    $('sceneStatus').textContent='3D ASSETS LOADED · '+loadedWorldAssetCount;
  }catch(error){
    console.warn('Remote GLB unavailable; using local fallback:',name,error);
    if(onFailure)onFailure();
    $('sceneStatus').textContent='3D ASSET FALLBACK · '+name;
  }finally{
    window.clearTimeout(timeout);
  }
}
function loadWorldAssets(){
  loadWorldModel('estacao_gas',[-27,-.65,18],9.0,0);
  loadWorldModel('subestacao',[-27,-.65,-18],8.5,Math.PI/2);
  loadWorldModel('parque_linear',[0,-.65,72],16.0,Math.PI/2);
  loadWorldModel('arvores_mata',[-78,-.65,0],13.0,0);
  loadWorldModel('arvores_mata',[78,-.65,0],13.0,Math.PI);
  loadWorldModel('arvores_mata',[0,-.65,-73],13.0,Math.PI/2);
  loadRemoteWorldModel('https://cdn.mint.gg/owned-artifacts/0d41effe91717f5b10cbac2b76009bf39376928713714ed4b393149495e28321','factory-building',[78,-.65,-17],14,0,()=>addFactoryFallback(env,78,-17,.90));
  loadRemoteWorldModel('https://cdn.mint.gg/owned-artifacts/4afd5c361bd03cbacc720b29f5256fa5f37717e16e6449b8f3b82a440403ec41','warehouse',[78,-.65,17],13,0,()=>addFactoryFallback(env,78,17,.78));
  for(const [x,z] of [[23,-24],[34,-24]]){
    loadRemoteWorldModel('https://mint.gg/examples/library-imports/cooling-tower.glb','cooling-tower',[x,-.65,z],6,0,()=>addCoolingTowerFallback(env,x,z,1));
  }
  for(const [x,z] of [[24,18],[30,18]]){
    loadRemoteWorldModel('https://mint.gg/examples/library-imports/low-poly-farm-silo.glb','grain-silo',[x,-.65,z],4.5,0,()=>addSiloFallback(env,x,z,.85));
  }
  carActors.forEach(actor=>{
    const file=actor.assetKind==='truck'?'caminhao_lixo':'carro';
    beginCoreWorldAsset();
    let vehicleSettled=false;
    const settleVehicle=()=>{if(vehicleSettled)return;vehicleSettled=true;finishCoreWorldAsset();};
    gltfLoader.load('./assets/3d/'+file+'.glb',gltf=>{
      const model=fitGLTFModel(gltf.scene,actor.assetKind==='truck'?4.4:3.35);
      actor.group.clear();actor.group.add(model);actor.modelLoaded=true;if(exploded)trackFadeRoot(model);
      settleVehicle();
    },undefined,error=>{
      console.warn('Vehicle model fallback:',file,error);
      settleVehicle();
    });
  });
}

function createTraffic(){
  const curve=makeCampusRoadCurve();
  addCar('#e5e7df',.02,.008,'car');addCar('#d65e43',.17,.007,'truck');
  addCar('#357f9b',.33,.0085,'car');addCar('#d9b14d',.49,.0078,'car');
  addCar('#c6d2da',.66,.007,'car');addCar('#e18a47',.82,.0075,'truck');
  carActors.forEach(a=>a.curve=curve);
}

function addPlantFoundation(){
  box(plant,[0,-.35,0],[43,.7,32],M.concrete);
  box(plant,[0,.015,0],[42.4,.08,31.4],M.grass2,false);
  // internal concrete service roads
  box(plant,[0,.075,-12.7],[40,.09,2.0],M.road,false);
  box(plant,[-20,.075,0],[2, .09,26],M.road,false);
  box(plant,[20,.075,0],[2,.09,26],M.road,false);
  // Minimal perimeter fence: fewer posts keep the equipment silhouettes clear.
  for(let x=-20;x<=20;x+=5){
    for(const z of [-14.7,14.7]){
      cyl(plant,[x,.85,z],.055,.055,1.6,M.steelDark,8);
      if(x<20)pipe(plant,[x,.55,z],[Math.min(20,x+5),.55,z],.025,M.steel);
    }
  }
  for(let z=-14.7;z<=14.7;z+=5){
    for(const x of [-20,20]){
      cyl(plant,[x,.85,z],.055,.055,1.6,M.steelDark,8);
      if(z<14.7)pipe(plant,[x,.55,z],[x,.55,Math.min(14.7,z+5)],.025,M.steel);
    }
  }
  // Security gate and compact guardhouse: a clear, readable entrance to the site.
  box(plant,[0,.1,-14.7],[5,.2,.4],M.dark);
  const gatehouse=new THREE.Group();gatehouse.position.set(5.4,-.65,-19.4);env.add(gatehouse);
  box(gatehouse,[0,1.35,0],[3.5,2.7,3.0],M.white);
  box(gatehouse,[0,2.78,0],[3.8,.18,3.3],M.steelDark);
  box(gatehouse,[0,1.65,1.53],[2.55,1.05,.045],M.glass,false);
  box(gatehouse,[-1.42,1.65,1.53],[.07,1.2,.06],M.steelDark,false);
  box(gatehouse,[1.42,1.65,1.53],[.07,1.2,.06],M.steelDark,false);
  box(gatehouse,[0,.48,1.55],[.85,.95,.06],M.blue,false);
  box(gatehouse,[0,2.95,.18],[2.0,.07,.55],M.yellow,false);
  const gateArm=new THREE.Group();gateArm.position.set(0,.12,-16.8);env.add(gateArm);
  cyl(gateArm,[0,.78,0],.09,.09,1.55,M.red,12);
  pipe(gateArm,[0,1.48,0],[4.7,1.48,0],.07,M.white);
  for(let x=.25;x<4.5;x+=.6)box(gateArm,[x,1.49,.05],[.24,.10,.075],M.red,false);
  // Office and utility building
  const office=new THREE.Group();office.position.set(14,0,-10);plant.add(office);
  box(office,[0,1.2,0],[6,2.4,3.5],M.white);
  box(office,[0,2.45,0],[6.2,.18,3.7],M.steelDark);
  for(let i=0;i<3;i++)box(office,[-1.8+i*1.8,1.3,1.78],[1.1,1.1,.05],M.glass,false);
  box(office,[0,.35,1.9],[1.2,.7,.18],M.dark);
  label(office,'CONTROL / OFFICE',[0,3.1,0]);
}


function addStorageTank(parent,x,z,radius,height,variant=0){
  const g=new THREE.Group();g.position.set(x,-.65,z);parent.add(g);
  const shell=[M.tank,M.white,M.blue][variant%3];
  cyl(g,[0,.12,0],radius*1.12,radius*1.12,.24,M.steelDark,28);
  cyl(g,[0,height*.48,0],radius,radius,height*.78,shell,32);
  sphere(g,[0,height*.87,0],[radius,height*.16,radius],shell,24);
  const baseRing=mesh(g,new THREE.TorusGeometry(radius*1.03,.065,8,36),M.steel,[0,.24,0]);baseRing.rotation.x=Math.PI/2;
  for(const seamY of [height*.28,height*.56]){
    const seam=mesh(g,new THREE.TorusGeometry(radius*1.002,.018,6,40),M.steelDark,[0,seamY,0]);seam.rotation.x=Math.PI/2;
  }
  const manway=cyl(g,[0,height*.43,radius+.025],.30,.30,.075,M.steelDark,24);manway.rotation.x=Math.PI/2;
  const hatch=cyl(g,[0,height*.43,radius+.072],.245,.245,.025,M.white,24);hatch.rotation.x=Math.PI/2;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const bolt=cyl(g,[Math.cos(a)*.265,height*.43+Math.sin(a)*.265,radius+.092],.025,.025,.025,M.yellow,8);bolt.rotation.x=Math.PI/2;
  }
  box(g,[0,height*.63,radius+.035],[.72,.34,.06],M.steelDark);
  box(g,[0,height*.63,radius+.071],[.62,.25,.018],M.yellow,false);
  sphere(g,[radius*.72,height*.72,radius*.76],[.09,.09,.09],M.window,12);
  const catwalk=mesh(g,new THREE.TorusGeometry(radius*1.04,.055,8,36),M.yellow,[0,height*.70,0]);catwalk.rotation.x=Math.PI/2;
  cyl(g,[0,height*1.02,0],.18,.18,.42,M.steelDark,16);
  pipe(g,[0,height*.98,0],[0,height*1.25,0],.075,M.pipe);
  for(const side of [-1,1])pipe(g,[side*radius*.76,.28,radius*.74],[side*radius*.76,height*.76,radius*.74],.035,M.steelDark);
  for(let y=.55;y<height*.74;y+=.42)pipe(g,[-radius*.76,y,radius*.74],[radius*.76,y,radius*.74],.025,M.yellow);
  pipe(g,[-radius,.85,0],[-radius-1.1,.85,0],.085,M.pipe);
  pipe(g,[radius,.55,0],[radius+1.0,.55,0],.075,M.gas);
  cyl(g,[radius+1.0,.55,0],.14,.14,.20,M.red,16).rotation.z=Math.PI/2;
  pipe(g,[0,.18,0],[0,-.22,0],.055,M.blue);
  return g;
}
function addPipeRack(parent,x1,x2,z,y=3.6){
  const g=new THREE.Group();parent.add(g);
  for(let x=x1;x<=x2+.01;x+=5){
    box(g,[x,y*.46,z],[.18,y*.92,.18],M.steelDark);
    box(g,[x,y-.10,z],[.55,.16,2.0],M.steel);
    box(g,[x,y-.22,z],[1.25,.10,2.25],M.steelDark);
  }
  for(const zz of [-.72,0,.72]){
    const radius=zz===0?.09:.065;
    pipe(g,[x1,y+.14,z+zz],[x2,y+.14,z+zz],radius,zz===0?M.gas:M.pipe);
    for(const endX of [x1,x2]){
      const endCap=cyl(g,[endX,y+.14,z+zz],radius*1.42,radius*1.42,.12,M.steelDark,16);
      endCap.rotation.z=Math.PI/2;
    }
    for(let x=x1+2.5;x<x2;x+=5){
      const clamp=mesh(g,new THREE.TorusGeometry(zz===0?.12:.095,.025,6,18),M.steelDark,[x,y+.14,z+zz]);
      clamp.rotation.x=Math.PI/2;
      box(g,[x,y+.14,z+zz],[.18,.18,.18],M.steelDark);
    }
  }
  for(let x=x1+2.5;x<x2;x+=5){
    pipe(g,[x-.7,.18,z-.82],[x+.7,y-.12,z+.82],.035,M.steel);
    pipe(g,[x-.7,.18,z+.82],[x+.7,y-.12,z-.82],.035,M.steel);
  }
  for(const x of [x1+2,x2-2]){
    const wheel=mesh(g,new THREE.TorusGeometry(.22,.035,7,20),M.yellow,[x,y+.2,z]);wheel.rotation.x=Math.PI/2;
    pipe(g,[x,y-.25,z],[x,y+.2,z],.045,M.steelDark);
  }
  return g;
}
function addCoolingTowerFallback(parent,x,z,scale=1){
  const g=new THREE.Group();g.position.set(x,-.65,z);g.scale.setScalar(scale);parent.add(g);
  const profile=[new THREE.Vector2(2.55,0),new THREE.Vector2(2.75,.35),new THREE.Vector2(2.88,1.1),new THREE.Vector2(2.62,2.0),new THREE.Vector2(2.05,3.0),new THREE.Vector2(1.85,4.05),new THREE.Vector2(1.92,4.7),new THREE.Vector2(2.08,5.0)];
  mesh(g,new THREE.LatheGeometry(profile,32),M.concrete,[0,0,0]);
  cyl(g,[0,5.0,0],2.12,2.12,.18,M.steelDark,32);
  const band=mesh(g,new THREE.TorusGeometry(2.08,.10,8,32),M.red,[0,4.72,0]);band.rotation.x=Math.PI/2;
  cyl(g,[0,.18,0],2.9,2.9,.35,M.water,32);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    pipe(g,[Math.cos(a)*2.5,.35,Math.sin(a)*2.5],[Math.cos(a)*2.5,1.05,Math.sin(a)*2.5],.055,M.steel);
  }
  return g;
}
function addSiloFallback(parent,x,z,scale=1){
  const g=new THREE.Group();g.position.set(x,-.65,z);g.scale.setScalar(scale);parent.add(g);
  cyl(g,[0,2.1,0],1.65,1.65,4.2,M.steel,28);
  sphere(g,[0,4.2,0],[1.65,.55,1.65],M.white,20);
  cyl(g,[0,4.85,0],.18,.18,.65,M.steelDark,14);
  pipe(g,[0,5.1,0],[.55,5.55,0],.065,M.pipe);
  for(let i=0;i<10;i++){const a=i*Math.PI/5;box(g,[Math.cos(a)*1.72,1.9,Math.sin(a)*1.72],[.055,3.8,.055],M.steelDark);}
  return g;
}
function addFactoryFallback(parent,x,z,scale=1){
  const g=new THREE.Group();g.position.set(x,-.65,z);g.scale.setScalar(scale);parent.add(g);
  box(g,[0,3.2,0],[15,6.4,8],M.red);
  box(g,[0,6.55,0],[15.8,.32,8.7],M.steelDark);
  for(let xw=-5;xw<=5;xw+=2.5)box(g,[xw,3.3,4.05],[1.35,3.4,.07],M.glass,false);
  box(g,[0,1.3,4.1],[3,2.6,.2],M.dark);
  for(const xw of [-5.2,5.2]){
    box(g,[xw,7.25,-2.2],[.65,1.35,.65],M.steelDark);
    cyl(g,[xw,8.5,-2.2],.34,.34,2.0,M.red,16);
    cyl(g,[xw,9.55,-2.2],.40,.40,.18,M.white,16);
  }
  return g;
}
function createLandfillDumpTruck(){
  const root=new THREE.Group();root.scale.set(1.20,1.15,1.35);env.add(root);
  const tireMat=mat('#171d20',.02,.93),rimMat=mat('#9ba7a7',.7,.28),cabMat=mat('#d96e3d',.22,.5),binMat=mat('#d6dfdf',.28,.4);
  box(root,[0,.62,-.05],[2.08,.36,5.2],M.steelDark);
  const wheels=[];
  for(const x of [-1.04,1.04])for(const z of [-1.86,1.72]){
    const wheel=cyl(root,[x,.42,z],.45,.45,.27,tireMat,22);wheel.rotation.z=Math.PI/2;wheels.push(wheel);
    const hub=cyl(root,[x*1.01,.42,z],.21,.21,.285,rimMat,18);hub.rotation.z=Math.PI/2;
  }
  // Cab faces local +Z; reversing its root heading makes it drive toward the landfill.
  box(root,[0,1.34,1.30],[2.02,1.45,1.76],cabMat);
  box(root,[0,1.88,1.37],[1.82,.70,1.20],M.glass,false);
  box(root,[0,1.04,2.19],[1.9,.17,.06],binMat,false);
  for(const x of [-.73,.73]){box(root,[x,.83,2.19],[.24,.16,.08],M.window,false);box(root,[x,2.12,.63],[.16,.14,.18],M.yellow,false);}
  box(root,[0,.93,2.22],[.76,.26,.12],M.steelDark,false);
  for(let i=0;i<5;i++)box(root,[-.34+i*.17,.94,2.29],[.045,.16,.03],M.steel,false);
  for(const x of [-.95,.95]){const mirror=box(root,[x,1.77,1.55],[.10,.30,.12],M.steelDark);mirror.rotation.z=x*.12;}
  const binPivot=new THREE.Group();binPivot.position.set(0,.94,-.52);root.add(binPivot);
  box(binPivot,[0,.63,-1.13],[1.92,1.24,2.86],binMat);
  box(binPivot,[0,1.27,-1.13],[2.00,.13,2.96],M.steelDark);
  for(const x of [-.94,.94]){box(binPivot,[x,.78,-1.13],[.11,1.36,2.9],M.steelDark);for(let z=-2.25;z<=-.1;z+=.52)box(binPivot,[x*1.02,.82,z],[.08,.10,.12],M.yellow,false);}
  for(const z of [-2.35,-.05])box(binPivot,[0,.78,z],[1.92,.10,.12],M.steelDark);
  const tailgate=new THREE.Group();tailgate.position.set(0,1.22,-2.55);binPivot.add(tailgate);
  box(tailgate,[0,-.54,0],[1.82,1.04,.12],cabMat);
  for(let x=-.6;x<=.61;x+=.3)box(tailgate,[x,-.52,.07],[.045,.82,.025],M.yellow,false);
  // Visible tipping bay and a textured waste heap that grows a little each cycle.
  const pile=new THREE.Group();pile.position.set(-39,-.005,19.6);env.add(pile);
  sphere(pile,[0,.48,0],[3.3,.85,2.15],mat('#66574d',0,.98),20);
  const colors=['#6d6656','#8a795f','#52656a','#b28a55','#424d51','#92735a'];
  for(let i=0;i<18;i++){
    const a=i*2.399,r=.55+(i%5)*.43,item=new THREE.Group();item.position.set(Math.cos(a)*r,.38+(i%4)*.16,Math.sin(a)*r*.6);item.rotation.y=a;
    if(i%3===0){sphere(item,[0,.22,0],[.35,.28,.30],mat(colors[i%6],0,.98),12);box(item,[.06,.03,.03],[.23,.18,.22],M.orange,false);}
    else if(i%3===1){box(item,[0,.18,0],[.48,.35,.36],mat(colors[i%6],0,.96));box(item,[0,.365,0],[.42,.025,.31],M.yellow,false);}
    else sphere(item,[0,.2,0],[.31,.22,.42],mat(colors[i%6],0,.99),12);
    pile.add(item);
  }
  const starts=[[-.55,1.55,-2.25],[.45,1.48,-2.25],[-.25,1.65,-1.95],[.65,1.5,-1.9],[0,1.7,-2.35]];
  const drops=starts.map((p,i)=>{const g=new THREE.Group();env.add(g);g.visible=false;if(i%2===0){sphere(g,[0,0,0],[.33,.25,.32],mat(colors[i],0,.98),12);box(g,[.12,-.04,.12],[.18,.16,.17],M.orange,false);}else box(g,[0,0,0],[.48,.34,.42],mat(colors[i],0,.97));return {group:g,startLocal:v(...p),target:v(-39+[-1.1,-.45,.35,1,-.1][i],[-.1,.35,.05,.2,.55][i],19.6+[-.2,.35,-.1,.35,.75][i]),delay:i*.48};});
  landfillDumpSystem={root,binPivot,tailgate,wheels,pile,drops,cycle:24,lastPhase:-1};updateLandfillDumpTruck(0);
}
function smooth01(x){const t=THREE.MathUtils.clamp(x,0,1);return t*t*(3-2*t);}
function updateLandfillDumpTruck(time){
  const truck=landfillDumpSystem;if(!truck)return;
  const phase=time%truck.cycle,cycleNumber=Math.floor(time/truck.cycle);
  const approach=smooth01(phase/6),retreat=smooth01((phase-14.2)/5.6);
  const x=phase<6?THREE.MathUtils.lerp(-58.5,-36.0,approach):phase<14.2?-36.0:phase<19.8?THREE.MathUtils.lerp(-36.0,-58.5,retreat):-58.5;
  truck.root.position.set(x,.035,19.6);truck.root.rotation.y=Math.PI/2;
  const tipping=smooth01((phase-7)/2.7),lowering=1-smooth01((phase-11.3)/2);
  truck.binPivot.rotation.x=phase>=11.3?Math.max(0,.58*lowering):.58*tipping;
  truck.tailgate.rotation.x=phase>=7&&phase<13.6?.92*tipping:0;
  if(phase<truck.lastPhase)truck.drops.forEach(drop=>drop.group.visible=false);truck.lastPhase=phase;
  truck.pile.scale.setScalar(.82+Math.min(cycleNumber,3)*.045+tipping*.04);
  truck.root.updateMatrixWorld(true);
  const dumping=phase>=7&&phase<11.4;
  truck.drops.forEach(drop=>{const p=dumping?smooth01((phase-7.15-drop.delay)/1.6):0;drop.group.visible=dumping&&phase>=7.15+drop.delay;if(drop.group.visible){const start=truck.binPivot.localToWorld(drop.startLocal.clone());drop.group.position.lerpVectors(start,drop.target,p);drop.group.position.y+=Math.sin(p*Math.PI)*.9;drop.group.rotation.set(p*1.2,p*(drop.delay%2?1:-1),p*.7);}});
}
function addLandfillYard(){
  box(env,[-39,-.35,0],[28,.7,23],M.concrete,false);
  box(env,[-39,.015,0],[27.4,.08,22.4],M.grass2,false);
  box(env,[-39,.10,11.65],[28,.18,.28],M.curb,false);
  box(env,[-39,.10,-11.65],[28,.18,.28],M.curb,false);
  for(let x=-52;x<=-26;x+=3.25){
    for(const z of [-11.5,11.5]){
      cyl(env,[x,.65,z],.06,.06,1.25,M.steelDark,8);
      if(x<-26)pipe(env,[x,.35,z],[Math.min(-26,x+3.25),.35,z],.025,M.steel);
    }
  }
  for(let z=-11.5;z<=11.5;z+=3.25)for(const x of [-52,-26])cyl(env,[x,.65,z],.06,.06,1.25,M.steelDark,8);
  box(env,[-39,-.35,19.0],[28,.7,14.0],M.concrete,false);
  // The receiving bay is an open concrete apron; no duplicate asphalt strip crosses it.
  for(let x=-50.5;x<=-27.5;x+=5.75){
    box(env,[x,.012,25.85],[.12,.025,.75],M.yellow,false);
  }
  box(env,[-53.2,-.48,19.0],[.3,.25,14],M.curb,false);box(env,[-24.8,-.48,19.0],[.3,.25,14],M.curb,false);
  box(env,[-39,.18,-11.45],[3.6,.20,.25],M.yellow,false);
  createLandfillDumpTruck();
  label(env,'LANDFILL · GAS WELL FIELD',[-39,8.2,0]);label(env,'WASTE RECEIVING / TIP BAY',[-39,4.0,19.0]);
}
function addIndustrialYard(){
  box(env,[33,-.35,1],[23,.7,22],M.concrete,false);
  box(env,[33,.015,1],[22.4,.08,21.4],M.curb,false);
  const tankSpecs=[[25,-6,1.75,5.0,0],[31,-6,1.75,5.4,1],[37,-6,1.75,4.6,2],[25,3.7,1.75,4.8,1],[31,3.7,1.75,5.1,2],[37,3.7,1.75,4.7,0]];
  tankSpecs.forEach(t=>addStorageTank(env,t[0],t[1],t[2],t[3],t[4]));
  addPipeRack(env,22,44,-6.0,3.5);addPipeRack(env,22,44,3.7,3.5);
  for(const [x,z,radius] of tankSpecs.map(t=>[t[0],t[1],t[2]])){
    const rightX=x+radius+1.0,leftX=x-radius-1.1;
    // Right-side gas outlet rises to the central header at z=row centre.
    pipe(env,[rightX,-.10,z],[rightX,3.64,z],.065,M.gas);
    const topFlange=cyl(env,[rightX,3.64,z],.12,.12,.12,M.steel,18);
    // Left-side service / return nozzle rises to the adjacent rack lane.
    pipe(env,[leftX,.20,z],[leftX,3.64,z],.055,M.pipe);
    pipe(env,[leftX,3.64,z],[leftX,3.64,z-.72],.055,M.pipe);
    const returnFlange=cyl(env,[leftX,3.64,z-.72],.11,.11,.11,M.steel,18);returnFlange.rotation.x=Math.PI/2;
  }
  const pumpPositions=[23.5,29.5,35.5,41.5];
  // Two low-level headers service each pump skid; branch ends meet the pump casing nozzles.
  pipe(env,[22.4,.42,12.20],[42.6,.42,12.20],.075,M.blue);
  pipe(env,[22.4,.42,9.80],[42.6,.42,9.80],.075,M.pipe);
  for(const x of [22.4,42.6]){
    const suctionCap=cyl(env,[x,.42,12.20],.11,.11,.12,M.steelDark,16);suctionCap.rotation.z=Math.PI/2;
    const dischargeCap=cyl(env,[x,.42,9.80],.11,.11,.12,M.steelDark,16);dischargeCap.rotation.z=Math.PI/2;
  }
  for(const x of pumpPositions){
    box(env,[x,-.15,11.0],[2.2,.9,1.5],M.steelDark);
    box(env,[x,.42,11.0],[1.35,.22,.95],M.blue);
    cyl(env,[x,.48,10.45],.34,.34,.36,M.yellow,18);
    pipe(env,[x,.42,11.48],[x,.42,12.20],.055,M.blue);
    pipe(env,[x,.42,10.52],[x,.42,9.80],.055,M.pipe);
    const suctionFlange=cyl(env,[x,.42,11.48],.10,.10,.09,M.steel,14);suctionFlange.rotation.x=Math.PI/2;
    const dischargeFlange=cyl(env,[x,.42,10.52],.10,.10,.09,M.steel,14);dischargeFlange.rotation.x=Math.PI/2;
  }
  const utility=new THREE.Group();utility.position.set(44,-.65,2);env.add(utility);
  box(utility,[0,1.15,0],[4.8,2.3,4.0],M.white);
  box(utility,[0,2.38,0],[5.1,.18,4.3],M.steelDark);
  for(let i=0;i<6;i++)box(utility,[-1.8+i*.72,1.12,2.02],[.35,1.45,.08],M.glass,false);
  for(let i=0;i<4;i++){
    pipe(utility,[-2.1+i*1.4,2.40,-1.2],[-2.1+i*1.4,3.4,-1.2],.055,M.power);
    const gland=cyl(utility,[-2.1+i*1.4,2.40,-1.2],.095,.095,.10,M.steelDark,14);
  }
  label(utility,'UTILITIES / SWITCHGEAR',[0,3.0,0]);
}


function addDialGauge(parent,position,radius=.20,needleAngle=-.55){
  const g=new THREE.Group();g.position.set(...position);parent.add(g);
  const rim=cyl(g,[0,0,0],radius,radius,radius*.30,M.steelDark,24);rim.rotation.x=Math.PI/2;
  const face=cyl(g,[0,0,radius*.19],radius*.82,radius*.82,radius*.045,M.white,24);face.rotation.x=Math.PI/2;
  for(let i=0;i<=8;i++){
    const a=-Math.PI*.78+i*(Math.PI*1.56/8),x=Math.sin(a)*radius*.64,y=Math.cos(a)*radius*.64;
    const tick=box(g,[x,y,radius*.23],[radius*.055,radius*.16,radius*.018],M.dark,false);tick.rotation.z=-a;
  }
  const needle=box(g,[0,radius*.12,radius*.25],[radius*.045,radius*.63,radius*.025],M.red,false);
  needle.rotation.z=needleAngle;sphere(g,[0,0,radius*.28],[radius*.09,radius*.09,radius*.055],M.steelDark,10);
  return g;
}
function addFloorGrate(parent,x,z,size=1){
  box(parent,[x,.07,z],[size,.10,size*.72],M.steelDark,false);
  box(parent,[x,.127,z],[size*.88,.018,size*.58],M.dark,false);
  for(let i=-4;i<=4;i++)box(parent,[x+i*size*.095,.14,z],[.025,.018,size*.52],M.steel,false);
}
function addWarningPlate(parent,position,width=.72,height=.42){
  const [x,y,z]=position;
  box(parent,[x,y,z],[width,height,.055],M.steelDark,false);
  box(parent,[x,y,z+.035],[width*.88,height*.78,.025],M.yellow,false);
  for(let i=-2;i<=2;i++){
    const stripe=box(parent,[x+i*width*.16,y,z+.052],[width*.065,height*.74,.012],M.dark,false);stripe.rotation.z=.55;
  }
}
function addSafetyBarrier(parent,x,y,z,length=4){
  for(const sx of [-length/2,length/2]){
    box(parent,[x+sx,y+.55,z],[.12,1.1,.12],M.yellow);
    box(parent,[x+sx,y+.88,z],[.16,.12,.16],M.dark);
  }
  box(parent,[x,y+.52,z],[length,.12,.11],M.yellow);
  for(let k=-length/2+.35;k<length/2;k+=.7){
    const stripe=box(parent,[x+k,y+.52,z+.065],[.18,.13,.015],M.dark,false);stripe.rotation.z=.55;
  }
}
function addEquipmentMicroDetails(){
  const blower=components.find(c=>c.id==='blower'),blowerInstrument=blower?.parts.find(p=>p.id==='instrument');
  if(blowerInstrument){
    addDialGauge(blowerInstrument.group,[.36,.72,.10],.22,-.72);
    const handwheel=mesh(blowerInstrument.group,new THREE.TorusGeometry(.22,.035,8,24),M.yellow,[.55,.04,.12]);handwheel.rotation.x=Math.PI/2;
    pipe(blowerInstrument.group,[.55,.04,.12],[.55,.38,.12],.045,M.steelDark);
    for(const x of [-.14,.14])for(const z of [-.12,.12])cyl(blowerInstrument.group,[x,.04,z],.035,.035,.06,M.yellow,8);
  }
  const motor=blower?.parts.find(p=>p.id==='motor');
  if(motor){
    for(let i=0;i<10;i++)box(motor.group,[-.86+i*.19,.48,.52],[.055,.56,.025],M.steelDark,false);
    cyl(motor.group,[-.78,.45,.02],.24,.24,.10,M.steelDark,20).rotation.x=Math.PI/2;
    cyl(motor.group,[-.78,.45,.085],.17,.17,.025,M.steel,20).rotation.x=Math.PI/2;
  }
  const treatment=components.find(c=>c.id==='treatment'),vessel=treatment?.parts.find(p=>p.id==='knockout');
  if(vessel){
    for(const y of [.34,1.18]){const seam=mesh(vessel.group,new THREE.TorusGeometry(.59,.022,6,28),M.steelDark,[0,y,0]);seam.rotation.x=Math.PI/2;}
    addDialGauge(vessel.group,[.47,1.35,.36],.17,-.35);addWarningPlate(vessel.group,[0,.88,.59],.56,.30);
    for(const x of [-.32,.32])cyl(vessel.group,[x,.14,.48],.035,.035,.09,M.yellow,8).rotation.x=Math.PI/2;
  }
  const filter=treatment?.parts.find(p=>p.id==='filter');
  if(filter){
    for(let i=0;i<12;i++){const a=i*Math.PI/6;cyl(filter.group,[Math.cos(a)*.53,1.87,Math.sin(a)*.53],.035,.035,.065,M.yellow,8);}
    addDialGauge(filter.group,[.43,1.38,.30],.15,-.95);
  }
  const cooler=treatment?.parts.find(p=>p.id==='cooler');
  if(cooler){
    for(let i=0;i<12;i++)box(cooler.group,[-.47+i*.085,.65,.61],[.018,1.1,.025],M.steelDark,false);
    for(const x of [-.38,.38])pipe(cooler.group,[x,.10,-.28],[x,1.15,-.28],.035,M.gas);
    addDialGauge(cooler.group,[.50,1.0,.60],.13,-.4);
  }
  const engine=components.find(c=>c.id==='engine'),block=engine?.parts.find(p=>p.id==='block');
  if(block){
    for(let i=0;i<6;i++){const x=-1.15+i*.46;for(const z of [-.85,.35])cyl(block.group,[x,1.18,z],.055,.055,.045,M.yellow,8);}
    for(const x of [-1.0,1.0]){
      pipe(block.group,[x,.05,1.02],[x,.48,1.02],.065,M.blue);
      const serviceCap=cyl(block.group,[x,.48,1.02],.105,.105,.10,M.steel,14);
    }
  }
  const radiator=engine?.parts.find(p=>p.id==='radiator');
  if(radiator){
    for(let i=0;i<12;i++)box(radiator.group,[-.51+i*.092,.65,.31],[.018,1.12,.018],M.steelDark,false);
    addDialGauge(radiator.group,[.48,1.12,.32],.13,-.5);
  }
  const exhaust=engine?.parts.find(p=>p.id==='exhaust');
  if(exhaust){for(const y of [.35,1.12]){const clamp=mesh(exhaust.group,new THREE.TorusGeometry(.17,.035,6,20),M.yellow,[0,y,0]);clamp.rotation.x=Math.PI/2;}}
  const transformer=components.find(c=>c.id==='transformer'),tank=transformer?.parts.find(p=>p.id==='tank');
  if(tank){
    addWarningPlate(tank.group,[0,.72,1.04],.85,.40);addDialGauge(tank.group,[.86,.88,1.03],.16,-.75);
    for(let i=0;i<8;i++){const x=-1.05+(i%4)*.70,z=i<4?-.82:.82;cyl(tank.group,[x,1.43,z],.035,.035,.045,M.yellow,8);}
  }
  const cabinet=transformer?.parts.find(p=>p.id==='cabinet');
  if(cabinet){
    for(let i=0;i<4;i++)sphere(cabinet.group,[-.18+i*.12,1.10,.23],[.035,.035,.035],i===0?M.green:(i===1?M.yellow:M.red),10);
    addWarningPlate(cabinet.group,[0,.30,.24],.48,.22);
  }
  // Additional visual engineering details: well screens, flange bolts, machine guards, cooling fans and earthing.
  {
    const landfill=components.find(c=>c.id==='landfill');
    const wells=landfill?.parts.find(p=>p.id==='wells');
    if(wells){
      for(let i=0;i<7;i++){
        const x=-7.2+(i%4)*4.35,z=-3.6+Math.floor(i/4)*4.5;
        // Screen slots on the vertical gas wells indicate the perforated collection section below the surface.
        for(let y=.85;y<=3.35;y+=.42){
          for(let k=0;k<8;k++){
            const a=k*Math.PI/4;
            const slot=box(wells.group,[x+Math.cos(a)*.108,y,z+Math.sin(a)*.108],[.018,.075,.018],M.dark,false);
            slot.rotation.y=-a;
          }
        }
        for(const y of [.55,1.9,3.25]){
          const collar=mesh(wells.group,new THREE.TorusGeometry(.132,.018,6,20),M.steelDark,[x,y,z]);
          collar.rotation.x=Math.PI/2;
        }
      }
    }
    const header=landfill?.parts.find(p=>p.id==='header');
    if(header){
      for(const [x,z] of [[-8.5,-3.6],[-8.5,.9],[8.5,-3.6],[8.5,.9]]){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          const bolt=cyl(header.group,[x,4.1+Math.cos(a)*.20,z+Math.sin(a)*.20],.028,.028,.08,M.yellow,8);
          bolt.rotation.z=Math.PI/2;
        }
      }
      for(const [x,z] of [[-7.2,-3.6],[-2.85,-3.6],[1.5,-3.6],[5.85,-3.6],[-7.2,.9],[-2.85,.9],[1.5,.9]]){
        const saddle=mesh(header.group,new THREE.TorusGeometry(.16,.025,6,18),M.steel,[x,4.1,z]);
        saddle.rotation.x=Math.PI/2;
      }
    }
  }
  {
    const pipework=components.find(c=>c.id==='pipe');
    const main=pipework?.parts.find(p=>p.id==='main');
    if(main){
      for(const x of [-2,2.1]){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          const bolt=cyl(main.group,[x,.9+Math.cos(a)*.19,Math.sin(a)*.19],.03,.03,.08,M.yellow,8);
          bolt.rotation.z=Math.PI/2;
        }
      }
      addDialGauge(main.group,[.2,1.30,.12],.16,-.55);
    }
    const valve=pipework?.parts.find(p=>p.id==='valve');
    if(valve){
      const hub=cyl(valve.group,[0,1.88,0],.10,.10,.12,M.steelDark,16);
      for(let k=0;k<4;k++){
        const a=k*Math.PI/2;
        const spoke=box(valve.group,[Math.cos(a)*.135,1.88,Math.sin(a)*.135],[.29,.045,.045],M.steel);
        spoke.rotation.y=a;
      }
      for(const x of [-.32,.32]){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          const bolt=cyl(valve.group,[x,.9+Math.cos(a)*.20,Math.sin(a)*.20],.025,.025,.07,M.yellow,8);
          bolt.rotation.z=Math.PI/2;
        }
      }
    }
    const drain=pipework?.parts.find(p=>p.id==='drain');
    if(drain){
      addDialGauge(drain.group,[.28,.76,.30],.12,-.25);
      const level=box(drain.group,[.285,.38,.306],[.035,.42,.025],M.blue,false);
    }
    // Support saddle clamps are integrated with the floor-mounted frame in buildPipeNetwork().
  }
  {
    const blower=components.find(c=>c.id==='blower');
    const casing=blower?.parts.find(p=>p.id==='casing');
    if(casing){
      for(const x of [-1.35,1.35]){
        for(let k=0;k<10;k++){
          const a=k*Math.PI/5;
          const bolt=cyl(casing.group,[x,.55+Math.cos(a)*.16,Math.sin(a)*.16],.027,.027,.075,M.yellow,8);
          bolt.rotation.z=Math.PI/2;
        }
      }
    }
    const motor=blower?.parts.find(p=>p.id==='motor');
    if(motor){
      box(motor.group,[.12,1.08,.32],[.48,.28,.48],M.steelDark);
      box(motor.group,[.12,1.09,.57],[.34,.16,.025],M.yellow,false);
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3;
        const rib=box(motor.group,[-.82,.45,Math.cos(a)*.42],[.04,.48,.045],M.steelDark);
        rib.rotation.x=a;
      }
    }
    // A separate guard makes the motor-to-blower shaft and coupling location readable.
    const guard=part(blower,'coupling-guard','ฝาครอบเพลาและคัปปลิง','โครงครอบป้องกันบริเวณเพลาหมุนระหว่างมอเตอร์กับ Blower ลดความเสี่ยงจากการสัมผัสชิ้นส่วนหมุน',[ -.22,.92,0]);
    box(guard.group,[0,.42,0],[.88,.42,.72],M.steelDark);
    box(guard.group,[0,.66,0],[.92,.055,.76],M.steel);
    for(let k=0;k<7;k++)box(guard.group,[-.34+k*.113,.69,.39],[.035,.22,.025],M.yellow,false);
    for(const x of [-.32,.32])cyl(guard.group,[x,.18,.38],.045,.045,.06,M.yellow,10);
  }
  {
    const treatment=components.find(c=>c.id==='treatment');
    const cooler=treatment?.parts.find(p=>p.id==='cooler');
    if(cooler){
      // Fan and protective grille on the gas cooler.
      const fanRing=mesh(cooler.group,new THREE.TorusGeometry(.39,.035,8,28),M.steelDark,[0,1.48,-.2]);
      fanRing.rotation.x=Math.PI/2;
      cyl(cooler.group,[0,1.49,-.2],.12,.12,.16,M.steelDark,20);
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3;
        const blade=box(cooler.group,[Math.cos(a)*.20,1.50,-.2+Math.sin(a)*.20],[.28,.045,.095],M.blue,false);
        blade.rotation.y=-a-.45;
      }
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6;
        const spoke=box(cooler.group,[Math.cos(a)*.36,1.53,-.2+Math.sin(a)*.36],[.035,.035,.035],M.steelDark,false);
      }
    }
    // Knockout internals are now built as a separate selectable assembly in buildTreatment().
  }
  {
    const flare=components.find(c=>c.id==='flare');
    if(flare){
      const platform=part(flare,'access-platform','แท่นตรวจสอบและราวกันตกบนปล่อง','แท่นเหล็กสำหรับตรวจสอบหัวเผาและอุปกรณ์บนปล่อง พร้อมราวกันตกโดยรอบ',[0,16.7,0]);
      const deck=mesh(platform.group,new THREE.TorusGeometry(1.12,.10,8,36),M.steelDark,[0,0,0]);deck.rotation.x=Math.PI/2;
      const rail=mesh(platform.group,new THREE.TorusGeometry(1.18,.035,8,36),M.yellow,[0,.88,0]);rail.rotation.x=Math.PI/2;
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6,x=Math.cos(a)*1.18,z=Math.sin(a)*1.18;
        pipe(platform.group,[x,.08,z],[x,.88,z],.035,M.steel);
      }
      const pilot=part(flare,'pilot-ignition','ชุด Pilot และระบบจุดติดไฟ','หัวจุด Pilot และอุปกรณ์จุดประกายไฟที่ช่วยเริ่มและรักษาเปลวไฟที่หัวเผา',[0,18.0,.72]);
      box(pilot.group,[0,.15,.55],[.48,.35,.34],M.steelDark);
      box(pilot.group,[0,.38,.55],[.35,.08,.20],M.yellow,false);
      pipe(pilot.group,[0,.05,.34],[0,.05,-.40],.045,M.pipe);
      pipe(pilot.group,[.17,.28,.46],[.17,.72,.12],.025,M.power);
      for(const side of [-1,1]){
        box(pilot.group,[side*.36,.17,.55],[.08,.38,.08],M.steel);
      }
      const guys=flare.parts.find(p=>p.id==='guys');
      if(guys){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4,x=Math.cos(a)*4.5,z=Math.sin(a)*4.5;
          box(guys.group,[x,-8.72,z],[.48,.14,.48],M.steelDark);
          cyl(guys.group,[x,-8.60,z],.08,.08,.18,M.yellow,10);
        }
      }
    }
  }
  {
    const engine=components.find(c=>c.id==='engine');
    const alternator=engine?.parts.find(p=>p.id==='alternator');
    if(alternator){
      // Terminal box and cooling slots on the alternator casing.
      box(alternator.group,[.10,1.15,.70],[.75,.38,.56],M.steelDark);
      box(alternator.group,[.10,1.18,.99],[.58,.22,.025],M.yellow,false);
      for(let k=0;k<8;k++)box(alternator.group,[-.60+k*.17,.55,.81],[.035,.65,.025],M.steel,false);
    }
    const airIntake=part(engine,'air-intake','ชุดกรองอากาศและท่อไอดี','กรองฝุ่นจากอากาศเผาไหม้และนำอากาศเข้าสู่ท่อร่วมไอดีของเครื่องยนต์',[ -.8,2.45,-1.0]);
    cyl(airIntake.group,[0,.30,0],.35,.35,.70,M.white,24);
    cyl(airIntake.group,[0,.68,0],.40,.40,.12,M.steelDark,24);
    for(let y=.12;y<.62;y+=.09){
      const ring=mesh(airIntake.group,new THREE.TorusGeometry(.35,.018,6,24),M.blue,[0,y,0]);
      ring.rotation.x=Math.PI/2;
    }
    pipe(airIntake.group,[0,.25,.34],[0,.25,.78],.09,M.pipe);
    box(airIntake.group,[0,.22,.84],[.38,.32,.18],M.steel);
  }
  {
    const transformer=components.find(c=>c.id==='transformer');
    const bushings=transformer?.parts.find(p=>p.id==='bushings');
    if(bushings){
      for(let i=0;i<3;i++){
        const x=-.65+i*.65;
        for(let k=0;k<5;k++){
          const rib=cyl(bushings.group,[x,.07+k*.105,0],.205-k*.012,.205-k*.012,.045,M.white,18);
        }
        const terminal=cyl(bushings.group,[x,.72,0],.085,.085,.18,M.steelDark,16);
      }
    }
    const radiators=transformer?.parts.find(p=>p.id==='radiators');
    if(radiators){
      for(let i=0;i<8;i++){
        for(let y=.12;y<1.05;y+=.15){
          box(radiators.group,[.14,y,-.8+i*.22],[.07,.035,.12],M.steelDark,false);
        }
      }
    }
    const earth=part(transformer,'earthing','สายดินและจุดต่อลงดิน','ตัวนำต่อโครงถังหม้อแปลงเข้าระบบสายดิน เพื่อระบายกระแสผิดปกติและช่วยลดความเสี่ยงไฟฟ้าดูด',[1.48,.32,1.15]);
    box(earth.group,[0,.12,0],[.32,.18,.30],M.steelDark);
    pipe(earth.group,[0,.10,0],[0,-.30,0],.045,M.yellow);
    pipe(earth.group,[0,-.30,0],[.55,-.30,.10],.035,M.yellow);
    const lug=cyl(earth.group,[0,.16,0],.10,.10,.08,M.steel,12);lug.rotation.z=Math.PI/2;
  }
  for(const [x,z] of [[-14,-5],[-7,8],[2,-7],[9,8],[16,-5]])addFloorGrate(plant,x,z,.68);
  for(const [x,z] of [[-18,-9],[-12,-9],[-2,-9],[6,-9],[15,-9],[19,8]])addWarningPlate(plant,[x,.22,z],.75,.38);
  for(const x of [-17,-8,1,10,18]){
    box(plant,[x,.23,-11.45],[1.3,.36,.10],M.steelDark);
    box(plant,[x,.45,-11.45],[.92,.08,.08],M.yellow,false);
  }
  for(const x of [24,30,36,42]){
    box(env,[x,.24,13.0],[1.15,.46,.10],M.steelDark);box(env,[x,.49,13.0],[.82,.08,.08],M.yellow,false);
    const post=new THREE.Group();post.position.set(x,-.65,12.6);env.add(post);
    cyl(post,[0,.65,0],.045,.045,1.3,M.steelDark,10);sphere(post,[0,1.35,0],[.13,.13,.13],M.window,12);
  }
  addSafetyBarrier(env,44,-.65,1,5.5);
}
function addRoamingPeople(){
  const walkers=[
    {name:'Field Engineer',y:-.65,speed:.88,phase:.2,skin:'#b9795b',shirt:'#28475b',pants:'#29343b',hair:'#30231f',vest:true,hardHat:true,points:[[-24,18],[-23,25],[-10,27],[8,27],[23,25],[25,16],[24,-14],[8,-18],[-14,-18]]},
    {name:'Maintenance Worker',y:.055,speed:.72,phase:1.8,skin:'#d09a78',shirt:'#344d59',pants:'#27323a',hair:'#38271e',vest:true,hardHat:true,points:[[22.4,-9],[43,-9],[44,11],[38,12],[23,11]]},
    {name:'Park Visitor',y:-.65,speed:.58,phase:3.4,skin:'#d49b7e',shirt:'#e0b15f',pants:'#34465a',hair:'#49302a',backpack:true,longHair:true,points:[[-78,-8],[-58,-8],[-57,9],[-77,10]]},
    {name:'Site Inspector',y:.055,speed:.66,phase:4.6,skin:'#9f654c',shirt:'#e7e4d9',pants:'#3b4850',hair:'#282321',vest:true,hardHat:true,points:[[-47.2,9.2],[-30.8,9.2],[-30.8,19.2],[-47.2,19.2]]},
    {name:'Casual Visitor',y:-.65,speed:.76,phase:2.5,skin:'#c78b6b',shirt:'#628c72',pants:'#4a4e64',hair:'#3e2b26',backpack:true,points:[[-44,-27],[0,-27],[44,-27],[44,27],[0,27],[-44,27]]},
    {name:'Operations Staff',y:-.65,speed:.82,phase:5.2,skin:'#e0ac8c',shirt:'#335b72',pants:'#303b42',hair:'#382c27',vest:true,hardHat:true,points:[[24,18],[18,23],[-5,23],[-22,20],[-23,15],[-12,17],[12,17]]}
  ];
  walkers.forEach((spec,index)=>{
    const actor=createHumanoid({
      human:true,bodyMat:mat(spec.shirt,.03,.78),pantsMat:mat(spec.pants,.02,.88),
      vestMat:spec.vest?mat(index%2?'#e3a343':'#e36c37',.05,.72):M.orange,
      skinColor:spec.skin,hairMat:mat(spec.hair,0,.94),hardHat:!!spec.hardHat,
      vest:!!spec.vest,backpack:!!spec.backpack,longHair:!!spec.longHair,phase:spec.phase
    });
    actor.name=spec.name;actor.groundY=spec.y;
    actor.walkCurve=new THREE.CatmullRomCurve3(spec.points.map(([x,z])=>v(x,0,z)),true,'catmullrom',.16);
    actor.walkCurveLength=actor.walkCurve.getLength();actor.walkProgress=(index*.173)%1;actor.walkSpeed=spec.speed;
    actor.root.visible=true;npcActors.push(actor);
  });
}

function buildLandfill(){
  const c=makeComponent('landfill','พื้นที่ฝังกลบและบ่อรวบรวมก๊าซ','GAS COLLECTION',
    'ขยะอินทรีย์ภายในหลุมฝังกลบย่อยสลายภายใต้สภาวะไร้ออกซิเจน เกิดก๊าซชีวภาพซึ่งมีมีเทนและคาร์บอนไดออกไซด์เป็นองค์ประกอบหลัก',
    'บ่อก๊าซแนวดิ่งเชื่อมต่อกับท่อสาขาเพื่อดูดรวบรวมก๊าซเข้าสู่ท่อ Header โดยมีชั้นคลุมหลุมและระบบควบคุมการรั่วซึม',
    {a:'250',b:'52'},[-39,0,0]);
  const cap=part(c,'cover','ชั้นคลุมหลุมและมวลขยะ','ชั้นคลุมดิน/วัสดุคลุมและมวลขยะภายในหลุม เป็นบริเวณที่เกิดการย่อยสลายแบบไม่ใช้ออกซิเจน',[-.8,.25,0]);
  const pitGeometry=new THREE.BufferGeometry();
  const pitVertices=[],pitIndices=[];
  const pitRings=14,pitSegments=64,pitRx=10.2,pitRz=8.0,pitDepth=1.75;
  for(let ring=0;ring<=pitRings;ring++){
    const t=ring/pitRings;
    for(let seg=0;seg<=pitSegments;seg++){
      const a=seg/pitSegments*Math.PI*2;
      pitVertices.push(Math.cos(a)*pitRx*t,-pitDepth*(1-t)*(1-t),Math.sin(a)*pitRz*t);
      if(ring<pitRings&&seg<pitSegments){
        const k=ring*(pitSegments+1)+seg;
        pitIndices.push(k,k+1,k+pitSegments+1,k+1,k+pitSegments+2,k+pitSegments+1);
      }
    }
  }
  pitGeometry.setAttribute('position',new THREE.Float32BufferAttribute(pitVertices,3));
  pitGeometry.setIndex(pitIndices);pitGeometry.computeVertexNormals();
  mesh(cap.group,pitGeometry,M.soil,[-.5,.22,0]);
  const pitRim=mesh(cap.group,new THREE.TorusGeometry(1,.22,8,64),M.grass2,[-.5,.24,0]);
  pitRim.rotation.x=Math.PI/2;pitRim.scale.set(10.45,1,8.25);
  // Low berms define a real excavated landfill cell rather than a tall mound.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=-.5+Math.cos(a)*10.35,z=Math.sin(a)*8.15;
    const bank=mesh(cap.group,new THREE.DodecahedronGeometry(1,0),i%2?M.grass2:M.soil,[x,.42,z]);
    bank.scale.set(1.9,.55,1.45);
  }

  // Mixed municipal solid waste is scattered over the exposed landfill slope.
  const wasteBagMats=['#26343a','#344a43','#43535b','#6b5945','#34383d'].map(color=>mat(color,.02,.96));
  const cardboardMat=mat('#9a7550',0,.96),paperMat=mat('#c2b69b',0,.98);
  const plasticMat=mat('#4e8691',.05,.48),scrapMat=mat('#717b7a',.58,.72);
  const bagPositions=[];
  for(let i=0;i<88;i++){
    const angle=(i*2.3999632297)+.22;
    const radius=.12+(i%7)*.115;
    const nx=Math.cos(angle)*radius,nz=Math.sin(angle)*radius;
    const x=-.5+nx*10.0,z=nz*7.8;
    const surfaceY=-1.75*(1-radius)*(1-radius);
    bagPositions.push({x,y:surfaceY,z,angle,index:i});
  }
  bagPositions.forEach(({x,y,z,angle,index:i})=>{
    const item=new THREE.Group();
    item.position.set(x,y+.015,z);
    item.rotation.y=angle*.72+(i%3)*.42;
    item.scale.setScalar(.72+(i%5)*.12);
    const kind=i%6;
    if(kind===0||kind===3){
      const color=wasteBagMats[i%wasteBagMats.length];
      sphere(item,[0,.17,0],[.34+(i%3)*.045,.22,.28],color,16);
      sphere(item,[.02,.32,-.015],[.13,.10,.14],color,12);
      cyl(item,[.02,.405,-.015],.045,.06,.12,M.yellow,8);
      for(let n=0;n<3;n++)sphere(item,[-.20+n*.18,.055,.12],[.07,.035,.07],color,8);
    }else if(kind===1){
      box(item,[0,.18,0],[.58,.34,.48],cardboardMat);
      box(item,[-.18,.365,0],[.24,.035,.48],M.soil).rotation.z=-.18;
      box(item,[.18,.365,0],[.24,.035,.48],cardboardMat).rotation.z=.22;
      box(item,[0,.24,.248],[.22,.16,.015],paperMat,false);
    }else if(kind===2){
      const bottle=cyl(item,[0,.12,0],.105,.14,.48,plasticMat,12);bottle.rotation.z=Math.PI/2;
      const neck=cyl(item,[.27,.12,0],.055,.075,.12,plasticMat,10);neck.rotation.z=Math.PI/2;
      const cap=cyl(item,[.345,.12,0],.06,.06,.07,M.yellow,10);cap.rotation.z=Math.PI/2;
    }else if(kind===4){
      const tyre=mesh(item,new THREE.TorusGeometry(.25,.09,8,20),M.dark,[0,.13,0]);tyre.rotation.x=Math.PI/2;tyre.rotation.z=.22;
      const hub=cyl(item,[0,.13,0],.14,.14,.08,scrapMat,16);hub.rotation.x=Math.PI/2;
    }else{
      const scrap=mesh(item,new THREE.DodecahedronGeometry(.24,0),i%2?paperMat:scrapMat,[0,.14,0]);
      scrap.scale.set(1.45,.55,.82);scrap.rotation.set(.25,angle,.42);
      box(item,[.18,.04,-.12],[.38,.07,.13],cardboardMat).rotation.z=-.26;
    }
    cap.group.add(item);
  });
  // A loose windrow of bags, broken packaging and paper at the toe of the slope.
  for(let i=0;i<26;i++){
    const x=-4.5+(i%10)*.96,z=2.8+Math.floor(i/10)*.58;
    const r=Math.min(.92,Math.hypot((x+.5)/10.2,z/8.0));
    const item=new THREE.Group();item.position.set(x,-1.75*(1-r)*(1-r)+(i%3)*.025,z);item.rotation.y=i*.81;
    if(i%3===0){
      const color=wasteBagMats[i%wasteBagMats.length];
      sphere(item,[0,.18,0],[.35,.22,.29],color,16);
      sphere(item,[.03,.32,.02],[.12,.10,.13],color,12);
    }else if(i%3===1){
      box(item,[0,.18,0],[.52,.34,.42],cardboardMat);
      box(item,[0,.365,.02],[.50,.035,.18],paperMat,false);
    }else{
      const paper=mesh(item,new THREE.DodecahedronGeometry(.22,0),paperMat,[0,.12,0]);paper.scale.set(1.4,.45,.9);
      const bottle=cyl(item,[.18,.11,.12],.08,.10,.34,plasticMat,12);bottle.rotation.z=1.15;
    }
    cap.group.add(item);
  }

  const wells=part(c,'wells','บ่อรวบรวมก๊าซแนวดิ่ง','ท่อบ่อก๊าซเจาะลงในมวลขยะ มีช่องรับก๊าซและท่อแนวดิ่งต่อขึ้นสู่ Header',[-.2,0,0]);
  for(let i=0;i<7;i++){
    const x=-7.2+(i%4)*4.35,z=-3.6+Math.floor(i/4)*4.5;
    pipe(wells.group,[x,.3,z],[x,4.1,z],.105,M.gas);
    cyl(wells.group,[x,4.12,z],.18,.18,.14,M.yellow,16);
    const tee=cyl(wells.group,[x,4.02,z],.16,.16,.18,M.steelDark,16);tee.rotation.z=Math.PI/2;
    cyl(wells.group,[x,.35,z],.19,.19,.14,M.steel);
  }
  const hdr=part(c,'header','ท่อ Header รวบรวมก๊าซ','ท่อ Header เชื่อมบ่อรวบรวมหลายจุดเข้าด้วยกัน ก่อนส่งก๊าซเข้าสู่ระบบดูดและปรับสภาพ',[-.2,0,0]);
  pipe(hdr.group,[-8.5,4.1,-3.6],[8.5,4.1,-3.6],.14,M.gas);
  pipe(hdr.group,[-8.5,4.1,.9],[8.5,4.1,.9],.14,M.gas);
  // Merge the two well-field collector laterals at the same header outlet.
  pipe(hdr.group,[8.5,4.1,-3.6],[8.5,4.1,.9],.14,M.gas);
  const farLateralFlange=cyl(hdr.group,[8.5,4.1,.9],.22,.22,.14,M.steel,20);farLateralFlange.rotation.x=Math.PI/2;
  // The vertical gas wells rise to the exact header centreline; saddle tees are centred on every crossing.
  for(let x=-7.2;x<=6.0;x+=4.35){
    for(const z of [-3.6,.9]){
      const saddle=cyl(hdr.group,[x,4.1,z],.205,.205,.18,M.steelDark,18);saddle.rotation.z=Math.PI/2;
    }
  }
  for(const z of [-3.6,.9]){
    const blindEnd=cyl(hdr.group,[-8.5,4.1,z],.22,.22,.14,M.steelDark,20);blindEnd.rotation.z=Math.PI/2;
  }
  // Header outlet flange sits on the west-to-east collection main at its exact end point.
  const outletFlange=cyl(hdr.group,[8.5,4.1,-3.6],.23,.23,.16,M.steel,24);outletFlange.rotation.z=Math.PI/2;
  finishComponent(c,'01  LANDFILL GAS',[0,7.4,0]);return c;
}
function buildPipeNetwork(){
  const c=makeComponent('pipe','ระบบท่อรวบรวมและควบคุมก๊าซ','GAS HEADER',
    'เครือข่ายท่อรวบรวมก๊าซจากบ่อแนวดิ่งเข้าสู่ท่อเมน ต้องจัดความลาดเอียงและจุดระบายคอนเดนเสทให้เหมาะสม',
    'ท่อสาขาเชื่อมต่อเข้าท่อเมน มีวาล์วแยกส่วน จุดวัดความดัน และจุดระบายของเหลว เพื่อการควบคุมและบำรุงรักษา',
    {a:'250',b:'4.5'},[-6.2,0,3.4]);
  const main=part(c,'main','ท่อเมนก๊าซ','ท่อเมนรับก๊าซจาก Header แล้วส่งต่อไปยัง Blower และชุดปรับปรุงคุณภาพ',[-.2,.8,0]);
  pipe(main.group,[-2,.9,0],[2.1,.9,0],.14,M.pipe);
  // Low-point condensate take-off branch; the external blue route continues to the drain pot.
  pipe(main.group,[.95,.9,0],[.95,.76,0],.06,M.blue);
  for(const x of [-2.0,-1.5,-.3,1.0,2.1]){
    const flange=cyl(main.group,[x,.9,0],x===-2.0||x===2.1?.23:.2,x===-2.0||x===2.1?.23:.2,.12,M.steel,20);
    flange.rotation.z=Math.PI/2;
  }
  const valve=part(c,'valve','วาล์วควบคุมและหน้าแปลน','วาล์วใช้แยกส่วนหรือปรับการไหล ข้อต่อหน้าแปลนช่วยให้ถอดอุปกรณ์เพื่อซ่อมบำรุงได้',[-.1,.8,0]);
  cyl(valve.group,[0,.9,0],.28,.28,.42,M.red,20).rotation.z=Math.PI/2;
  pipe(valve.group,[0,1.1,0],[0,1.75,0],.07,M.steel);
  const wheel=mesh(valve.group,new THREE.TorusGeometry(.28,.045,8,24),M.yellow,[0,1.88,0]);wheel.rotation.x=Math.PI/2;
  for(const x of [-.32,.32])cyl(valve.group,[x,.9,0],.23,.23,.1,M.steel,20).rotation.z=Math.PI/2;
  const drain=part(c,'drain','ชุดดักและระบายคอนเดนเสท','จุดรวบรวมของเหลวที่ควบแน่นในท่อ ต้องระบายอย่างควบคุมและจัดการน้ำเสียอย่างเหมาะสม',[1.45,0,.85]);
  cyl(drain.group,[0,.55,0],.36,.36,.9,M.tank,22);
  cyl(drain.group,[0,1.04,0],.18,.18,.12,M.steel);
  pipe(drain.group,[0,.1,0],[0,-.25,0],.055,M.blue);
  cyl(drain.group,[0,-.25,0],.085,.085,.10,M.steelDark,14);
  cyl(drain.group,[0,.82,0],.105,.105,.16,M.red,16);
  const drainWheel=mesh(drain.group,new THREE.TorusGeometry(.12,.025,6,18),M.yellow,[0,.94,0],false);
  drainWheel.rotation.x=Math.PI/2;
  const support=part(c,'support','ฐานรองรับท่อ','โครงเหล็กและ Saddle รองรับท่อ ลดการแอ่นตัวและแรงที่กระทำกับข้อต่อ',[.15,0,0]);
  for(const x of [-1.2,0,1.2]){
    box(support.group,[x,.71,0],[.16,1.42,.16],M.steel);
    box(support.group,[x,.04,0],[.48,.08,.42],M.steelDark);
    box(support.group,[x,1.49,0],[.54,.14,.46],M.steel);
    for(const dx of [-.16,.16])for(const dz of [-.13,.13])
      cyl(support.group,[x+dx,.012,dz],.035,.035,.035,M.yellow,8);
    const saddle=mesh(support.group,new THREE.TorusGeometry(.17,.025,6,20),M.yellow,[x,1.68,0],false);
    saddle.rotation.y=Math.PI/2;
  }
  finishComponent(c,'02  GAS PIPEWORK',[0,2.6,0]);return c;
}
function buildBlower(){
  const c=makeComponent('blower','เครื่องเป่าก๊าซ / Gas Booster','GAS BOOSTER',
    'สร้างความดันต่างเพื่อดูดก๊าซจากหลุมฝังกลบและส่งผ่านชุดปรับปรุงคุณภาพก๊าซ โดยต้องควบคุมการรั่วและสภาวะการทำงาน',
    'มอเตอร์ขับ Blower หรือ Roots blower ทำหน้าที่เพิ่มความดัน/สร้างแรงดูด มีวาล์วกันกลับและเครื่องมือวัดความดัน',
    {a:'250',b:'4.5'},[-1.5,0,3.0]);
  const skid=part(c,'skid','ฐานเครื่องและ Skid','ฐานเหล็กใช้ยึดเครื่องจักร ลดการสั่นสะเทือนและช่วยจัดแนวเพลา', [0,.12,0]);
  box(skid.group,[0,.18,0],[4.2,.26,2.8],M.steelDark);
  for(const x of [-1.7,1.7])for(const z of [-1,1])box(skid.group,[x,.42,z],[.2,.38,.2],M.steel);
  const motor=part(c,'motor','มอเตอร์ขับ','มอเตอร์ไฟฟ้าส่งกำลังผ่านเพลาไปยังชุด Blower มีฝาครอบระบายอากาศและฐานยึด',[-1.1,.95,0]);
  cyl(motor.group,[0,.45,0],.58,.58,1.65,M.blue,32).rotation.z=Math.PI/2;
  for(let i=0;i<8;i++){const x=-.72+i*.2;box(motor.group,[x,.46,0],[.06,.7,1.0],M.steel);}
  cyl(motor.group,[.95,.45,0],.15,.15,.35,M.steel).rotation.z=Math.PI/2;
  const casing=part(c,'casing','ตัวเรือน Blower','ตัวเรือนและหน้าแปลนจัดแนวร่วมแกนกับมอเตอร์ เพื่อครอบชุดโรเตอร์และนำก๊าซผ่านช่องดูด/จ่าย',[.55,.95,0]);
  cyl(casing.group,[0,.55,0],.82,.82,1.05,M.tank,40).rotation.z=Math.PI/2;
  const face=cyl(casing.group,[-.53,.55,0],.61,.61,.10,M.steelDark,36);face.rotation.z=Math.PI/2;
  // Suction and discharge nozzles share the blower shaft elevation and have visible end flanges.
  pipe(casing.group,[-1.35,.55,0],[-.525,.55,0],.11,M.gas);
  pipe(casing.group,[.525,.55,0],[1.35,.55,0],.11,M.gas);
  for(const x of [-1.35,1.35]){
    const flange=cyl(casing.group,[x,.55,0],.19,.19,.14,M.steel,20);flange.rotation.z=Math.PI/2;
  }
  const impeller=part(c,'impeller','โรเตอร์และใบพัด','โรเตอร์วางร่วมแกนกับเพลามอเตอร์ หมุนภายในตัวเรือนเพื่อเพิ่มแรงดันและส่งก๊าซไปยังท่อจ่าย',[.55,.95,0]);
  const rotor=cyl(impeller.group,[0,.55,0],.34,.34,.20,M.yellow,28);rotor.rotation.z=Math.PI/2;
  const fanHub=cyl(impeller.group,[.14,.55,0],.13,.13,.12,M.steelDark,24);fanHub.rotation.z=Math.PI/2;
  for(let i=0;i<6;i++){const a=i*Math.PI/3;const blade=box(impeller.group,[.08,.55+Math.cos(a)*.22,Math.sin(a)*.22],[.28,.055,.07],M.yellow);blade.rotation.x=a;}
  const instrument=part(c,'instrument','เกจและวาล์วกันกลับ','Pressure gauge และ Check valve ใช้ตรวจสอบสภาพการเดินระบบและป้องกันการไหลย้อนกลับ',[0,1.95,.95]);
  cyl(instrument.group,[0,.2,0],.22,.22,.13,M.steel,20).rotation.x=Math.PI/2;
  cyl(instrument.group,[0,.47,0],.17,.17,.08,M.white,20).rotation.x=Math.PI/2;
  pipe(instrument.group,[0,.2,-.65],[0,.2,-.12],.07,M.pipe);
  finishComponent(c,'03  BLOWER / BOOSTER',[0,3.3,0]);c.spinPart=impeller;return c;
}
function buildTreatment(){
  const c=makeComponent('treatment','ชุดปรับปรุงคุณภาพก๊าซ','GAS CONDITIONING',
    'ลดความชื้นและสิ่งปนเปื้อนที่อาจส่งผลต่อเครื่องยนต์ เช่น หยดน้ำ ฝุ่น และสารประกอบบางชนิด ตามข้อกำหนดของผู้ผลิตเครื่องยนต์',
    'ตัวอย่างประกอบด้วยถัง Knockout แยกของเหลว ตัวกรอง และชุดทำความเย็น/ควบแน่น ก่อนส่งก๊าซที่ผ่านการปรับสภาพไปยังเครื่องยนต์',
    {a:'238',b:'−10'},[4.0,0,3.2]);
  const knockout=part(c,'knockout','ถัง Knockout Drum','ถังแยกของเหลวจากก๊าซด้วยการเปลี่ยนทิศทางและลดความเร็วของก๊าซ มีจุดระบายของเหลวด้านล่าง',[-2,1.05,0]);
  mesh(knockout.group,new THREE.CylinderGeometry(.58,.58,1.55,40,1,true,.62,5.04),M.tank,[0,.85,0]);
  const koTopHead=mesh(knockout.group,new THREE.SphereGeometry(.58,36,18,.62,5.04,0,Math.PI/2),M.tank,[0,1.62,0]);
  koTopHead.scale.set(.58,.35,.58);
  const koBottomHead=mesh(knockout.group,new THREE.SphereGeometry(.58,36,18,.62,5.04,Math.PI/2,Math.PI/2),M.tank,[0,.08,0]);
  koBottomHead.scale.set(.58,.30,.58);
  // The front cutaway exposes the demister, inlet baffle and liquid collection area.
  cyl(knockout.group,[0,2.0,0],.12,.12,.28,M.steel);
  pipe(knockout.group,[0,0,0],[0,-.45,0],.07,M.blue);
  const koInternals=part(c,'separator-internals','แผ่นกั้นและชุด Demister ภายใน Knockout','แผ่น Inlet Baffle ช่วยเปลี่ยนทิศทางก๊าซ ส่วน Demister ดักละอองของเหลวก่อนก๊าซไหลออก',[-2,1.05,0]);
  for(const y of [1.12,1.22,1.32]){
    const demister=mesh(koInternals.group,new THREE.TorusGeometry(.31,.018,4,24),M.blue,[0,y,0],false);
    demister.rotation.x=Math.PI/2;
    for(let k=0;k<10;k++){
      const a=k*Math.PI/5;
      box(koInternals.group,[Math.cos(a)*.30,y,Math.sin(a)*.30],[.022,.025,.022],M.steel,false);
    }
  }
  const inletBaffle=box(koInternals.group,[.25,.95,.28],[.08,.75,.42],M.steelDark,false);
  inletBaffle.rotation.z=-.12;
  const mistDrain=part(c,'mist-drain','วาล์วระบายของเหลวใต้ Knockout','ชุดวาล์วที่ปลายท่อก้นถัง ใช้ระบายคอนเดนเสทไปยังถังรวบรวมโดยควบคุมการเปิด–ปิด',[-2,1.05,0]);
  cyl(mistDrain.group,[0,-.31,0],.10,.10,.16,M.red,14);
  const mistHandle=mesh(mistDrain.group,new THREE.TorusGeometry(.12,.025,6,18),M.yellow,[0,-.18,0],false);
  mistHandle.rotation.x=Math.PI/2;
  pipe(knockout.group,[-1.15,.90,0],[-.58,.90,0],.075,M.gas);
  pipe(knockout.group,[.58,.90,0],[1.15,.90,0],.075,M.gas);
  for(const x of [-1.15,1.08]){
    const flange=cyl(knockout.group,[x,.90,0],.145,.145,.12,M.steel,18);flange.rotation.z=Math.PI/2;
  }
  // Dark gasket sits between the mating KO / filter flange faces.
  const koFlangeGasket=cyl(knockout.group,[1.15,.90,0],.125,.125,.03,M.dark,20);koFlangeGasket.rotation.z=Math.PI/2;
  const filter=part(c,'filter','ถังกรองก๊าซ','ไส้กรองและชั้นกรองช่วยลดฝุ่นหรือสารปนเปื้อนตามข้อกำหนดของเครื่องยนต์',[0,1.0,0]);
  mesh(filter.group,new THREE.CylinderGeometry(.51,.51,1.7,40,1,true,.62,5.04),M.white,[0,.9,0]);
  cyl(filter.group,[0,1.82,0],.58,.58,.16,M.steel);
  cyl(filter.group,[0,.04,0],.58,.58,.16,M.steel);
  const cartridge=part(c,'filter-cartridge','ไส้กรองแบบ Cartridge','แกนกรองทรงกระบอกพร้อมชั้นวัสดุกรองจีบ เพิ่มพื้นที่ผิวเพื่อดักจับฝุ่นและอนุภาคขนาดเล็ก',[0,1.0,0]);
  cyl(cartridge.group,[0,.9,0],.235,.235,1.12,M.blue,28);
  cyl(cartridge.group,[0,.33,0],.265,.265,.08,M.steelDark,24);
  cyl(cartridge.group,[0,1.47,0],.265,.265,.08,M.steelDark,24);
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9;
    const pleat=box(cartridge.group,[Math.cos(a)*.238,.9,Math.sin(a)*.238],[.035,1.02,.045],M.white,false);
    pleat.rotation.y=-a;
  }
  cyl(cartridge.group,[0,.9,0],.055,.055,1.16,M.steelDark,16);
  for(let i=0;i<4;i++)box(filter.group,[0,.38+i*.31,.49],[.36,.08,.04],M.blue);
  pipe(filter.group,[-.85,.95,0],[-.51,.95,0],.075,M.gas);
  pipe(filter.group,[.51,.95,0],[1.05,.95,0],.075,M.gas);
  for(const x of [-.78,.98]){
    const flange=cyl(filter.group,[x,.95,0],.14,.14,.12,M.steel,18);flange.rotation.z=Math.PI/2;
  }
  // Matching gasket bridges the filter / cooler flange pair.
  const filterCoolerGasket=cyl(filter.group,[1.05,.95,0],.12,.12,.03,M.dark,20);filterCoolerGasket.rotation.z=Math.PI/2;
  pipe(filter.group,[0,-.04,0],[0,-.35,0],.045,M.blue);
  const cooler=part(c,'cooler','ชุดทำความเย็นก๊าซ','ลดอุณหภูมิก๊าซเพื่อช่วยควบแน่นความชื้น มีคอยล์หรืออุปกรณ์แลกเปลี่ยนความร้อน',[2.0,.85,0]);
  box(cooler.group,[0,.65,0],[1.05,1.35,1.1],M.green);
  for(let i=0;i<6;i++)box(cooler.group,[-.42+i*.17,.65,.58],[.055,1.05,.05],M.steel);
  cyl(cooler.group,[0,1.45,-.2],.32,.32,.16,M.steel,24);
  pipe(cooler.group,[-.95,1.10,0],[-.525,1.10,0],.065,M.gas);
  pipe(cooler.group,[.525,1.10,0],[1.0,1.10,0],.065,M.gas);
  for(const x of [-.88,1.0]){
    const flange=cyl(cooler.group,[x,1.10,0],.13,.13,.11,M.steel,18);flange.rotation.z=Math.PI/2;
  }
  pipe(cooler.group,[0,-.025,0],[0,-.35,0],.045,M.blue);
  const drain=part(c,'drain','ชุดระบายคอนเดนเสท','รวบรวมและระบายของเหลวจากถัง Knockout และชุดทำความเย็นอย่างปลอดภัย',[.1,.1,1.25]);
  cyl(drain.group,[0,.4,0],.28,.28,.72,M.blue,24);
  cyl(drain.group,[0,.8,0],.19,.19,.12,M.steel);
  pipe(drain.group,[0,.8,0],[0,1.12,0],.055,M.blue);
  // Three side ports receive KO, filter and cooler condensate returns independently.
  pipe(drain.group,[-.55,.4,0],[-.28,.4,0],.045,M.blue);
  pipe(drain.group,[0,.4,.55],[0,.4,.28],.04,M.blue);
  pipe(drain.group,[.55,.4,0],[.28,.4,0],.04,M.blue);
  for(const [x,z,r] of [[-.55,0,.085],[0,.55,.08],[.55,0,.08]]){
    const flange=cyl(drain.group,[x,.4,z],r,r,.10,M.steel,14);
    if(z!==0)flange.rotation.x=Math.PI/2;else flange.rotation.z=Math.PI/2;
  }
  pipe(drain.group,[0,.1,0],[0,-.2,0],.045,M.pipe);
  const manifold=part(c,'manifold','จุดเก็บตัวอย่างและวาล์วระบายอากาศ','ท่อ Sampling ต่อจากส่วนบนของถังกรอง พร้อมวาล์วและปลายปิดสำหรับตรวจสอบคุณภาพก๊าซ',[0,1.0,0]);
  pipe(manifold.group,[0,1.82,0],[0,2.48,0],.055,M.pipe);
  const sampleValve=cyl(manifold.group,[0,2.10,0],.12,.12,.18,M.red,18);sampleValve.rotation.z=Math.PI/2;
  const sampleCap=cyl(manifold.group,[0,2.49,0],.095,.095,.10,M.steelDark,18);sampleCap.rotation.z=Math.PI/2;
  finishComponent(c,'04  GAS TREATMENT',[0,3.0,0]);return c;
}
function buildFlare(){
  const c=makeComponent('flare','ระบบเผาก๊าซส่วนเกิน (Flare)','SAFETY FLARE',
    'เผาทำลายก๊าซส่วนเกินหรือก๊าซที่ไม่สามารถส่งเข้าเครื่องยนต์ได้ในช่วงที่ระบบไม่พร้อมใช้งาน เพื่อช่วยลดการปล่อยมีเทนโดยตรง',
    'ท่อส่งก๊าซเข้าสู่หัวเผา มีระบบจุดติดไฟและอุปกรณ์ตรวจจับเปลวไฟ ระบบจริงต้องออกแบบตามมาตรฐานความปลอดภัยและข้อกำหนดสิ่งแวดล้อม',
    {a:'13',b:'900'},[12,0,-8]);
  const foundation=part(c,'foundation','ฐานคอนกรีตและสมอยึด','ฐานคอนกรีตเสริมเหล็กพร้อมแผ่นฐานและสมอยึดขนาดใหญ่ รองรับปล่อง Flare สูงแบบอุตสาหกรรม',[0,.2,0]);
  cyl(foundation.group,[0,.27,0],1.55,1.55,.62,M.concrete,40);
  cyl(foundation.group,[0,.60,0],1.02,1.02,.16,M.steelDark,32);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const x=Math.cos(a)*1.18,z=Math.sin(a)*1.18;cyl(foundation.group,[x,.69,z],.11,.11,.18,M.steel,12);}
  const stack=part(c,'stack','ปล่อง Flare สูงและปลอกทนความร้อน','ปล่องเหล็กอุตสาหกรรมยกก๊าซขึ้นไปเผาไหม้ในระดับสูง พร้อมปลอกและขอบเสริมความแข็งแรง',[0,9.3,0]);
  cyl(stack.group,[0,0,0],.36,.43,18.0,M.steel,32);
  cyl(stack.group,[0,-8.95,0],.49,.49,.32,M.steelDark,32);
  cyl(stack.group,[0,0,0],.47,.47,.12,M.steelDark,32);
  for(const y of [-7.5,-3.75,0,3.75,7.5]){const ring=cyl(stack.group,[0,y,0],.405,.405,.10,M.steelDark,32);}
  const ladder=part(c,'ladder','บันไดตรวจสอบปล่อง','บันไดแนวดิ่งและห่วงป้องกันตกสำหรับงานตรวจสอบและบำรุงรักษา',[.48,9.15,0]);
  for(const x of [-.22,.22])pipe(ladder.group,[x,-8.85,0],[x,8.85,0],.035,M.yellow);
  for(let y=-8.55;y<=8.55;y+=.48)pipe(ladder.group,[-.22,y,0],[.22,y,0],.024,M.steelDark);
  const burner=part(c,'burner','หัวเผาและ Pilot Burner','ชุดหัวเผาก๊าซและหัวจุด Pilot ขนาดอุตสาหกรรม พร้อมปลายหัวเผาและอุปกรณ์จุดติดไฟ',[0,18.3,0]);
  cyl(burner.group,[0,0,0],.56,.43,.55,M.steelDark,32);
  cyl(burner.group,[0,.30,0],.34,.30,.22,M.steel,24);
  for(let i=0;i<4;i++){const a=i*Math.PI/2;pipe(burner.group,[Math.cos(a)*.38,-.10,Math.sin(a)*.38],[Math.cos(a)*.38,.50,Math.sin(a)*.38],.045,M.yellow);}
  const flame=sphere(burner.group,[0,1.0,0],[.43,1.75,.43],mat('#ff8e3b',.05,.28,'#ff5a18'),24);
  const flame2=sphere(burner.group,[0,.86,.025],[.22,1.18,.22],mat('#ffdc7a',0,.2,'#ffb52c'),20);
  c.flame=flame;c.flameInner=flame2;
  const guys=part(c,'guys','ลวดสลิงยึดโยงหลายทิศทาง','ลวดสลิงเหล็กหลายแนวช่วยรับแรงลมและรักษาเสถียรภาพของปล่องสูง โดยยึดกับสมอรอบฐาน',[0,9.15,0]);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;pipe(guys.group,[0,8.85,0],[Math.cos(a)*4.5,-8.85,Math.sin(a)*4.5],.035,M.white);}
  const gasline=part(c,'gasline','ท่อป้อนก๊าซและวาล์วนิรภัย','ท่อป้อนก๊าซขนาดใหญ่พร้อมวาล์วตัดฉุกเฉินและอุปกรณ์ตรวจวัดก่อนส่งเข้าหัวเผา',[0,.9,1.25]);
  pipe(gasline.group,[-3,0,0],[-.35,0,0],.13,M.pipe);
  const flareInletFlange=cyl(gasline.group,[-3,0,0],.21,.21,.14,M.steel,20);flareInletFlange.rotation.z=Math.PI/2;
  cyl(gasline.group,[-1.55,.20,0],.30,.30,.42,M.red,24);
  finishComponent(c,'05  GAS FLARE',[0,21.0,0]);return c;
}
function buildEngine(){
  const c=makeComponent('engine','เครื่องยนต์ก๊าซและเครื่องกำเนิดไฟฟ้า','POWER GENERATION',
    'เครื่องยนต์เผาไหม้ก๊าซชีวภาพเพื่อเปลี่ยนพลังงานเคมีเป็นพลังงานกล จากนั้นเพลาขับหมุนเครื่องกำเนิดไฟฟ้าเพื่อผลิตกระแสไฟฟ้า',
    'ชุดเครื่องยนต์ประกอบด้วยระบบจ่ายก๊าซ ระบบจุดระเบิด ระบบหล่อเย็น ไอเสีย และ Alternator ต่อเข้าตู้ควบคุมไฟฟ้า',
    {a:'464',b:'38'},[11.1,0,4]);
  const base=part(c,'base','ฐาน Skid และแท่นรอง','แท่นฐานยึดชุดเครื่องยนต์และ Generator ให้ได้แนวและลดการสั่นสะเทือน',[0,.1,0]);
  box(base.group,[0,.17,0],[7,.32,3.6],M.steelDark);
  for(const x of [-2.8,2.8])for(const z of [-1.25,1.25])box(base.group,[x,.42,z],[.38,.4,.38],M.steel);
  const block=part(c,'block','เสื้อสูบและชุดเครื่องยนต์','ส่วนเครื่องยนต์หลัก ประกอบด้วยเสื้อสูบ ฝาสูบ และระบบวาล์ว รับพลังงานจากการเผาไหม้ของก๊าซ',[ -1.0,1.0,0]);
  box(block.group,[0,.5,0],[3.0,1.2,2.05],M.red);
  for(let i=0;i<6;i++){box(block.group,[-1.15+i*.46,1.22,-.25],[.35,.72,1.1],M.steelDark);cyl(block.group,[-1.15+i*.46,1.61,-.25],.15,.15,.09,M.steel,18);}
  const alternator=part(c,'alternator','เครื่องกำเนิดไฟฟ้า Alternator','แปลงพลังงานกลจากเพลาเครื่องยนต์เป็นพลังงานไฟฟ้ากระแสสลับ โดยรับกำลังจากเพลาขับร่วมแนวแกน',[2.05,1.05,0]);
  cyl(alternator.group,[0,.55,0],.78,.78,1.65,M.blue,36).rotation.z=Math.PI/2;
  const endCap=cyl(alternator.group,[.88,.55,0],.52,.52,.12,M.steel,30);endCap.rotation.z=Math.PI/2;
  for(let i=0;i<12;i++){const a=i*Math.PI/6;const rib=box(alternator.group,[0,.55+Math.cos(a)*.77,Math.sin(a)*.77],[.95,.085,.085],M.steelDark);rib.rotation.x=a;}
  const coupling=part(c,'coupling','เพลาขับและข้อต่อคัปปลิง','เพลาถ่ายทอดแรงบิดจากเครื่องยนต์ไปยัง Alternator โดยต้องจัดแนวศูนย์กลางเพลาและข้อต่อให้ตรงกันเพื่อลดแรงสั่นสะเทือน',[.86,.95,0]);
  const shaft=cyl(coupling.group,[0,.55,0],.13,.13,.76,M.steel,24);shaft.rotation.z=Math.PI/2;
  for(const x of [-.32,.32]){const flange=cyl(coupling.group,[x,.55,0],.22,.22,.12,M.steelDark,24);flange.rotation.z=Math.PI/2;}
  const radiator=part(c,'radiator','หม้อน้ำและระบบหล่อเย็น','ระบายความร้อนจากเครื่องยนต์และรักษาอุณหภูมิให้อยู่ในช่วงการทำงานที่กำหนด',[-2.3,1.0,1.65]);
  box(radiator.group,[0,.65,0],[1.2,1.45,.52],M.green);
  for(let i=0;i<7;i++)box(radiator.group,[-.48+i*.16,.65,.29],[.04,1.1,.04],M.steel);
  cyl(radiator.group,[0,1.45,-.1],.34,.34,.18,M.steel,22);
  const exhaust=part(c,'exhaust','ท่อไอเสียและหม้อพัก','ระบายไอเสียหลังการเผาไหม้และลดเสียงรบกวนก่อนปล่อยออกสู่บรรยากาศ',[-1.55,2.25,-.8]);
  pipe(exhaust.group,[0,0,0],[0,1.5,0],.14,M.steel);
  pipe(exhaust.group,[0,1.5,0],[1.1,1.5,0],.14,M.steel);
  cyl(exhaust.group,[1.35,1.5,0],.22,.22,.8,M.steelDark,22).rotation.z=Math.PI/2;
  const panel=part(c,'control','ตู้ควบคุมและป้องกัน','ตรวจสอบสถานะเครื่องยนต์ ควบคุมการเดินเครื่อง และป้องกันความผิดปกติทางไฟฟ้า/เครื่องกล',[2.9,.85,1.35]);
  box(panel.group,[0,.65,0],[.7,1.25,.35],M.white);
  box(panel.group,[0,.9,.19],[.48,.42,.035],M.glass,false);
  for(let i=0;i<3;i++)sphere(panel.group,[-.16+i*.16,.45,.22],[.045,.045,.045],i===0?M.green:M.red,10);
  finishComponent(c,'06  GAS ENGINE + GENSET',[0,3.0,0]);c.spinPart=alternator;return c;
}
function buildTransformer(){
  const c=makeComponent('transformer','หม้อแปลงและระบบส่งกำลังไฟฟ้า','POWER DISTRIBUTION',
    'ปรับระดับแรงดันไฟฟ้าจากเครื่องกำเนิดให้เหมาะสมกับระบบจำหน่ายหรือโหลดปลายทาง พร้อมอุปกรณ์ป้องกันและตัดแยกวงจร',
    'รับไฟจาก Generator ผ่านตู้สวิตช์เกียร์ ส่งเข้าหม้อแปลงและระบบจำหน่าย โดยมีรีเลย์ป้องกันและเครื่องมือวัด',
    {a:'0.4',b:'464'},[18,0,4]);
  const base=part(c,'base','ฐานรองรับหม้อแปลง','ฐานคอนกรีตและโครงรองรับน้ำหนักหม้อแปลง',[0,.12,0]);
  box(base.group,[0,.15,0],[3.8,.3,3.1],M.concrete);
  const tank=part(c,'tank','ถังหม้อแปลง','ถังบรรจุแกนเหล็กและขดลวด เป็นส่วนหลักสำหรับเปลี่ยนระดับแรงดันไฟฟ้า',[0,1.15,0]);
  box(tank.group,[0,.7,0],[2.5,1.4,2.0],M.yellow);
  box(tank.group,[0,1.45,0],[2.62,.16,2.1],M.steelDark);
  const bushings=part(c,'bushings','ลูกถ้วยและขั้วต่อแรงสูง','ฉนวนรองรับขั้วต่อไฟฟ้าและป้องกันการลัดวงจรระหว่างตัวนำกับตัวถัง',[0,2.2,0]);
  for(let i=0;i<3;i++){
    cyl(bushings.group,[-.65+i*.65,.25,0],.18,.13,.5,M.white,22);
    cyl(bushings.group,[-.65+i*.65,.55,0],.105,.105,.08,M.steel,18);
  }
  const radiators=part(c,'radiators','ครีบระบายความร้อน','แผงครีบเพิ่มพื้นที่ถ่ายเทความร้อนจากน้ำมันหม้อแปลงสู่อากาศ',[1.42,1.1,0]);
  for(let i=0;i<8;i++)box(radiators.group,[0,.5,-.8+i*.22],[.25,1.1,.12],M.steel);
  const cabinet=part(c,'cabinet','ตู้ควบคุมและอุปกรณ์ป้องกัน','รวมอุปกรณ์ตรวจวัด ป้องกัน และตัดแยกวงจรไฟฟ้าตามระบบที่เชื่อมต่อ',[-1.75,.8,1]);
  box(cabinet.group,[0,.7,0],[.6,1.35,.45],M.steelDark);
  box(cabinet.group,[0,.95,.24],[.38,.3,.025],M.glass,false);
  const cableGland=cyl(cabinet.group,[0,.02,.225],.10,.10,.16,M.steel,16);cableGland.rotation.x=Math.PI/2;
  finishComponent(c,'07  TRANSFORMER',[0,3.1,0]);return c;
}


function createHumanoid(options={}){
  const isPlayer=!!options.player;
  const isHuman=!!options.human;
  const root=new THREE.Group();
  const bodyMat=options.bodyMat||M.white;
  const skinMat=options.skinMat||mat(options.skinColor||'#c88e70',0,.92);
  const headMat=isHuman?skinMat:bodyMat;
  const pantsMat=options.pantsMat||bodyMat;
  const hairMat=options.hairMat||mat('#382b25',0,.95);
  const vestMat=options.vestMat||M.orange;
  const helmetMat=options.helmetMat||M.yellow;
  const accentMat=options.accentMat||M.power;
  world.add(root);
  // Smooth, simple, toy-like humanoid silhouette inspired by playful hide-and-seek avatars,
  // but built as an original model from procedural geometry.
  const torso=mesh(root,new THREE.CapsuleGeometry(.29,.48,5,12),bodyMat,[0,1.34,0]);
  torso.scale.set(1.05,1,.82);
  sphere(root,[0,.91,0],[.29,.23,.24],bodyMat,18);
  cyl(root,[0,1.78,0],.105,.12,.2,headMat,16);
  sphere(root,[0,2.08,0],[.34,.38,.31],headMat,24);
  if(isHuman){
    const eyeWhite=mat('#f4eee4',0,.45),eyeDark=mat('#34251f',.05,.38),browMat=mat('#40312b',0,.92);
    for(const side of [-1,1]){
      sphere(root,[side*.112,2.135,.286],[.057,.047,.026],eyeWhite,14);
      sphere(root,[side*.112,2.132,.309],[.025,.031,.014],eyeDark,12);
      sphere(root,[side*.12,2.145,.321],[.009,.010,.006],M.white,8);
      box(root,[side*.112,2.207,.286],[.105,.022,.025],browMat,false);
      sphere(root,[side*.335,2.065,0],[.055,.085,.065],skinMat,12);
    }
    sphere(root,[0,2.035,.318],[.052,.075,.055],skinMat,12);
    box(root,[0,1.947,.302],[.105,.018,.018],mat('#74443d',0,.78),false);
  }else{
    box(root,[0,2.06,.286],[.35,.135,.045],mat('#273943',.25,.28),false);
    sphere(root,[-.095,2.065,.32],[.035,.035,.018],M.power,12);
    sphere(root,[.095,2.065,.32],[.035,.035,.018],M.power,12);
  }
  if(isPlayer){
    box(root,[0,1.38,-.285],[.43,.48,.19],M.steelDark);
    box(root,[0,1.42,-.395],[.29,.28,.045],accentMat,false);
    cyl(root,[0,2.42,0],.30,.31,.08,accentMat,24);
    box(root,[0,1.62,.24],[.43,.055,.035],accentMat,false);
    // Original mecha-chameleon inspired explorer: layered armor, sensor fins and articulated tail.
    box(root,[0,1.42,-.405],[.52,.58,.12],M.steelDark);
    box(root,[0,1.45,-.475],[.34,.34,.035],M.blue,false);
    for(const side of [-1,1]){
      const shoulder=box(root,[side*.43,1.59,0],[.34,.26,.38],M.steel);
      shoulder.rotation.z=side*.16;
      box(root,[side*.45,1.61,.18],[.18,.10,.055],accentMat,false);
      const thigh=box(root,[side*.18,.67,.08],[.29,.30,.20],M.steelDark);
      thigh.rotation.x=-.12;
      box(root,[side*.18,.68,.19],[.20,.06,.025],accentMat,false);
      sphere(root,[side*.33,2.12,.02],[.055,.16,.065],M.yellow,12);
    }
    // Back-mounted reactor grille and small cooling fins.
    box(root,[0,1.57,-.31],[.30,.43,.15],M.dark);
    for(let i=0;i<5;i++)box(root,[-.105+i*.052,1.57,-.395],[.025,.31,.025],M.power,false);
    // Flexible segmented tail; its tip glows to make the character silhouette recognizable.
    const tail=new THREE.Group();tail.position.set(0,1.08,-.20);root.add(tail);
    const tailSegments=[];
    let tailParent=tail;
    for(let i=0;i<4;i++){
      const joint=new THREE.Group();joint.position.set(0,0,i===0?-.05:-.34);tailParent.add(joint);
      const segment=mesh(joint,new THREE.CapsuleGeometry(.105-i*.014,.24,4,8),i%2?M.steelDark:M.steel,[0,0,-.18]);
      segment.rotation.x=Math.PI/2;
      const band=cyl(joint,[0,0,-.34],.09-i*.014,.09-i*.014,.055,accentMat,12);
      band.rotation.x=Math.PI/2;
      tailSegments.push(joint);tailParent=joint;
    }
    sphere(tailParent,[0,0,-.36],[.12,.12,.17],M.power,14);
    options._tailSegments=tailSegments;
  }else if(isHuman){
    if(options.vest){
      box(root,[0,1.37,.245],[.56,.55,.09],vestMat,false);
      box(root,[-.17,1.37,.296],[.045,.48,.018],M.yellow,false);
      box(root,[.17,1.37,.296],[.045,.48,.018],M.yellow,false);
      box(root,[0,1.15,.298],[.50,.055,.018],M.yellow,false);
      box(root,[0,1.62,.294],[.12,.08,.018],M.dark,false);
      box(root,[0,1.57,.309],[.07,.10,.012],M.white,false);
    }else{
      box(root,[0,1.66,.22],[.22,.12,.10],skinMat,false);
      if(options.backpack){
        box(root,[0,1.42,-.30],[.42,.52,.18],options.backpackMat||M.dark);
        box(root,[0,1.18,-.32],[.34,.12,.18],M.steelDark);
      }
    }
    if(options.hardHat){
      sphere(root,[0,2.39,0],[.38,.16,.35],helmetMat,20);
      box(root,[0,2.32,.22],[.66,.055,.24],helmetMat,false);
      box(root,[0,2.46,-.12],[.13,.08,.10],M.white,false);
    }else{
      sphere(root,[0,2.34,-.045],[.355,.19,.325],hairMat,18);
      box(root,[0,2.29,.245],[.40,.11,.12],hairMat,false);
      if(options.longHair)sphere(root,[0,2.02,-.20],[.33,.39,.16],hairMat,16);
    }
  }else{
    box(root,[0,1.37,.245],[.53,.52,.075],vestMat,false);
    box(root,[-.13,1.37,.289],[.045,.46,.018],M.yellow,false);
    box(root,[.13,1.37,.289],[.045,.46,.018],M.yellow,false);
    box(root,[0,1.17,.292],[.48,.055,.018],M.yellow,false);
    sphere(root,[0,2.37,0],[.38,.17,.34],helmetMat,18);
    box(root,[0,2.31,.22],[.62,.055,.22],helmetMat,false);
    box(root,[0,2.42,-.12],[.16,.13,.18],M.dark,false);
  }
  const rig={torso,leftArm:null,rightArm:null,leftElbow:null,rightElbow:null,leftLeg:null,rightLeg:null,leftKnee:null,rightKnee:null,head:root.children[3]};
  function makeArm(side){
    const pivot=new THREE.Group();pivot.position.set(side*.39,1.56,0);root.add(pivot);
    mesh(pivot,new THREE.CapsuleGeometry(.12,.23,4,9),bodyMat,[0,-.22,0]);
    const elbow=new THREE.Group();elbow.position.set(0,-.43,0);pivot.add(elbow);
    mesh(elbow,new THREE.CapsuleGeometry(.105,.22,4,9),bodyMat,[0,-.2,0]);
    sphere(elbow,[0,-.4,.025],[.13,.13,.13],isHuman?skinMat:bodyMat,14);
    if(isPlayer)box(elbow,[0,-.4,.13],[.17,.12,.12],accentMat,false);
    return {pivot,elbow};
  }
  const leftArm=makeArm(-1),rightArm=makeArm(1);
  rig.leftArm=leftArm;rig.rightArm=rightArm;
  rig.leftElbow=leftArm.elbow;rig.rightElbow=rightArm.elbow;
  function makeLeg(side){
    const pivot=new THREE.Group();pivot.position.set(side*.17,.92,0);root.add(pivot);
    mesh(pivot,new THREE.CapsuleGeometry(.145,.26,4,9),pantsMat,[0,-.26,0]);
    const knee=new THREE.Group();knee.position.set(0,-.51,0);pivot.add(knee);
    mesh(knee,new THREE.CapsuleGeometry(.115,.2,4,9),bodyMat,[0,-.19,0]);
    box(knee,[0,-.39,.105],[.25,.13,.42],isPlayer?M.steelDark:M.dark);
    if(isPlayer)box(knee,[0,-.315,.31],[.18,.025,.025],accentMat,false);
    return {pivot,knee};
  }
  const leftLeg=makeLeg(-1),rightLeg=makeLeg(1);
  rig.leftLeg=leftLeg;rig.rightLeg=rightLeg;
  rig.leftKnee=leftLeg.knee;rig.rightKnee=rightLeg.knee;
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  return {root,rig,tailSegments:options._tailSegments||[],player:isPlayer,action:options.action||'idle',phase:options.phase||0,moveAmount:0,airborne:false};
}

function animateHumanoid(actor,time,dt=0){
  const r=actor.rig;
  if(actor.player){
    const gait=time*(walkKeys.has('ShiftLeft')||walkKeys.has('ShiftRight')?12:8.5);
    const stride=actor.moveAmount;
    const swing=Math.sin(gait)*.62*stride;
    r.leftLeg.pivot.rotation.x=swing;
    r.rightLeg.pivot.rotation.x=-swing;
    r.leftKnee.rotation.x=Math.max(0,-swing)*.9+(actor.airborne?.2:0);
    r.rightKnee.rotation.x=Math.max(0,swing)*.9+(actor.airborne?.2:0);
    r.leftArm.pivot.rotation.x=-swing*.72-(actor.airborne?.55:0);
    r.rightArm.pivot.rotation.x=swing*.72-(actor.airborne?.55:0);
    r.leftElbow.rotation.x=actor.airborne?-.45:.08;
    r.rightElbow.rotation.x=actor.airborne?-.45:.08;
    r.torso.rotation.x=actor.airborne?-.12:stride*.045;
    r.torso.scale.y=1+.012*Math.sin(time*2.5);
    actor.tailSegments.forEach((joint,i)=>{
      joint.rotation.y=Math.sin(time*2.2-i*.62)*(.12+i*.055)+(stride?Math.sin(gait-i*.55)*.11:0);
      joint.rotation.x=-.08+Math.sin(time*1.7-i*.45)*.055;
    });
    actor.root.position.y=walkFloorHeight(actor.root.position.x,actor.root.position.z)+jumpOffset;
  }else if(actor.walkCurve){
    actor.walkProgress=(actor.walkProgress+dt*actor.walkSpeed/actor.walkCurveLength)%1;
    const point=actor.walkCurve.getPointAt(actor.walkProgress);
    const tangent=actor.walkCurve.getTangentAt(actor.walkProgress);
    actor.root.position.set(point.x,actor.groundY,point.z);
    actor.root.rotation.y=Math.atan2(tangent.x,tangent.z);
    const gait=time*7.6+actor.phase,swing=Math.sin(gait)*.46;
    r.leftLeg.pivot.rotation.x=swing;r.rightLeg.pivot.rotation.x=-swing;
    r.leftKnee.rotation.x=Math.max(0,-swing)*.62;r.rightKnee.rotation.x=Math.max(0,swing)*.62;
    r.leftArm.pivot.rotation.x=-swing*.72-.08;r.rightArm.pivot.rotation.x=swing*.72-.08;
    r.leftArm.pivot.rotation.z=.035*Math.sin(gait);r.rightArm.pivot.rotation.z=-.035*Math.sin(gait);
    r.leftElbow.rotation.x=-.12;r.rightElbow.rotation.x=-.12;
    r.torso.rotation.x=.018*Math.sin(gait*2);r.torso.scale.y=1+.012*Math.sin(gait*2);
    r.head.rotation.y=.06*Math.sin(time*.7+actor.phase);
  }else{
    const wave=Math.sin(time*2.1+actor.phase);
    r.leftLeg.pivot.rotation.x=.025*wave;
    r.rightLeg.pivot.rotation.x=-.025*wave;
    r.leftArm.pivot.rotation.x=.05*wave;
    r.rightArm.pivot.rotation.x=.05*wave;
    r.leftElbow.rotation.x=0;r.rightElbow.rotation.x=0;
    if(actor.action==='console'){
      r.rightArm.pivot.rotation.x=-.82+.08*wave;
      r.rightArm.pivot.rotation.z=-.12;
      r.rightElbow.rotation.x=-.8;
      r.leftArm.pivot.rotation.x=-.48;
      r.leftElbow.rotation.x=-.35;
      r.torso.rotation.x=-.035;
    }else if(actor.action==='valve'){
      r.leftArm.pivot.rotation.x=-.88+.12*wave;
      r.leftArm.pivot.rotation.z=-.22;
      r.leftElbow.rotation.x=-.5+.1*wave;
      r.rightArm.pivot.rotation.x=-.72-.1*wave;
      r.rightArm.pivot.rotation.z=.2;
      r.rightElbow.rotation.x=-.45;
      r.torso.rotation.x=-.06;
    }else if(actor.action==='maintenance'){
      r.leftArm.pivot.rotation.x=-.95+.16*wave;
      r.rightArm.pivot.rotation.x=-.9-.14*wave;
      r.leftElbow.rotation.x=-.6;
      r.rightElbow.rotation.x=-.75+.1*wave;
      r.torso.rotation.x=-.11+.025*wave;
    }else if(actor.action==='clipboard'){
      r.leftArm.pivot.rotation.x=-.58;
      r.leftElbow.rotation.x=-.5;
      r.rightArm.pivot.rotation.x=-.78+.08*wave;
      r.rightElbow.rotation.x=-.45;
      r.head.rotation.x=-.08;
    }else{
      r.torso.rotation.x=.015*wave;
    }
    r.torso.scale.y=1+.008*Math.sin(time*2+actor.phase);
  }
}

function addWalkWall(x,z,width,depth,height=6,y=3){
  box(hallObstructionShell,[x,y,z],[width,height,depth],M.white);
  walkColliders.push({minX:x-width/2,maxX:x+width/2,minZ:z-depth/2,maxZ:z+depth/2});
}
function addFacilityHall(){
  // Main walkable process hall: gas conditioning, genset and electrical switchgear share one open interior.
  box(plant,[1,.05,3],[41,.1,14],M.concrete,false);
  box(plant,[1,.112,3],[40.5,.025,13.5],M.curb,false);
  // Separate outdoor flare service pad and a clear pedestrian route through the rear opening.
  box(plant,[12,.045,-8],[8.5,.09,8.2],M.concrete,false);
  box(plant,[12,.105,-8],[7.8,.025,7.5],M.curb,false);
  // Yellow circulation lanes and equipment safety zones.
  box(plant,[1,.135,8.05],[39,.025,.11],M.yellow,false);
  box(plant,[1,.135,-2.15],[39,.025,.11],M.yellow,false);
  for(const x of [-8.5,-1.5,5.0,10.2,18.0]){
    const mark=box(plant,[x,.145,3.1],[.10,.025,9.5],M.yellow,false);
  }
  // Perimeter walls; the south/front wall has a wide open doorway for the avatar.
  addWalkWall(-19.5,3,.42,14);
  addWalkWall(21.5,3,.42,14);
  // Rear opening connects the process hall to the outdoor flare pad.
  addWalkWall(-5.5,-4,28,.42);
  addWalkWall(18.5,-4,6,.42);
  addWalkWall(-8.725,10,21.55,.42);
  addWalkWall(14.725,10,13.55,.42);
  // Rear service doorway leads directly to the outdoor flare pad.
  box(hallObstructionShell,[8.5,2.55,-4],[.22,5.1,.55],M.white);
  box(hallObstructionShell,[15.5,2.55,-4],[.22,5.1,.55],M.white);
  box(hallObstructionShell,[12,5.15,-4],[7.2,.25,.55],M.steelDark);
  // Entrance frame and open double-door threshold.
  box(hallObstructionShell,[2.05,2.55,10],[.22,5.1,.55],M.white);
  box(hallObstructionShell,[7.95,2.55,10],[.22,5.1,.55],M.white);
  box(hallObstructionShell,[5,5.15,10],[6.1,.25,.55],M.steelDark);
  box(hallObstructionShell,[5,.19,10.15],[5.5,.08,1.1],M.dark,false);
  // Side windows, translucent clerestory panels and steel columns.
  for(const z of [-1.5,2.5,6.5]){
    box(hallObstructionShell,[-19.27,3.1,z],[.035,1.7,2.4],M.glass,false);
    box(hallObstructionShell,[21.27,3.1,z],[.035,1.7,2.4],M.glass,false);
  }
  for(const x of [-18.5,-13,-7,0,7,14,20.5]){
    for(const z of [-3.55,9.55]){
      box(plant,[x,2.85,z],[.22,5.7,.22],M.steel);
    }
    box(plant,[x,5.88,3],[.18,.22,13.6],M.steel);
  }
  // Open-center roof framing keeps machinery visible while giving the hall real structure.
  for(const z of [-3.6,-.5,2.6,5.7,9.5]){
    box(plant,[1,5.95,z],[40.8,.16,.18],M.steel);
  }
  // Two roofed end bays form a recognisable shed; the long central cutaway stays open for inspection.
  for(const roofX of [-17.2,19.2]){
    const roofNorth=box(plant,[roofX,6.05,-.62],[4.15,.15,7.35],M.white);
    roofNorth.rotation.x=-.12;
    const roofSouth=box(plant,[roofX,6.05,6.62],[4.15,.15,7.35],M.white);
    roofSouth.rotation.x=.12;
    for(const z of [-.65,6.65]){
      for(let x=roofX-1.75;x<=roofX+1.75;x+=.5){
        box(plant,[x,6.14,z],[.035,.03,6.7],M.concrete,false);
      }
    }
  }
  // Light roof ridge beams and end fascias frame the open inspection bay.
  box(plant,[1,6.48,3],[32.5,.12,.16],M.steel,false);
  // Keep the open roof and machine bays visually clean; detailed cable trays and benches are omitted.
  // Cutaway internals exposed through translucent shells in the gas conditioning area.
  const treatment=components.find(c=>c.id==='treatment');
  if(treatment){
    const knockout=treatment.parts.find(p=>p.id==='knockout');
    knockout?.group.traverse(o=>{
      if(o.isMesh&&o.material===M.tank){
        const transparent=o.material.clone();transparent.transparent=true;transparent.opacity=.24;transparent.depthWrite=false;o.material=transparent;
      }
    });
    const sep=part(treatment,'separator-internals','ภายใน Knockout Drum — Inlet, Baffle และ Demister','รายละเอียดภายในถังแยกหยดของเหลว: ท่อทางเข้า แผ่นเปลี่ยนทิศทาง และชั้น Demister ช่วยดักละอองก่อนส่งก๊าซต่อ',[-2,1.05,0]);
    pipe(sep.group,[-.37,.12,.18],[-.37,1.23,.18],.07,M.pipe);
    box(sep.group,[0,.75,0],[.72,.09,.64],M.steel);
    cyl(sep.group,[0,1.48,0],.39,.39,.12,M.blue,28);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      cyl(sep.group,[Math.cos(a)*.28,1.48,Math.sin(a)*.28],.025,.025,.16,M.white,8);
    }
    const drain=part(treatment,'mist-drain','ชุดรวบรวมของเหลวภายในถัง','ท่อระบายของเหลวจากก้นถังเข้าสู่ระบบ Drain เพื่อลดการพาของเหลวไปกับก๊าซ',[-2,1.05,0]);
    cyl(drain.group,[0,.16,0],.23,.23,.28,M.blue,20);
    pipe(drain.group,[0,.08,0],[0,-.42,0],.055,M.pipe);
    const filter=treatment.parts.find(p=>p.id==='filter');
    filter?.group.traverse(o=>{
      if(o.isMesh&&o.material===M.white&&o.geometry.type==='CylinderGeometry'){
        const transparent=o.material.clone();transparent.transparent=true;transparent.opacity=.22;transparent.depthWrite=false;o.material=transparent;
      }
    });
    const cartridge=part(treatment,'filter-cartridge','ไส้กรองและชั้นกรองภายใน','แกนกรองแบบ Cartridge พร้อมชั้นวัสดุกรองที่ถอดเปลี่ยนได้ เป็นองค์ประกอบตัวอย่างสำหรับแสดงแนวคิดการปรับปรุงคุณภาพก๊าซ',[0,1.0,0]);
    cyl(cartridge.group,[0,.86,0],.25,.25,1.35,M.white,24);
    for(let i=0;i<7;i++){
      const ring=mesh(cartridge.group,new THREE.TorusGeometry(.31,.025,6,24),M.blue,[0,.3+i*.18,0]);ring.rotation.x=Math.PI/2;
    }
    cyl(cartridge.group,[0,1.58,0],.39,.39,.1,M.steel,24);
  }
  const engine=components.find(c=>c.id==='engine');
  if(engine){
    const ignition=part(engine,'ignition-rail','รางหัวเทียนและระบบจุดระเบิด','รายละเอียดหัวเทียน/คอยล์จุดระเบิดบนฝาสูบ เชื่อมต่อกับชุดควบคุมการจุดระเบิดของเครื่องยนต์ก๊าซ',[-1,1,0]);
    for(let i=0;i<6;i++){
      const x=-1.15+i*.46;
      cyl(ignition.group,[x,1.23,-.25],.075,.075,.42,M.yellow,14);
      cyl(ignition.group,[x,1.46,-.25],.095,.095,.08,M.dark,14);
      pipe(ignition.group,[x,1.48,-.25],[x,1.78,-.48],.035,M.power);
    }
    const fuel=part(engine,'gas-manifold','ท่อร่วมจ่ายก๊าซและหัวฉีด','ท่อ Manifold กระจายก๊าซเชื้อเพลิงไปยังแต่ละกระบอกสูบ พร้อมจุดต่อหัวฉีด/วาล์วควบคุมตามแนวคิดเครื่องยนต์ก๊าซ',[-1,1,0]);
    pipe(fuel.group,[-1.35,1.75,.65],[1.35,1.75,.65],.075,M.pipe);
    const fuelFlange=cyl(fuel.group,[-1.35,1.75,.65],.14,.14,.12,M.steel,18);fuelFlange.rotation.z=Math.PI/2;
    for(let i=0;i<6;i++){
      const x=-1.15+i*.46;
      pipe(fuel.group,[x,1.75,.65],[x,1.25,.65],.045,M.gas);
    }
  }
  label(plant,'GAS CONDITIONING · KNOCKOUT / FILTER',[1.8,5.15,-3.45]);
  label(plant,'ENGINE & GENERATOR HALL',[11.6,5.15,-3.45]);
  label(plant,'CONTROL / ELECTRICAL BAY',[17.8,3.1,-1.0]);
}

function addWorkerNPCs(){
  const staff=[
    {name:'Operator A',position:[-8.2,.1,5.7],yaw:Math.PI*.42,action:'valve',phase:.2},
    {name:'Gas Technician',position:[2.0,.1,6.8],yaw:Math.PI*.9,action:'maintenance',phase:1.1},
    {name:'Engine Operator',position:[12.7,.1,6.5],yaw:Math.PI*.9,action:'clipboard',phase:2.8},
    {name:'Control Operator',position:[16.1,.1,-.1],yaw:-Math.PI/2,action:'console',phase:1.7},
    {name:'Gate Security',position:[-10,-.65,-17.5],yaw:Math.PI/2,action:'clipboard',phase:3.4},
    {name:'Site Inspector',position:[24,-.65,12],yaw:-Math.PI/2,action:'clipboard',phase:4.2},
    {name:'Park Worker',position:[-39,-.65,8],yaw:Math.PI/3,action:'maintenance',phase:5.1}
  ];
  for(const spec of staff){
    const actor=createHumanoid({human:true,vest:true,hardHat:true,bodyMat:mat('#d8e1de',0,.8),vestMat:M.orange,helmetMat:M.yellow,skinColor:'#c88e70',hairMat:mat('#342923',0,.95),action:spec.action,phase:spec.phase});
    actor.root.position.set(...spec.position);actor.root.rotation.y=spec.yaw;
    actor.name=spec.name;
    // Small handheld clipboard/tool makes the worker's task readable at a glance.
    const prop=new THREE.Group();prop.position.set(.28,1.12,.28);actor.root.add(prop);
    box(prop,[0,0,0],[.24,.32,.045],M.dark,false);
    box(prop,[0,.04,.027],[.18,.22,.012],M.glass,false);
    if(spec.action==='valve'||spec.action==='maintenance'){
      pipe(prop,[-.25,-.23,0],[.25,.12,0],.025,M.yellow);
    }
    npcActors.push(actor);
  }
}


// Build the site and all functional equipment
addGround();addRoadsAndCity();createTraffic();addPlantFoundation();
buildLandfill();addLandfillYard();buildPipeNetwork();buildBlower();buildTreatment();buildFlare();buildEngine();buildTransformer();
addFacilityHall();addIndustrialYard();addEquipmentMicroDetails();addWorkerNPCs();addRoamingPeople();loadWorldAssets();
// Make the seven process units more legible without changing their floor positions.
const equipmentScale={landfill:1.0,pipe:.92,blower:1.06,treatment:1.14,flare:1.18,engine:1.20,transformer:1.02};
components.forEach(component=>component.group.scale.setScalar(equipmentScale[component.id]??1.0));
playerAvatar=createHumanoid({player:true,bodyMat:M.white,accentMat:M.power});
playerAvatar.root.position.set(5,.1,12.5);playerAvatar.root.rotation.y=Math.PI;playerAvatar.root.visible=false;
// Coarse equipment footprints keep the avatar from walking through the machinery meshes.
plant.updateMatrixWorld(true);
for(const component of components){
  if(component.id==='pipe')continue;
  const bounds=new THREE.Box3().setFromObject(component.group);
  if(!bounds.isEmpty())walkColliders.push({minX:bounds.min.x,maxX:bounds.max.x,minZ:bounds.min.z,maxZ:bounds.max.z});
}

// Service gantries, lights and small safety signs add scale to the plant scene
for(const x of [-17,-10,-3,4,11,18]){
  const lamp=new THREE.Group();lamp.position.set(x,0,11.5);plant.add(lamp);
  cyl(lamp,[0,2,0],.055,.07,4,M.steelDark,10);pipe(lamp,[0,3.9,0],[.55,4.1,0],.04,M.steelDark);
  sphere(lamp,[.55,4.07,0],[.19,.09,.16],M.window,12);
}
// No decorative tree row around the process hall; keep the engineering equipment unobstructed.

// Process flow pipes and particle streams
// All pipe routes terminate at component-local ports transformed by the actual model transforms.
function worldPartPort(componentId,partId,localPoint){
  const component=components.find(c=>c.id===componentId);
  const assembly=component?.parts.find(p=>p.id===partId);
  if(!component||!assembly)throw new Error('Missing pipe port: '+componentId+'/'+partId);
  component.group.updateMatrixWorld(true);
  assembly.group.updateMatrixWorld(true);
  return v(...localPoint).applyMatrix4(assembly.group.matrixWorld).toArray();
}
function pipePortGap(a,b){
  const asVector=point=>point?.isVector3?point:v(...point);
  return asVector(a).distanceTo(asVector(b));
}
const equipmentPortAudit=[];
function verifyEquipmentPortBounds(name,componentId,partId,localPoint,tolerance=.28){
  const component=components.find(c=>c.id===componentId);
  const assembly=component?.parts.find(p=>p.id===partId);
  if(!component||!assembly)throw new Error('Missing equipment port assembly: '+componentId+'/'+partId);
  component.group.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(assembly.group).expandByScalar(tolerance);
  const worldPoint=new THREE.Vector3(...worldPartPort(componentId,partId,localPoint));
  const inside=bounds.containsPoint(worldPoint);
  equipmentPortAudit.push({name,componentId,partId,inside});
  if(!inside)console.warn('PIPE PORT OUTSIDE EQUIPMENT BOUNDS · '+name+' · '+componentId+'/'+partId);
  return inside;
}
const pipeJointAudit=[];
function verifyPipeJoint(name,a,b,tolerance=.025){
  const gap=pipePortGap(a,b);
  pipeJointAudit.push({name,gap});
  if(gap>tolerance)throw new Error('Pipe joint gap '+name+': '+gap.toFixed(3)+' m');
  return gap;
}

// Landfill Header outlet → main gas-pipe inlet → blower suction nozzle.
const landfillHeaderPort=worldPartPort('landfill','header',[8.5,4.1,-3.6]);
const gasMainInletPort=worldPartPort('pipe','main',[-2,.9,0]);
const gasMainOutletPort=worldPartPort('pipe','main',[2.1,.9,0]);
const gasMainDrainTapPort=worldPartPort('pipe','main',[.95,.76,0]);
const gasMainDrainPotPort=worldPartPort('pipe','drain',[0,1.04,0]);
const blowerSuctionPort=worldPartPort('blower','casing',[-1.35,.55,0]);
const blowerDischargePort=worldPartPort('blower','casing',[1.35,.55,0]);
const blowerDischargeTee=sphere(flowGroup,blowerDischargePort,[.16,.16,.16],M.steelDark,18);
const knockoutInletPort=worldPartPort('treatment','knockout',[-1.15,.90,0]);
const knockoutOutletPort=worldPartPort('treatment','knockout',[1.15,.90,0]);
const filterInletPort=worldPartPort('treatment','filter',[-.85,.95,0]);
const filterOutletPort=worldPartPort('treatment','filter',[1.05,.95,0]);
const coolerInletPort=worldPartPort('treatment','cooler',[-.95,1.10,0]);
const coolerOutletPort=worldPartPort('treatment','cooler',[1.0,1.10,0]);
const gensetGasInletPort=worldPartPort('engine','gas-manifold',[-1.35,1.75,.65]);
const flareGasInletPort=worldPartPort('flare','gasline',[-3,0,0]);
const alternatorOutputPort=worldPartPort('engine','alternator',[.94,.55,0]);
const transformerCablePort=worldPartPort('transformer','cabinet',[0,.02,.305]);

// Confirm that every declared world-space connector lies on or immediately beside its owning equipment geometry.
[
  ['Landfill Header outlet','landfill','header',[8.5,4.1,-3.6]],
  ['Gas main inlet','pipe','main',[-2,.9,0]],
  ['Gas main outlet','pipe','main',[2.1,.9,0]],
  ['Gas main condensate tap','pipe','main',[.95,.76,0]],
  ['Gas main drain pot inlet','pipe','drain',[0,1.04,0]],
  ['Blower suction','blower','casing',[-1.35,.55,0]],
  ['Blower discharge','blower','casing',[1.35,.55,0]],
  ['Knockout inlet','treatment','knockout',[-1.15,.90,0]],
  ['Knockout outlet','treatment','knockout',[1.15,.90,0]],
  ['Filter inlet','treatment','filter',[-.85,.95,0]],
  ['Filter outlet','treatment','filter',[1.05,.95,0]],
  ['Cooler inlet','treatment','cooler',[-.95,1.10,0]],
  ['Cooler outlet','treatment','cooler',[1.0,1.10,0]],
  ['Engine gas inlet','engine','gas-manifold',[-1.35,1.75,.65]],
  ['Flare gas inlet','flare','gasline',[-3,0,0]],
  ['Alternator output','engine','alternator',[.94,.55,0]],
  ['Transformer cable gland','transformer','cabinet',[0,.02,.305]],
  ['Knockout condensate outlet','treatment','knockout',[0,-.45,0]],
  ['Filter condensate outlet','treatment','filter',[0,-.35,0]],
  ['Cooler condensate outlet','treatment','cooler',[0,-.35,0]],
  ['Condensate pot knockout inlet','treatment','drain',[-.55,.4,0]],
  ['Condensate pot filter inlet','treatment','drain',[0,.4,.55]],
  ['Condensate pot cooler inlet','treatment','drain',[.55,.4,0]]
].forEach(([name,componentId,partId,localPoint])=>verifyEquipmentPortBounds(name,componentId,partId,localPoint));

console.info('EQUIPMENT PORT BOUNDS · '+equipmentPortAudit.filter(p=>p.inside).length+'/'+equipmentPortAudit.length+' within host equipment bounds');

// Two direct equipment joints are built flange-to-flange; verify their transformed ports coincide.
verifyPipeJoint('Knockout → gas filter',knockoutOutletPort,filterInletPort);
verifyPipeJoint('Gas filter → cooler',filterOutletPort,coolerInletPort);

// A: landfill header → main gas line inlet.
const gasCollectionRoute=tube(flowGroup,[
  landfillHeaderPort,[-28.5,3.7,-3.1],[-25.0,2.8,-1.8],
  [-20.0,2.0,.2],[-15.0,1.7,2.3],[-11.5,1.7,3.4],gasMainInletPort
],.09,M.gas);
// A2: low-point condensate take-off on the gas main → drain pot.
const gasMainDrainRoute=tube(flowGroup,[
  gasMainDrainTapPort,
  [gasMainDrainTapPort[0],gasMainDrainTapPort[1]-.22,gasMainDrainTapPort[2]],
  [gasMainDrainPotPort[0],gasMainDrainPotPort[1]+.16,gasMainDrainPotPort[2]],
  gasMainDrainPotPort
],.045,M.blue);
// B: main gas line outlet → blower suction.
const blowerSuctionRoute=tube(flowGroup,[
  gasMainOutletPort,[-3.7,1.65,3.28],[-3.0,1.55,3.12],blowerSuctionPort
],.085,M.gas);
// C: blower discharge → Knockout Drum inlet.
const blowerDischargeRoute=tube(flowGroup,[
  blowerDischargePort,[.52,1.62,3.06],[.68,1.82,3.13],knockoutInletPort
],.08,M.gas);
// D: cooler outlet → engine gas manifold inlet.
const gensetGasRoute=tube(flowGroup,[
  coolerOutletPort,[7.65,2.1,3.52],[8.0,2.55,4.05],gensetGasInletPort
],.08,M.gas);
// E: blower discharge tee → flare inlet nozzle.
const flareRoute=tube(flowGroup,[
  blowerDischargePort,[1.45,1.50,1.25],[2.7,1.35,-1.0],
  [4.4,1.15,-3.4],[6.2,.98,-5.3],[7.8,.9,-6.2],flareGasInletPort
],.075,M.red);
// F: alternator output → transformer cable gland.
const powerRoute=tube(flowGroup,[
  alternatorOutputPort,[14.95,1.75,4.18],[15.35,1.25,4.72],
  [15.9,.92,5.12],transformerCablePort
],.07,M.power);

// Condensate drain ports → three independent nozzles on the common collection vessel.
const knockoutDrainPort=worldPartPort('treatment','knockout',[0,-.45,0]);
const filterDrainPort=worldPartPort('treatment','filter',[0,-.35,0]);
const coolerDrainPort=worldPartPort('treatment','cooler',[0,-.35,0]);
const drainKnockoutInletPort=worldPartPort('treatment','drain',[-.55,.4,0]);
const drainFilterInletPort=worldPartPort('treatment','drain',[0,.4,.55]);
const drainCoolerInletPort=worldPartPort('treatment','drain',[.55,.4,0]);
const knockoutDrainRoute=tube(flowGroup,[
  knockoutDrainPort,[2.35,.52,3.55],[2.95,.48,4.05],drainKnockoutInletPort
],.045,M.blue);
const filterDrainRoute=tube(flowGroup,[
  filterDrainPort,[4.05,.52,3.8],[4.1,.5,4.9],drainFilterInletPort
],.04,M.blue);
const coolerDrainRoute=tube(flowGroup,[
  coolerDrainPort,[5.55,.48,3.6],[5.15,.5,4.05],drainCoolerInletPort
],.04,M.blue);

// Explicitly audit every external connection, plus the two direct flange joints above.
verifyPipeJoint('Landfill Header outlet',landfillHeaderPort,gasCollectionRoute.getPointAt(0));
verifyPipeJoint('Gas collection line → main inlet',gasMainInletPort,gasCollectionRoute.getPointAt(1));
verifyPipeJoint('Gas main → blower suction',gasMainOutletPort,blowerSuctionRoute.getPointAt(0));
verifyPipeJoint('Gas main condensate tap',gasMainDrainTapPort,gasMainDrainRoute.getPointAt(0));
verifyPipeJoint('Gas main condensate → drain pot',gasMainDrainPotPort,gasMainDrainRoute.getPointAt(1));
verifyPipeJoint('Blower suction nozzle',blowerSuctionPort,blowerSuctionRoute.getPointAt(1));
verifyPipeJoint('Blower discharge nozzle',blowerDischargePort,blowerDischargeRoute.getPointAt(0));
verifyPipeJoint('Blower → Knockout Drum',knockoutInletPort,blowerDischargeRoute.getPointAt(1));
verifyPipeJoint('Cooler → engine inlet',coolerOutletPort,gensetGasRoute.getPointAt(0));
verifyPipeJoint('Engine gas manifold inlet',gensetGasInletPort,gensetGasRoute.getPointAt(1));
verifyPipeJoint('Blower tee → Flare',blowerDischargePort,flareRoute.getPointAt(0));
verifyPipeJoint('Flare gas inlet',flareGasInletPort,flareRoute.getPointAt(1));
verifyPipeJoint('Alternator → transformer cable',alternatorOutputPort,powerRoute.getPointAt(0));
verifyPipeJoint('Transformer cable gland',transformerCablePort,powerRoute.getPointAt(1));
verifyPipeJoint('Knockout drain drop',knockoutDrainPort,knockoutDrainRoute.getPointAt(0));
verifyPipeJoint('Filter drain drop',filterDrainPort,filterDrainRoute.getPointAt(0));
verifyPipeJoint('Cooler drain drop',coolerDrainPort,coolerDrainRoute.getPointAt(0));
verifyPipeJoint('Knockout drain → collection vessel',drainKnockoutInletPort,knockoutDrainRoute.getPointAt(1));
verifyPipeJoint('Filter drain → collection vessel',drainFilterInletPort,filterDrainRoute.getPointAt(1));
verifyPipeJoint('Cooler drain → collection vessel',drainCoolerInletPort,coolerDrainRoute.getPointAt(1));
console.info('PIPE CONNECTION AUDIT PASSED · '+pipeJointAudit.length+' joints · max gap '+Math.max(...pipeJointAudit.map(j=>j.gap)).toFixed(3)+' m');

function particle(curve,color,speed,offset,r=.085){
  const p=sphere(flowGroup,[0,0,0],[r,r,r],mat(color,.15,.25,color),12);
  particles.push({mesh:p,curve,speed,offset});
}
for(let i=0;i<18;i++)particle(gasCollectionRoute,'#f6ca76',.045,i/18,.08);
for(let i=0;i<7;i++)particle(blowerSuctionRoute,'#f6ca76',.04,i/7,.075);
for(let i=0;i<7;i++)particle(blowerDischargeRoute,'#f6ca76',.04,i/7,.075);
for(let i=0;i<9;i++)particle(gensetGasRoute,'#f6ca76',.045,i/9,.075);
for(let i=0;i<8;i++)particle(flareRoute,'#ff9864',.035,i/8,.07);
for(let i=0;i<10;i++)particle(powerRoute,'#78c8ff',.055,i/10,.065);

// Attach metadata and initial transforms to all selectable equipment parts
for(const c of components){
  c.group.userData.componentRef=c;
  c.parts.forEach(p=>{
    p.group.userData.componentRef=c;
    p.group.userData.partRef=p;
    p.group.traverse(o=>{
      o.userData.componentRef=c;
      o.userData.partRef=p;
    });
    p.originalPosition=p.group.position.clone();
    p.originalRotation=p.group.rotation.clone();
    p.originalQuaternion=p.group.quaternion.clone();
  });
  c.group.traverse(o=>{if(o.isMesh&&!o.userData.componentRef)o.userData.componentRef=c;});
}
addPlantInstrumentation();

// Dual first-person / third-person character exploration.
function setWalkHint(message){const hint=$('walkHint');if(hint)hint.textContent=message;}
function walkForwardVector(){
  // Keep movement tied to the mouse-controlled yaw, not the camera quaternion.
  // Deriving movement from the smoothed camera creates a feedback loop that can slowly rotate the view.
  return walkForward.set(Math.sin(walkYaw),0,Math.cos(walkYaw)).normalize();
}
function walkRightVector(){
  // Stable screen-right axis from yaw; independent of camera interpolation.
  return walkRight.set(Math.cos(walkYaw),0,-Math.sin(walkYaw)).normalize();
}
function getWalkCameraPose(){
  playerAvatar.root.rotation.y=walkYaw;
  const root=playerAvatar.root.position;
  const forward=walkForwardVector();
  const right=walkRightVector();
  const looker=new THREE.PerspectiveCamera();
  if(walkView==='first'){
    const position=root.clone().add(v(0,1.72,0));
    const direction=forward.clone().multiplyScalar(Math.cos(walkPitch));
    direction.y=Math.sin(walkPitch);
    looker.position.copy(position);
    looker.lookAt(position.clone().add(direction));
    return {position,quaternion:looker.quaternion.clone()};
  }
  const target=root.clone().add(v(0,1.48,0)).add(v(0,walkPitch*1.9,0));
  const position=root.clone().addScaledVector(forward,-5.6).addScaledVector(right,.62).add(v(0,3.25,0));
  looker.position.copy(position);
  looker.lookAt(target);
  return {position,quaternion:looker.quaternion.clone()};
}
function updateWalkCamera(dt,snap=false){
  const pose=getWalkCameraPose();
  if(snap){camera.position.copy(pose.position);camera.quaternion.copy(pose.quaternion);camera.updateMatrixWorld();return;}
  const a=1-Math.exp(-dt*(walkView==='first'?16:9));
  camera.position.lerp(pose.position,a);
  camera.quaternion.slerp(pose.quaternion,a);
  camera.updateMatrixWorld();
}
function updateWalkViewButtons(){
  document.querySelectorAll('[data-walk-view]').forEach(button=>{
    const active=button.dataset.walkView===walkView;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  });
  $('walk-hud').classList.toggle('mode-first',walkView==='first');
  $('walk-hud').classList.toggle('mode-third',walkView==='third');
  const heading=walkView==='first'?'FIRST PERSON · มุมมองบุคคลที่ 1':'THIRD PERSON · มุมมองบุคคลที่ 3';
  $('sceneStatus').textContent=heading;
}
function setWalkView(mode){
  if(!walkMode||!['first','third'].includes(mode)||walkView===mode)return;
  walkView=mode;
  playerAvatar.root.rotation.y=walkYaw;
  playerAvatar.root.visible=(mode==='third');
  camera.fov=mode==='first'?72:60;
  camera.updateProjectionMatrix();
  updateWalkViewButtons();
  updateWalkCamera(0,true);
  setWalkHint(mode==='first'
    ?'บุคคลที่ 1 · กล้องอยู่ระดับสายตา · W/A/S/D เดิน · เมาส์หันมอง · Space กระโดด · Shift วิ่ง · E สำรวจ'
    :'บุคคลที่ 3 · กล้องติดตามด้านหลังและเห็นตัวละครเต็มตัว · W/A/S/D เดิน · เมาส์หมุนมุมมอง · Space กระโดด · Shift วิ่ง · E สำรวจ');
}
document.querySelectorAll('[data-walk-view]').forEach(button=>{
  button.addEventListener('click',()=>setWalkView(button.dataset.walkView));
});
function enterWalkMode(){
  if(walkMode)return;
  stopProcessTour(false);
  if(hallCutawayActive){
    hallCutawayActive=false;
    hallObstructionShell.visible=true;
    document.documentElement.dataset.hallCutaway='off';
  }
  if(exploded)exitExploded();
  walkReturn={position:camera.position.clone(),quaternion:camera.quaternion.clone(),target:controls.target.clone(),fov:camera.fov};
  walkYaw=Math.PI;walkPitch=.02;jumpVelocity=0;jumpOffset=0;playerGrounded=true;
  walkView='third';
  playerAvatar.root.position.set(5,walkFloorHeight(5,6.5),6.5);
  playerAvatar.root.rotation.y=walkYaw;playerAvatar.root.visible=true;playerAvatar.moveAmount=0;
  controls.enabled=false;walkMode=true;document.querySelector('.app-shell')?.classList.add('walk-mode-active');$('panelScrim')?.classList.toggle('walk-through',inspectorOpen);$('walk-hud').classList.remove('hidden');host.closest('.viewport')?.classList.add('walking');
  syncHallCutawayButton();
  camera.fov=60;camera.updateProjectionMatrix();
  updateWalkViewButtons();
  setWalkHint(window.matchMedia('(pointer: coarse)').matches
    ?'ใช้จอยด้านซ้ายเพื่อเดิน · ปัดด้านขวาเพื่อหมุนกล้อง · ปุ่มกระโดด / วิ่ง / สำรวจอยู่ด้านขวา'
    :'เริ่มในโถงเครื่องจักร · คลิกฉากเพื่อจับเมาส์ · เลือกมุมมองได้จากปุ่มมุมซ้ายบน');
  const fromPosition=camera.position.clone(),fromQuaternion=camera.quaternion.clone();
  updateWalkCamera(0,true);
  const toPosition=camera.position.clone(),toQuaternion=camera.quaternion.clone();
  camera.position.copy(fromPosition);camera.quaternion.copy(fromQuaternion);
  walkTransition={elapsed:0,duration:1.1,fromPosition,toPosition,fromQuaternion,toQuaternion};
}
function exitWalkMode(){
  if(!walkMode)return;
  if(document.pointerLockElement===renderer.domElement)document.exitPointerLock();
  walkMode=false;walkTransition=null;document.querySelector('.app-shell')?.classList.remove('walk-mode-active');$('panelScrim')?.classList.remove('walk-through');walkKeys.clear();resetWalkTouchControls();playerAvatar.root.visible=false;
  $('walk-hud').classList.add('hidden');host.closest('.viewport')?.classList.remove('walking');controls.enabled=true;
  if(walkReturn){
    camera.position.copy(walkReturn.position);camera.quaternion.copy(walkReturn.quaternion);
    camera.fov=walkReturn.fov;controls.target.copy(walkReturn.target);walkReturn=null;
  }else camera.fov=42;
  camera.updateProjectionMatrix();controls.update();$('sceneStatus').textContent='OVERVIEW MODE';
  syncHallCutawayButton();
}
function walkFloorHeight(x,z){
  if(x>=-19.2&&x<=21.2&&z>=-3.8&&z<=9.8)return .10;
  if(x>=7.5&&x<=16.5&&z>=-12.5&&z<=-3.8)return .08;
  if(Math.abs(x)<=21.6&&Math.abs(z)<=15.6)return .055;
  return -.65;
}
function walkBlocked(x,z){
  if(x<-22||x>24||z<-17||z>19)return true;
  return walkColliders.some(b=>x>b.minX-.34&&x<b.maxX+.34&&z>b.minZ-.34&&z<b.maxZ+.34);
}
function moveWalkPlayer(dt,time){
  const locked=document.pointerLockElement===renderer.domElement;
  const keyboardForward=locked?((walkKeys.has('KeyW')||walkKeys.has('ArrowUp')?1:0)-(walkKeys.has('KeyS')||walkKeys.has('ArrowDown')?1:0)):0;
  const keyboardSide=locked?((walkKeys.has('KeyD')||walkKeys.has('ArrowRight')?1:0)-(walkKeys.has('KeyA')||walkKeys.has('ArrowLeft')?1:0)):0;
  const forwardInput=THREE.MathUtils.clamp(keyboardForward-walkTouchState.moveY,-1,1);
  const sideInput=THREE.MathUtils.clamp(keyboardSide+walkTouchState.moveX,-1,1);
  const moving=forwardInput!==0||sideInput!==0;
  const length=Math.hypot(forwardInput,sideInput)||1;
  const sprint=walkTouchState.run||walkKeys.has('ShiftLeft')||walkKeys.has('ShiftRight');
  const speed=sprint?6.5:4.0;
  if(moving){
    const forward=walkForwardVector();
    const right=walkRightVector();
    const dx=(forward.x*forwardInput+right.x*sideInput)/length*speed*dt;
    const dz=(forward.z*forwardInput+right.z*sideInput)/length*speed*dt;
    const nx=playerAvatar.root.position.x+dx;
    if(!walkBlocked(nx,playerAvatar.root.position.z))playerAvatar.root.position.x=nx;
    const nz=playerAvatar.root.position.z+dz;
    if(!walkBlocked(playerAvatar.root.position.x,nz))playerAvatar.root.position.z=nz;
  }
  playerAvatar.root.rotation.y=walkYaw;
  if(playerGrounded&&((locked&&walkKeys.has('Space'))||walkTouchState.jumpRequested)){
    jumpVelocity=7.0;playerGrounded=false;walkKeys.delete('Space');walkTouchState.jumpRequested=false;
  }
  const floor=walkFloorHeight(playerAvatar.root.position.x,playerAvatar.root.position.z);
  if(!playerGrounded){
    jumpVelocity-=18.5*dt;jumpOffset+=jumpVelocity*dt;
    if(jumpOffset<=0){jumpOffset=0;jumpVelocity=0;playerGrounded=true;}
  }
  playerAvatar.root.position.y=floor+jumpOffset;
  playerAvatar.moveAmount=moving?(sprint?1:.68):0;
  playerAvatar.airborne=!playerGrounded;
  animateHumanoid(playerAvatar,time);
  updateWalkCamera(dt);
}
function resetWalkTouchControls(){
  walkTouchState.movePointer=null;walkTouchState.lookPointer=null;
  walkTouchState.moveX=0;walkTouchState.moveY=0;walkTouchState.lookX=0;walkTouchState.lookY=0;
  walkTouchState.run=false;walkTouchState.jumpRequested=false;
  const stick=$('walkTouchMoveStick');if(stick)stick.style.transform='translate(0px,0px)';
  document.querySelectorAll('[data-walk-touch-action]').forEach(button=>button.dataset.pressed='false');
  document.documentElement.dataset.walkTouchMove='idle';
  document.documentElement.dataset.walkTouchLook='idle';
}
function captureTouchPointer(node,event){try{node.setPointerCapture(event.pointerId);}catch(_error){}}
function updateWalkTouchMove(event){
  const pad=$('walkTouchMovePad');if(!pad)return;
  const rect=pad.getBoundingClientRect(),radius=Math.max(1,Math.min(rect.width,rect.height)*.34);
  const dx=event.clientX-(rect.left+rect.width/2),dy=event.clientY-(rect.top+rect.height/2);
  const length=Math.hypot(dx,dy),scale=length>radius?radius/length:1;
  walkTouchState.moveX=THREE.MathUtils.clamp(dx*scale/radius,-1,1);
  walkTouchState.moveY=THREE.MathUtils.clamp(dy*scale/radius,-1,1);
  const stick=$('walkTouchMoveStick');
  if(stick)stick.style.transform='translate('+(walkTouchState.moveX*radius)+'px,'+(walkTouchState.moveY*radius)+'px)';
  document.documentElement.dataset.walkTouchMove='active';
}
const walkTouchMovePad=$('walkTouchMovePad');
walkTouchMovePad?.addEventListener('pointerdown',event=>{
  if(!walkMode)return;
  event.preventDefault();walkTouchState.movePointer=event.pointerId;captureTouchPointer(walkTouchMovePad,event);updateWalkTouchMove(event);
});
walkTouchMovePad?.addEventListener('pointermove',event=>{
  if(event.pointerId!==walkTouchState.movePointer)return;
  event.preventDefault();updateWalkTouchMove(event);
});
const releaseWalkTouchMove=event=>{
  if(event.pointerId!==walkTouchState.movePointer)return;
  walkTouchState.movePointer=null;walkTouchState.moveX=0;walkTouchState.moveY=0;
  const stick=$('walkTouchMoveStick');if(stick)stick.style.transform='translate(0px,0px)';
  document.documentElement.dataset.walkTouchMove='idle';
};
walkTouchMovePad?.addEventListener('pointerup',releaseWalkTouchMove);
walkTouchMovePad?.addEventListener('pointercancel',releaseWalkTouchMove);
walkTouchMovePad?.addEventListener('lostpointercapture',releaseWalkTouchMove);
const walkTouchLookPad=$('walkTouchLookPad');
walkTouchLookPad?.addEventListener('pointerdown',event=>{
  if(!walkMode)return;
  event.preventDefault();walkTouchState.lookPointer=event.pointerId;
  walkTouchState.lookX=event.clientX;walkTouchState.lookY=event.clientY;captureTouchPointer(walkTouchLookPad,event);
});
walkTouchLookPad?.addEventListener('pointermove',event=>{
  if(event.pointerId!==walkTouchState.lookPointer)return;
  event.preventDefault();
  const dx=event.clientX-walkTouchState.lookX,dy=event.clientY-walkTouchState.lookY;
  walkTouchState.lookX=event.clientX;walkTouchState.lookY=event.clientY;
  walkYaw+=dx*.0042;walkPitch=Math.max(-.55,Math.min(.72,walkPitch-dy*.0032));
  if(playerAvatar)playerAvatar.root.rotation.y=walkYaw;
  document.documentElement.dataset.walkTouchLook='active';
});
const releaseWalkTouchLook=event=>{
  if(event.pointerId!==walkTouchState.lookPointer)return;
  walkTouchState.lookPointer=null;document.documentElement.dataset.walkTouchLook='idle';
};
walkTouchLookPad?.addEventListener('pointerup',releaseWalkTouchLook);
walkTouchLookPad?.addEventListener('pointercancel',releaseWalkTouchLook);
walkTouchLookPad?.addEventListener('lostpointercapture',releaseWalkTouchLook);
document.querySelectorAll('[data-walk-touch-action]').forEach(button=>{
  const action=button.dataset.walkTouchAction;
  button.addEventListener('pointerdown',event=>{
    if(!walkMode)return;
    event.preventDefault();captureTouchPointer(button,event);button.dataset.pressed='true';
    if(action==='run')walkTouchState.run=true;
    if(action==='jump')walkTouchState.jumpRequested=true;
  });
  const release=()=>{button.dataset.pressed='false';if(action==='run')walkTouchState.run=false;};
  button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
});
function inspectInFront(){
  if(!walkMode)return;
  const origin=playerAvatar.root.position.clone().add(v(0,1.62,0));
  const direction=new THREE.Vector3(
    Math.sin(walkYaw)*Math.cos(walkPitch),
    Math.sin(walkPitch),
    Math.cos(walkYaw)*Math.cos(walkPitch)
  ).normalize();
  walkRaycaster.set(origin,direction);walkRaycaster.near=.15;walkRaycaster.far=16;
  const hits=walkRaycaster.intersectObjects(components.map(c=>c.group),true);
  for(const hit of hits){
    let object=hit.object,component=object.userData.componentRef;
    while(!component&&object.parent){object=object.parent;component=object.userData.componentRef;}
    if(component){
      updateComponentPanel(component);setTab('components');
      $('sceneStatus').textContent='สำรวจ: '+component.title+' · '+hit.distance.toFixed(1)+' m';
      setWalkHint('พบ '+component.title+' · กด E อีกครั้งเพื่อสำรวจชิ้นส่วน หรือปรับค่าที่แผงด้านขวา');
      return;
    }
  }
  $('sceneStatus').textContent='ยังไม่พบอุปกรณ์ในแนวที่มอง · เข้าใกล้เครื่องจักรแล้วกด E';
}
renderer.domElement.addEventListener('click',()=>{
  if(walkMode&&!window.matchMedia('(pointer: coarse)').matches&&document.pointerLockElement!==renderer.domElement&&!walkTransition)renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange',()=>{
  if(!walkMode)return;
  if(document.pointerLockElement===renderer.domElement){
    setWalkHint(walkView==='first'
      ?'บุคคลที่ 1 · W/A/S/D เดิน · เมาส์หันมอง · Space กระโดด · Shift วิ่ง · E สำรวจ · V สลับมุมมอง'
      :'บุคคลที่ 3 · W/A/S/D เดิน · เมาส์หมุนกล้อง · Space กระโดด · Shift วิ่ง · E สำรวจ · V สลับมุมมอง');
    $('sceneStatus').textContent=walkView==='first'?'FIRST PERSON · WALKING':'THIRD PERSON · WALKING';
  }else{
    walkKeys.clear();
    setWalkHint('เมาส์ถูกปล่อยแล้ว · คลิกในฉากเพื่อควบคุมต่อ · ยังปรับค่าทดลองด้านขวาได้');
    $('sceneStatus').textContent=walkView==='first'?'FIRST PERSON · UI READY':'THIRD PERSON · UI READY';
  }
});
document.addEventListener('mousemove',e=>{
  if(!walkMode||document.pointerLockElement!==renderer.domElement)return;
  // With the camera quaternion corrected, mouse-right turns the view right and mouse-up looks up.
  walkYaw+=e.movementX*.0025;
  walkPitch=Math.max(-.55,Math.min(.72,walkPitch-e.movementY*.0018));
  playerAvatar.root.rotation.y=walkYaw;
});
document.addEventListener('pointerdown',e=>{
  if(walkMode&&document.pointerLockElement===renderer.domElement&&!host.contains(e.target)&&!e.target.closest('#walk-hud'))document.exitPointerLock();
});
window.addEventListener('keydown',e=>{
  if(!walkMode)return;
  // View selection is always available while walking; only movement requires pointer lock.
  if(e.code==='Digit1'){e.preventDefault();setWalkView('first');return;}
  if(e.code==='Digit3'){e.preventDefault();setWalkView('third');return;}
  if(e.code==='KeyV'){e.preventDefault();setWalkView(walkView==='first'?'third':'first');return;}
  if(document.pointerLockElement!==renderer.domElement)return;
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'].includes(e.code)){
    e.preventDefault();walkKeys.add(e.code);
  }
  if(e.code==='KeyE'){e.preventDefault();inspectInFront();}
});
window.addEventListener('keyup',e=>walkKeys.delete(e.code));
window.addEventListener('keydown',e=>{
  if(!exploded||walkMode)return;
  if(e.key==='ArrowLeft'){e.preventDefault();navigateExplodedComponent(-1);}
  else if(e.key==='ArrowRight'){e.preventDefault();navigateExplodedComponent(1);}
});

// Inspector and navigation
let inspectorOpen=false,panelReturnFocus=null;
function setInspectorOpen(open,{focus=false,restoreFocus=false}={}){
  const next=!!open;
  const panel=$('infoPanel');
  const scrim=$('panelScrim');
  const toggle=document.querySelector('[data-action="panel"]');
  if(next&&!inspectorOpen&&focus)panelReturnFocus=document.activeElement;
  inspectorOpen=next;
  if(panel){
    panel.classList.toggle('is-open',inspectorOpen);
    panel.classList.toggle('is-closed',!inspectorOpen);
    panel.setAttribute('aria-hidden',String(!inspectorOpen));
    panel.inert=!inspectorOpen;
  }
  if(scrim){
    scrim.classList.toggle('is-open',inspectorOpen);
    scrim.classList.toggle('walk-through',inspectorOpen&&walkMode);
    scrim.setAttribute('aria-hidden',String(!inspectorOpen));
    scrim.tabIndex=-1;
  }
  if(toggle){
    toggle.setAttribute('aria-expanded',String(inspectorOpen));
    toggle.setAttribute('aria-label',inspectorOpen?'ปิดแผงข้อมูล':'เปิดแผงข้อมูล');
    toggle.classList.toggle('active',inspectorOpen);
  }
  if(inspectorOpen&&focus){
    // Move keyboard focus immediately after removing inert. Do not wait for a
    // render frame: the 3D canvas can be busy on software-rendered devices.
    $('panelCloseButton')?.focus({preventScroll:true});
  }else if(!inspectorOpen&&restoreFocus){
    const target=panelReturnFocus?.isConnected?panelReturnFocus:toggle;
    if(target&&typeof target.focus==='function')target.focus({preventScroll:true});
    panelReturnFocus=null;
  }
}
function toggleInspectorPanel(){setInspectorOpen(!inspectorOpen,{focus:!inspectorOpen,restoreFocus:inspectorOpen});}
function syncFullscreenLayout(){
  updateFullscreenButton();
  scheduleResize();
}
function updateFullscreenButton(){
  const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
  const button=document.querySelector('[data-action="fullscreen"]');
  if(!button)return;
  button.setAttribute('aria-pressed',String(active));
  button.setAttribute('aria-label',active?'ออกจากโหมดเต็มจอ':'เข้าสู่โหมดเต็มจอ');
  const label=button.querySelector('.fullscreen-label');
  if(label)label.textContent=active?'ออกจากเต็มจอ':'เต็มจอ';
  button.classList.toggle('active',active);
}
async function toggleAppFullscreen(){
  const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  const target=document.querySelector('.app-shell');
  try{
    if(active){
      if(exit)await exit.call(document);
      return;
    }
    const request=target?.requestFullscreen||target?.webkitRequestFullscreen;
    if(!request){
      $('sceneStatus').textContent='หน้าจอเต็มพื้นที่เว็บแล้ว · เบราว์เซอร์นี้ไม่รองรับ Fullscreen API';
      return;
    }
    try{
      const result=request===target.requestFullscreen?request.call(target,{navigationUI:'hide'}):request.call(target);
      if(result&&typeof result.then==='function')await result;
    }catch(firstError){
      if(request===target.requestFullscreen)await request.call(target);
      else throw firstError;
    }
  }catch(error){
    $('sceneStatus').textContent='ไม่สามารถเข้าโหมดเต็มจอได้ · ใช้พื้นที่เว็บเต็มหน้าต่างแทน';
    console.warn('Fullscreen request was not granted:',error?.message||error);
  }finally{updateFullscreenButton();}
}
document.addEventListener('fullscreenchange',syncFullscreenLayout);
document.addEventListener('webkitfullscreenchange',syncFullscreenLayout);
setInspectorOpen(false);
updateFullscreenButton();
function setTab(name){
  document.querySelectorAll('.panel-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));
  document.querySelectorAll('.panel-page').forEach(p=>p.classList.toggle('active',p.id==='tab-'+name));
  animateUiEntry($('tab-'+name));
}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));


let engineeringDeskOpen=false,engineeringSelection=null,engineeringTab='pid';
let inspectorOpenBeforeEngineering=false;
const PID_ASSETS={
  landfill:{tag:'LC-101',name:'Landfill wells & gas collection header',type:'GAS COLLECTION',componentId:'landfill',service:'รวบรวมก๊าซชีวภาพจากหลุมฝังกลบและส่งเข้าท่อ Header',input:'ก๊าซจาก Wellfield / ขยะอินทรีย์ย่อยสลายแบบไม่ใช้ออกซิเจน',output:'Raw biogas ไปยัง BG-HDR-101',note:'ต้องตรวจ Wellfield layout, extraction rate, vacuum balance, condensate trap, cover integrity และ gas quality'},
  header:{tag:'BG-HDR-101',name:'Raw biogas header & pipework',type:'PROCESS PIPING',componentId:'pipe',service:'รวมและลำเลียงก๊าซดิบจากหลุมฝังกลบไปยัง Blower suction',input:'ก๊าซจาก LC-101',output:'ก๊าซเข้าสู่ K-101',note:'Pipe DN, schedule, material, design pressure, design temperature, corrosion allowance, support spacing และ pressure drop ยังไม่ได้คำนวณ'},
  blower:{tag:'K-101',name:'Gas booster / blower',type:'ROTATING EQUIPMENT',componentId:'blower',service:'สร้างความดันต่างเพื่อดูดก๊าซจาก Header และส่งผ่านชุดปรับสภาพ',input:'Raw biogas จาก BG-HDR-101',output:'ก๊าซแรงดันสูงขึ้นไปยัง V-101 และ Flare branch',note:'ต้องมี vendor curve, flow/head, motor rating, turndown, seal arrangement, vibration limit และ operating envelope'},
  knockout:{tag:'V-101',name:'Knockout drum / separator',type:'PRESSURE VESSEL',componentId:'treatment',service:'แยกหยดคอนเดนเสทและละอองของเหลวจากก๊าซก่อนเข้า Filter',input:'ก๊าซจาก K-101',output:'ก๊าซไป F-101 และของเหลวลง CD-101',note:'ต้องกำหนด design pressure/temperature, vessel volume, demister sizing, liquid holdup, nozzle schedule, relief basis และ code ที่ใช้'},
  filter:{tag:'F-101',name:'Gas filter',type:'GAS FILTRATION',componentId:'treatment',service:'ดักฝุ่นและอนุภาคที่อาจทำให้ Engine / valve / instrument เสียหาย',input:'ก๊าซจาก V-101',output:'ก๊าซที่ผ่านตัวกรองไป E-101',note:'ต้องมี filtration rating, element material, clean/dirty differential pressure, change-out criteria และ bypass philosophy'},
  cooler:{tag:'E-101',name:'Gas cooler / after-cooler',type:'HEAT EXCHANGER',componentId:'treatment',service:'ลดอุณหภูมิก๊าซและส่งเสริมการควบแน่นของความชื้นก่อนเข้าเครื่องยนต์',input:'ก๊าซจาก F-101 และ cooling medium',output:'ก๊าซหลัง Cooler ไป ENG-201 และคอนเดนเสทไป V-102',note:'ต้องคำนวณ heat duty, gas dew point, cooling medium flow, approach temperature, fouling และ condensate separation'},
  condensate:{tag:'V-102',name:'Condensate collection pot',type:'DRAIN / LIQUID COLLECTION',componentId:'treatment',service:'รวบรวมของเหลวจาก Knockout, Filter และ Cooler',input:'CD-101 จากอุปกรณ์ปรับสภาพ',output:'ของเหลวไปยังระบบจัดการน้ำเสีย',note:'ต้องกำหนด sealed drain, vent routing, liquid handling, high-level response และวิธีป้องกันการรั่วของก๊าซ'},
  mainDrain:{tag:'DP-101',name:'Gas header low-point drain pot',type:'CONDENSATE DRAIN',componentId:'pipe',service:'รับคอนเดนเสทจากจุดต่ำของท่อ Header',input:'CD-102 จาก BG-HDR-101',output:'ระบายของเหลวอย่างควบคุม',note:'ต้องตรวจ drain seal, isolation, safe disposal, vent และการป้องกัน biogas release'},
  flare:{tag:'FL-101',name:'Flare stack & burner',type:'FLARE SYSTEM',componentId:'flare',service:'เผาทำลายก๊าซส่วนเกิน/ก๊าซที่ไม่ส่งเข้าเครื่องยนต์ตาม operating philosophy',input:'ก๊าซจากกิ่งแยกหลัง K-101 ผ่าน CV-101',output:'ผลิตภัณฑ์จากการเผาไหม้และความร้อน',note:'ต้องทำ flare capacity study, radiation, flame stability, pilot, purge, ignition, flame detection และ safe separation distance'},
  engine:{tag:'ENG-201',name:'Gas engine',type:'RECIPROCATING ENGINE',componentId:'engine',service:'เผาไหม้ก๊าซเชื้อเพลิงและแปลงพลังงานเคมีเป็นกำลังเพลา',input:'Conditioned biogas จาก E-101 พร้อมอากาศเผาไหม้',output:'กำลังเพลาไป GEN-201, exhaust และ heat rejection',note:'Fuel gas quality, methane number, H₂S, siloxane, knock limit, emissions, OEM derating และ maintenance interval ต้องอ้างอิงผู้ผลิต'},
  generator:{tag:'GEN-201',name:'Synchronous generator',type:'ELECTRICAL GENERATION',componentId:'engine',service:'แปลงกำลังเพลาจาก ENG-201 เป็นกำลังไฟฟ้ากระแสสลับ',input:'Mechanical shaft power',output:'Electrical output ไป TR-301',note:'ต้องมี rated kVA, voltage, frequency, power factor, efficiency, excitation, protection relay และ short-circuit data'},
  transformer:{tag:'TR-301',name:'Step-up transformer',type:'POWER DISTRIBUTION',componentId:'transformer',service:'ปรับระดับแรงดันไฟฟ้าก่อนเชื่อมต่อระบบจำหน่ายหรือโหลด',input:'ไฟฟ้าจาก GEN-201 ผ่านระบบสวิตช์เกียร์',output:'ไฟฟ้าไปยังโหลดหรือ Grid',note:'ต้องกำหนด kVA, primary/secondary voltage, vector group, impedance, cooling class, protection, grounding และ utility interconnection'}
};

const ENGINEERING_LINES=[
  {tag:'BG-101',from:'LC-101 / BG-HDR-101',to:'K-101 suction',service:'Raw biogas',phase:'Gas',flowKey:'total'},
  {tag:'BG-102',from:'K-101 discharge',to:'Flare / process split',service:'Booster gas',phase:'Gas',flowKey:'total'},
  {tag:'FG-101',from:'BG-102 branch',to:'CV-101 / FL-101',service:'Flare gas',phase:'Gas',flowKey:'flare'},
  {tag:'BG-103A',from:'Process gas branch',to:'V-101 inlet',service:'Raw process gas',phase:'Gas',flowKey:'engine'},
  {tag:'BG-103B',from:'F-101 outlet',to:'E-101 inlet',service:'Filtered biogas',phase:'Gas',flowKey:'engine'},
  {tag:'BG-104',from:'E-101 outlet',to:'ENG-201 manifold',service:'Conditioned gas',phase:'Gas',flowKey:'engine'},
  {tag:'CD-101',from:'V-101 / F-101 / E-101 drains',to:'V-102',service:'Condensate',phase:'Liquid',flowKey:null},
  {tag:'CD-102',from:'BG-HDR-101 low point',to:'DP-101',service:'Condensate',phase:'Liquid',flowKey:null},
  {tag:'EL-301',from:'GEN-201',to:'TR-301',service:'Generator output',phase:'Electrical',flowKey:'gross'}
];
function auditEngineeringReferences(){
  const errors=[];
  const componentIds=new Set(components.map(component=>component.id));
  const equipmentTags=Object.values(PID_ASSETS).map(asset=>asset.tag);
  if(new Set(equipmentTags).size!==equipmentTags.length)errors.push('Duplicate equipment tag in PID_ASSETS');
  Object.entries(PID_ASSETS).forEach(([key,asset])=>{
    if(!componentIds.has(asset.componentId))errors.push(key+' points to missing 3D component '+asset.componentId);
    if(!asset.tag||!asset.input||!asset.output)errors.push(key+' has incomplete equipment reference data');
  });
  const lineTags=ENGINEERING_LINES.map(line=>line.tag);
  if(new Set(lineTags).size!==lineTags.length)errors.push('Duplicate Line ID in ENGINEERING_LINES');
  const allowedFlowKeys=new Set(['total','flare','engine','gross',null]);
  const pidText=$('pidSvg')?.textContent||'';
  ENGINEERING_LINES.forEach(line=>{
    if(!line.tag||!line.from||!line.to||!line.service||!line.phase)errors.push((line.tag||'UNNAMED LINE')+' has incomplete Line List fields');
    if(!allowedFlowKeys.has(line.flowKey))errors.push(line.tag+' has an unsupported model-flow mapping');
    if(!document.querySelector('[data-line-row="'+line.tag+'"]'))errors.push(line.tag+' is missing from the Line List table');
    if(!pidText.includes(line.tag))errors.push(line.tag+' is missing from the P&ID drawing');
  });
  if(!pipeJointAudit.length||pipeJointAudit.some(joint=>joint.gap>.025))errors.push('3D pipe-joint geometry audit did not pass');
  if(!equipmentPortAudit.length||equipmentPortAudit.some(port=>!port.inside))errors.push('3D equipment-port bounds audit did not pass');
  if(errors.length)throw new Error('ENGINEERING REFERENCE AUDIT FAILED · '+errors.join(' · '));
  document.documentElement.dataset.engineeringAudit='passed';
  console.info('ENGINEERING REFERENCE AUDIT PASSED · '+Object.keys(PID_ASSETS).length+' equipment references · '+ENGINEERING_LINES.length+' Line IDs');
}
auditEngineeringReferences();
const EQUIPMENT_DATASHEETS={
  blower:{
    required:['Normal / minimum / maximum gas flow cases','Suction and discharge pressure; differential head','Gas composition, density, moisture and contaminant limits','Operating temperature range and turndown','Driver power, voltage, frequency and starting method','Seal arrangement, hazardous-area rating, vibration limits'],
    vendor:['Certified performance curve at stated gas composition','Motor datasheet and efficiency / power curve','GA drawing, nozzle orientation and baseplate loads','Seal / lubrication details and recommended spares','Installation, operation and maintenance manual'],
    model:s=>'Model gas flow: '+formatEngineeringNumber(s.flow)+' Nm³/h · PT-101 model indication: '+formatEngineeringNumber(s.pressure,1)+' kPa(g) · Rated head / motor power: TBD'
  },
  knockout:{
    required:['Maximum gas flow and liquid carry-over case','Operating / design pressure and temperature','Gas and liquid physical properties','Required droplet removal size and demister efficiency','Liquid holdup / residence basis and operating levels','Corrosion allowance, material and applicable vessel code'],
    vendor:['Certified vessel datasheet and design calculations','GA / nozzle schedule and support details','Demister specification and pressure-drop data','Nameplate, inspection and pressure-test records','Operating and maintenance manual'],
    model:s=>'Model gas flow reference: '+formatEngineeringNumber(s.flow)+' Nm³/h · Condensate level indication: '+formatEngineeringNumber(s.condensate)+' % · Vessel design pressure / volume: TBD'
  },
  filter:{
    required:['Maximum / normal gas flow and composition','Particle size distribution and contaminant loading','Required filtration efficiency / micron rating','Clean and terminal differential pressure','Element material, area and change-out interval','Bypass / isolation and drain arrangement'],
    vendor:['Filter housing and element certified datasheets','Clean / dirty pressure-drop curves','Element compatibility and replacement part list','GA drawing, nozzle and drain connections','Maintenance and element replacement procedure'],
    model:s=>'Model gas flow reference: '+formatEngineeringNumber(s.flow)+' Nm³/h · Filtration rating / allowable differential pressure: TBD'
  },
  cooler:{
    required:['Gas inlet pressure, temperature and composition','Gas outlet temperature and target dew point','Mass flow / actual volumetric flow and gas properties','Cooling medium inlet / outlet temperatures and flow','Heat duty, approach temperature and fouling factor','Condensate separation and drain capacity'],
    vendor:['Thermal rating and guaranteed duty','Process / utility-side pressure-drop calculation','Mechanical datasheet, GA and nozzle schedule','Materials, corrosion allowance and inspection requirements','Utility consumption and maintenance manual'],
    model:s=>'Model outlet temperature indication TT-101: '+formatEngineeringNumber(s.gasTemperature,1)+' °C · Model gas flow reference: '+formatEngineeringNumber(s.engineGas)+' Nm³/h · Heat duty / UA: TBD'
  },
  flare:{
    required:['Maximum flare flow including upset / engine trip cases','Gas composition, heating value and Wobbe / flame stability basis','Operating / design pressure and turndown','Required destruction / combustion performance','Radiation study, noise and dispersion / siting assessment','Pilot, purge, ignition and flame-detection philosophy'],
    vendor:['Guaranteed capacity and turndown curve','Radiation contour and stack / burner mechanical datasheet','Pilot / ignition / flame detector specifications','Purge and shutdown sequence documentation','GA drawing, foundation loads and O&M manual'],
    model:s=>'Current simulated flare branch: '+formatEngineeringNumber(s.flareGas)+' Nm³/h · Design maximum capacity / radiation criteria: TBD'
  },
  engine:{
    required:['Gas flow and fuel quality envelope; methane number','H₂S, siloxane, halide, moisture and particulate limits','Rated electrical output and site derating factors','Combustion air, exhaust back-pressure and emissions limits','Cooling / lubrication / heat-recovery duty','Operating mode, start / stop and protection philosophy'],
    vendor:['OEM certified engine performance and fuel specification','Gross / net output and heat-rate guarantees','Emissions guarantees and exhaust data','Cooling, ventilation and combustion-air data','Foundation loads, GA drawing and O&M manual'],
    model:s=>'Simulator engine gas: '+formatEngineeringNumber(s.engineGas)+' Nm³/h · CH₄: '+formatEngineeringNumber(s.methane)+' % · Gross electrical model result: '+formatEngineeringNumber(s.gross)+' kWe · OEM rating: TBD'
  },
  generator:{
    required:['Rated kW / kVA and power factor','Rated terminal voltage, frequency and phase','Efficiency curve and temperature-rise class','Excitation, AVR and short-circuit characteristics','Insulation class, IP rating and hazardous-area requirements','Protection, earthing and grid-parallel requirements'],
    vendor:['Generator certified datasheet and efficiency curve','Reactance / short-circuit data and excitation details','GA drawing, terminal box and cable entry details','Protection coordination information','Routine test reports and O&M manual'],
    model:s=>'Simulator gross electrical estimate: '+formatEngineeringNumber(s.gross)+' kWe · Rated kVA / voltage / frequency / PF: TBD'
  },
  transformer:{
    required:['Rated kVA and continuous / cyclic loading','Primary / secondary voltage and system frequency','Vector group, impedance and tap range','Cooling method, temperature rise and insulation level','Neutral earthing and protection philosophy','Utility fault level and interconnection requirements'],
    vendor:['Certified transformer datasheet and guaranteed losses','Impedance / vector group / tap-changer data','GA drawing, weights, oil volume and foundation loads','Routine / type test reports and nameplate data','Protection, monitoring and maintenance manuals'],
    model:s=>'Upstream gross electrical estimate: '+formatEngineeringNumber(s.gross)+' kWe · Transformer kVA / ratio / impedance / vector group: TBD'
  }
};

const PID_INSTRUMENT_NOTES={
  'PT-101':'อยู่บนท่อก๊าซดิบก่อน Blower ใช้ตรวจแรงดัน/สภาวะดูดของ Header ควรพิจารณาตำแหน่ง Tap, impulse line และ pressure range',
  'FT-101':'อยู่หลัง Blower ใช้ตรวจอัตราการไหลก๊าซที่ผ่านชุดจ่าย ควรพิจารณา flow profile, straight-run, meter technology และ compensation',
  'TT-101':'อยู่หลัง Cooler เพื่อประเมินสภาวะก๊าซก่อนเครื่องยนต์ ควรประเมินร่วมกับ Dew Point ไม่ใช่อุณหภูมิเพียงอย่างเดียว',
  'LT-101':'ติดตามระดับคอนเดนเสทใน V-102 ควรพิจารณา level technology, sealed connection และ high-level handling',
  'TT-201':'ติดตามอุณหภูมิน้ำหล่อเย็นเครื่องยนต์ ค่าจริงต้องเทียบกับ OEM operating limit',
  'CV-101':'ตำแหน่งวาล์วบนแบบจำลองสัมพันธ์กับสัดส่วนก๊าซที่แบ่งไป Flare โดยไม่มี actuator model หรือ PID control loop จริง'
};
function formatEngineeringNumber(value,decimals=0){
  return Number(value).toLocaleString('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
}
function setEngineeringText(id,value){
  const node=$(id);if(node)node.textContent=String(value);
}
function getEngineeringSnapshot(){
  const read=id=>Number($(id)?.value??0);
  const flow=read('flowInput'),methane=read('methaneInput'),pressure=read('pressureInput');
  const efficiency=read('efficiencyInput'),flareShare=read('flareInput'),auxiliary=read('auxPowerInput');
  const gasTemperature=read('gasTempInput'),condensate=read('condensateInput'),coolant=read('coolantTempInput');
  const engineGas=flow*(1-flareShare/100),flareGas=flow*flareShare/100;
  const methaneGas=engineGas*methane/100,fuelInput=methaneGas*9.94;
  const gross=fuelInput*efficiency/100,net=Math.max(0,gross-auxiliary);
  const engineRunning=engineControlState==='running';
  const actualGross=engineRunning?gross:0;
  const actualNet=engineRunning?Math.max(0,actualGross-auxiliary):0;
  const actualEngineGas=engineRunning?engineGas:0;
  // Training assumption: collected gas is routed to the flare while the engine is stopped.
  const actualFlareGas=engineRunning?flareGas:flow;
  const actualPowerDeficit=engineRunning?Math.max(0,auxiliary-actualGross):0;
  return {flow,methane,pressure,efficiency,flareShare,auxiliary,gasTemperature,condensate,coolant,
    engineGas,flareGas,methaneGas,fuelInput,gross,net,engineRunning,actualGross,actualNet,
    actualEngineGas,actualFlareGas,actualPowerDeficit};
}

function engineeringLineFlow(line,s){
  if(line.flowKey==='total')return {value:s.flow,unit:'Nm³/h'};
  if(line.flowKey==='flare')return {value:s.flareGas,unit:'Nm³/h'};
  if(line.flowKey==='engine')return {value:s.engineGas,unit:'Nm³/h'};
  if(line.flowKey==='gross')return {value:s.gross,unit:'kWe'};
  return null;
}
function renderEngineeringLineList(){
  const s=getEngineeringSnapshot();
  ENGINEERING_LINES.forEach(line=>{
    const result=engineeringLineFlow(line,s);
    setEngineeringText('lineflow-'+line.tag,result?formatEngineeringNumber(result.value,1)+(result.unit==='kWe'?' kWe':' Nm³/h'):'TBD — rate not modelled');
  });
  renderLineSizing();
}
function renderLineSizing(){
  const select=$('lineSizingLine');
  if(!select)return;
  const line=ENGINEERING_LINES.find(item=>item.tag===select.value)||ENGINEERING_LINES[0];
  const s=getEngineeringSnapshot(),flow=engineeringLineFlow(line,s);
  const gauge=Number($('lineSizingPressure')?.value);
  const tempC=Number($('lineSizingTemperature')?.value);
  const diameterMm=Number($('lineSizingID')?.value);
  const target=Number($('lineSizingTarget')?.value);
  const absolutePressure=101.325+gauge;
  const temperatureK=tempC+273.15;
  const valid=!!flow&&Number.isFinite(gauge)&&Number.isFinite(tempC)&&Number.isFinite(diameterMm)&&Number.isFinite(target)&&absolutePressure>0&&temperatureK>0&&diameterMm>0&&target>0;
  setEngineeringText('lineSizingStandardFlow',flow?formatEngineeringNumber(flow.value,1):'—');
  setEngineeringText('lineSizingFlowSource',flow?'Flow source: '+line.tag+' · '+formatEngineeringNumber(flow.value,1)+' '+flow.unit+' · Simulator mapping':'Selected line has no model gas-flow value.');
  if(!valid){
    setEngineeringText('lineSizingActualFlow','—');
    setEngineeringText('lineSizingVelocity','—');
    setEngineeringText('lineSizingRequiredID','—');
    setEngineeringText('lineSizingStatus','กรอกค่าความดัน อุณหภูมิ เส้นผ่านศูนย์กลาง และ Target ให้ถูกต้อง');
    if($('lineSizingStatus'))$('lineSizingStatus').dataset.severity='warning';
    return;
  }
  const actualFlow=flow.value*(temperatureK/273.15)*(101.325/absolutePressure);
  const area=Math.PI*Math.pow(diameterMm/1000,2)/4;
  const velocity=(actualFlow/3600)/area;
  const requiredId=Math.sqrt(4*(actualFlow/3600)/(Math.PI*target))*1000;
  setEngineeringText('lineSizingActualFlow',formatEngineeringNumber(actualFlow,1));
  setEngineeringText('lineSizingVelocity',formatEngineeringNumber(velocity,2));
  setEngineeringText('lineSizingRequiredID',formatEngineeringNumber(requiredId,1));
  const meets=velocity<=target;
  setEngineeringText('lineSizingStatus',meets?'ความเร็วไม่เกินค่าเป้าหมายที่ผู้ใช้กำหนด':'ความเร็วสูงกว่า Target ที่ตั้งไว้ — ทดลองเพิ่ม Dᵢ');
  if($('lineSizingStatus'))$('lineSizingStatus').dataset.severity=meets?'ok':'warning';
}
function renderEquipmentDatasheet(){
  const selector=$('datasheetEquipment');
  if(!selector)return;
  const key=selector.value||'blower',data=EQUIPMENT_DATASHEETS[key],asset=PID_ASSETS[key];
  if(!data||!asset)return;
  const s=getEngineeringSnapshot();
  setEngineeringText('datasheetCategory',asset.type);
  setEngineeringText('datasheetTag',asset.tag);
  setEngineeringText('datasheetName',asset.name);
  setEngineeringText('datasheetPurpose',asset.service);
  setEngineeringText('datasheetModelValues',data.model(s));
  $('datasheetRequired').innerHTML=data.required.map(item=>'<li>'+item+'</li>').join('');
  $('datasheetVendor').innerHTML=data.vendor.map(item=>'<li>'+item+'</li>').join('');
  setEngineeringText('datasheetStatus','MODEL / DESIGN TBD');
}

function renderEngineeringLiveData(){
  const s=getEngineeringSnapshot();
  const values={
    pidPT101Value:formatEngineeringNumber(s.pressure,1)+' kPa',
    pidFT101Value:formatEngineeringNumber(s.flow)+' Nm³/h',
    pidTT101Value:formatEngineeringNumber(s.gasTemperature,1)+' °C',
    pidLT101Value:formatEngineeringNumber(s.condensate)+' %',
    pidTT201Value:formatEngineeringNumber(s.coolant,1)+' °C',
    pidCV101Value:formatEngineeringNumber(s.flareShare*2)+' %',
    pidTotalGas:formatEngineeringNumber(s.flow),
    pidEngineGas:formatEngineeringNumber(s.engineGas),
    pidFlareGas:formatEngineeringNumber(s.flareGas),
    pidEngineStateCard:engineControlState.toUpperCase(),
    pidEngineState:engineControlState.toUpperCase(),
    pidAlarmState:currentAlarmCount+' ALARMS',
    balanceTotalGas:formatEngineeringNumber(s.flow),
    balanceEngineGas:formatEngineeringNumber(s.engineGas),
    balanceFlareGas:formatEngineeringNumber(s.flareGas),
    balanceMethaneGas:formatEngineeringNumber(s.methaneGas),
    balanceFuelInput:formatEngineeringNumber(s.fuelInput),
    balanceGross:formatEngineeringNumber(s.gross),
    balanceAux:formatEngineeringNumber(s.auxiliary),
    balanceNet:formatEngineeringNumber(s.net),
    balanceActualEngineGas:formatEngineeringNumber(s.actualEngineGas),
    balanceActualFlareGas:formatEngineeringNumber(s.actualFlareGas),
    balanceActualGross:formatEngineeringNumber(s.actualGross),
    balanceActualNet:formatEngineeringNumber(s.actualNet),
    envelopePT101:formatEngineeringNumber(s.pressure,1)+' kPa',
    envelopeFT101:formatEngineeringNumber(s.flow)+' Nm³/h',
    envelopeTT101:formatEngineeringNumber(s.gasTemperature,1)+' °C',
    envelopeLT101:formatEngineeringNumber(s.condensate)+' %',
    envelopeTT201:formatEngineeringNumber(s.coolant,1)+' °C',
    envelopeCH4:formatEngineeringNumber(s.methane)+' %'
  };
  Object.entries(values).forEach(([id,value])=>setEngineeringText(id,value));
  const engineState=$('engineeringSystemStatus');
  if(engineState){engineState.textContent=engineControlState.toUpperCase();engineState.dataset.state=engineControlState;}
  const eq={
    balanceGasEquation:s.flow.toFixed(0)+' = '+s.engineGas.toFixed(1)+' + '+s.flareGas.toFixed(1)+' Nm³/h',
    balanceFuelEquation:'Fuel Input = '+s.methaneGas.toFixed(1)+' × 9.94 = '+s.fuelInput.toFixed(1)+' kWth',
    balancePowerEquation:'Potential Gross = '+s.gross.toFixed(1)+' kWe · Potential Net = '+s.net.toFixed(1)+' kWe',
    balanceAccounting:s.gross.toFixed(1)+' = '+Math.min(s.auxiliary,s.gross).toFixed(1)+' + '+s.net.toFixed(1)+' kWe'
  };
  Object.entries(eq).forEach(([id,value])=>setEngineeringText(id,value));
  const actualPowerMessage=!s.engineRunning
    ?'เครื่องยนต์ STOPPED · Actual Generation และ Net Export เป็น 0 kW ในแบบจำลอง ส่วน Potential ยังแสดงจากค่าก๊าซที่ตั้งไว้'
    :s.actualPowerDeficit>0
      ?'เครื่องยนต์ RUNNING · โหลดช่วยเดินเครื่องสูงกว่ากำลังผลิตจริง '+formatEngineeringNumber(s.actualPowerDeficit)+' kW จึงไม่มีไฟฟ้าสุทธิส่งออก'
      :'เครื่องยนต์ RUNNING · Actual Generation = '+formatEngineeringNumber(s.actualGross)+' kW และ Actual Net Export = '+formatEngineeringNumber(s.actualNet)+' kW';
  setEngineeringText('actualPowerOutput',formatEngineeringNumber(s.actualGross));
  setEngineeringText('actualNetPowerOutput',formatEngineeringNumber(s.actualNet));
  setEngineeringText('actualPowerNote',actualPowerMessage);
  setEngineeringText('actualPowerBalanceNote',actualPowerMessage);
  instruments.forEach(ins=>{
    const bubble=document.querySelector('[data-pid-instrument="'+ins.tag+'"]');
    if(bubble&&ins.alarm)bubble.dataset.severity=ins.alarm.severity;
  });
  renderEngineeringLineList();
  renderEquipmentDatasheet();
  const statusNode=$('pidEngineState');
  if(statusNode)statusNode.dataset.state=engineControlState;
}
function setEngineeringTab(tab){
  engineeringTab=tab;
  document.querySelectorAll('[data-engineering-tab]').forEach(button=>button.classList.toggle('active',button.dataset.engineeringTab===tab));
  document.querySelectorAll('.engineering-view').forEach(view=>view.classList.toggle('active',view.id==='engineering-view-'+tab));
  $('engineeringDesk')?.setAttribute('data-active-tab',tab);
  animateUiEntry($('engineering-view-'+tab));
}
function renderEngineeringSelection(selection){
  if(!selection)return;
  engineeringSelection=selection;
  const kind=selection.kind==='instrument'?'INSTRUMENT':'EQUIPMENT';
  setEngineeringText('pidInspectorKind',kind);
  if(selection.kind==='instrument'){
    const ins=instruments.find(item=>item.tag===selection.tag);
    if(!ins)return;
    setEngineeringText('pidInspectorTag',ins.tag);
    setEngineeringText('pidInspectorTitle',ins.title);
    setEngineeringText('pidInspectorDescription',ins.description);
    setEngineeringText('pidInspectorService',ins.purpose);
    setEngineeringText('pidInspectorCurrent',ins.valueText+' '+ins.unit+' · '+ins.alarm.label);
    setEngineeringText('pidInspectorRange','Normal (Model): '+ins.normal+' · Status: '+ins.alarm.severity.toUpperCase());
    setEngineeringText('pidInspectorNote',PID_INSTRUMENT_NOTES[ins.tag]||ins.action);
  }else{
    const data=PID_ASSETS[selection.key];
    const component=components.find(item=>item.id===data?.componentId);
    if(!data||!component)return;
    setEngineeringText('pidInspectorTag',data.tag);
    setEngineeringText('pidInspectorTitle',data.name);
    setEngineeringText('pidInspectorDescription',component.summary);
    setEngineeringText('pidInspectorService',data.service);
    setEngineeringText('pidInspectorCurrent',data.input+' → '+data.output);
    setEngineeringText('pidInspectorRange','Model parts: '+component.parts.length+' · '+data.type);
    setEngineeringText('pidInspectorNote',data.note+' · Design datasheet: TBD');
  }
}
function selectEngineeringAsset(key){
  if(!PID_ASSETS[key])return;
  renderEngineeringSelection({kind:'equipment',key});
  if(engineeringTab!=='pid')setEngineeringTab('pid');
}
function selectEngineeringInstrument(tag){
  if(!instruments.some(ins=>ins.tag===tag))return;
  renderEngineeringSelection({kind:'instrument',tag});
  if(engineeringTab!=='pid')setEngineeringTab('pid');
}
function openEngineeringSelectionIn3D(){
  const selection=engineeringSelection||{kind:'equipment',key:'landfill'};
  closeEngineeringDesk();
  if(selection.kind==='instrument'){
    const ins=instruments.find(item=>item.tag===selection.tag);
    if(ins)selectInstrument(ins);
  }else{
    const data=PID_ASSETS[selection.key];
    const component=components.find(item=>item.id===data?.componentId);
    if(component)selectComponent(component);
  }
}
function openEngineeringDesk(){
  if(!engineeringDeskOpen)inspectorOpenBeforeEngineering=inspectorOpen;
  setInspectorOpen(false);
  if(exploded)exitExploded(true);
  if(walkMode)exitWalkMode();
  stopProcessTour(false);
  engineeringDeskOpen=true;
  $('engineeringDesk')?.classList.remove('hidden');
  animateUiEntry($('engineeringDesk'));
  document.querySelector('[data-action="engineering"]')?.classList.add('active');
  if(!engineeringSelection)selectEngineeringAsset('landfill');
  setEngineeringTab('pid');
  renderEngineeringLiveData();
  requestAnimationFrame(()=>resize());
}
function closeEngineeringDesk(){
  const restoreInspector=inspectorOpenBeforeEngineering;
  inspectorOpenBeforeEngineering=false;
  engineeringDeskOpen=false;
  $('engineeringDesk')?.classList.add('hidden');
  document.querySelector('[data-action="engineering"]')?.classList.remove('active');
  requestAnimationFrame(()=>resize());
  if(restoreInspector)setInspectorOpen(true,{focus:true});
}
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&engineeringDeskOpen){closeEngineeringDesk();return;}
  if(event.key==='Escape'&&inspectorOpen){event.preventDefault();setInspectorOpen(false,{restoreFocus:true});return;}
  if(!engineeringDeskOpen||(event.key!=='Enter'&&event.key!==' '))return;
  const instrumentNode=event.target.closest('#pidSvg [data-pid-instrument]');
  if(instrumentNode){event.preventDefault();selectEngineeringInstrument(instrumentNode.dataset.pidInstrument);return;}
  const assetNode=event.target.closest('#pidSvg [data-pid-asset]');
  if(assetNode){event.preventDefault();selectEngineeringAsset(assetNode.dataset.pidAsset);}
});


function renderComponentList(){
  $('componentList').innerHTML=components.map((c,i)=>
    '<button class="component-item" data-component="'+c.id+'"><span class="component-number">'+String(i+1).padStart(2,'0')+'</span><span>'+c.title+'</span><i>↗</i></button>'
  ).join('');
  $('guideList').innerHTML=components.map((c,i)=>
    '<button class="guide-item" data-guide="'+c.id+'"><span>'+String(i+1).padStart(2,'0')+'</span><div><b>'+c.title+'</b><small>'+c.tag+'</small></div><i>→</i></button>'
  ).join('');
}
renderComponentList();

function updateMetrics(){
  const flow=Number($('flowInput').value);
  const methane=Number($('methaneInput').value);
  const pressure=Number($('pressureInput').value);
  const efficiency=Number($('efficiencyInput').value);
  const flareShare=Number($('flareInput').value);
  const auxiliaryPower=Number($('auxPowerInput').value);
  const gasTemperature=Number($('gasTempInput').value);
  const condensateLevel=Number($('condensateInput').value);
  const coolantTemperature=Number($('coolantTempInput').value);
  const engineGas=flow*(1-flareShare/100);
  const flareGas=flow*flareShare/100;
  const fuelEnergy=engineGas*(methane/100)*9.94;
  const power=fuelEnergy*(efficiency/100);
  const netPower=Math.max(0,power-auxiliaryPower);
  const engineRunning=engineControlState==='running';
  const actualGross=engineRunning?power:0;
  const actualNet=engineRunning?Math.max(0,actualGross-auxiliaryPower):0;
  const actualEngineGas=engineRunning?engineGas:0;
  const actualFlareGas=engineRunning?flareGas:flow;
  const unconvertedEnergy=Math.max(0,fuelEnergy-power);
  const auxiliaryUsed=Math.min(auxiliaryPower,power);
  const powerDeficit=Math.max(0,auxiliaryPower-power);
  const netShare=power>0?netPower/power*100:0;
  const auxiliaryShare=power>0?auxiliaryUsed/power*100:0;
  $('flowValue').textContent=flow.toLocaleString('en-US');
  $('methaneValue').textContent=methane;
  $('pressureValue').textContent=pressure.toFixed(1);
  $('efficiencyValue').textContent=efficiency;
  $('flareValue').textContent=flareShare;
  $('auxPowerValue').textContent=auxiliaryPower;
  $('gasTempValue').textContent=gasTemperature.toFixed(1);
  $('condensateValue').textContent=condensateLevel;
  $('coolantTempValue').textContent=coolantTemperature.toFixed(1);
  $('flowNumber').value=flow;$('methaneNumber').value=methane;$('pressureNumber').value=pressure.toFixed(1);
  $('efficiencyNumber').value=efficiency;$('flareNumber').value=flareShare;$('auxPowerNumber').value=auxiliaryPower;
  $('gasTempNumber').value=gasTemperature.toFixed(1);$('condensateNumber').value=condensateLevel;$('coolantTempNumber').value=coolantTemperature.toFixed(1);
  $('fuelEnergyOutput').textContent=Math.round(fuelEnergy).toLocaleString('en-US');
  $('energyFuelLabel').textContent=Math.round(fuelEnergy).toLocaleString('en-US');
  $('conversionLossOutput').textContent=Math.round(unconvertedEnergy).toLocaleString('en-US');
  $('powerOutput').textContent=Math.round(power).toLocaleString('en-US');
  $('netPowerOutput').textContent=Math.round(netPower).toLocaleString('en-US');
  $('actualPowerOutput').textContent=Math.round(actualGross).toLocaleString('en-US');
  $('actualNetPowerOutput').textContent=Math.round(actualNet).toLocaleString('en-US');
  $('auxPowerOutput').textContent=Math.round(auxiliaryPower).toLocaleString('en-US');
  $('energyGrossPowerLabel').textContent=Math.round(power).toLocaleString('en-US');
  $('energyEfficiencyLabel').textContent=efficiency+'%';
  $('energyUnconvertedLabel').textContent=(100-efficiency)+'%';
  $('energyNetShare').textContent=netShare.toFixed(1)+'%';
  $('energyAuxShare').textContent=auxiliaryShare.toFixed(1)+'%';
  $('energyGrossSegment').style.width=efficiency+'%';
  $('energyOtherSegment').style.width=(100-efficiency)+'%';
  $('energyNetSegment').style.width=netShare+'%';
  $('energyAuxSegment').style.width=auxiliaryShare+'%';
  $('energyBalanceNote').textContent=powerDeficit>0
    ? 'โหลดไฟฟ้าช่วยเดินเครื่องสูงกว่ากำลังผลิตรวม '+Math.round(powerDeficit).toLocaleString('en-US')+' kW จึงไม่มีกำลังไฟฟ้าสุทธิจ่ายออก'
    : 'สมดุลไฟฟ้า: Gross '+Math.round(power).toLocaleString('en-US')+' = ใช้ภายใน '+Math.round(auxiliaryUsed).toLocaleString('en-US')+' + จ่ายสุทธิ '+Math.round(netPower).toLocaleString('en-US')+' kW';
  $('engineGasOutput').textContent=Math.round(engineGas).toLocaleString('en-US');
  $('flareGasOutput').textContent=Math.round(flareGas).toLocaleString('en-US');
  particles.forEach((p,i)=>{
    if(i<41){p.speed=.045*Math.max(.35,flow/250)*(.75+pressure/18);p.mesh.visible=true;}
    else if(i<49){p.speed=.035*Math.max(.15,actualFlareGas/13);p.mesh.visible=actualFlareGas>.1;}
    else if(i<59){p.speed=.055*Math.max(.2,actualGross/465);p.mesh.visible=actualGross>1;}
    else{p.speed=.02;p.mesh.visible=true;}
  });
  const flareUnit=components.find(c=>c.id==='flare');
  if(flareUnit?.flame){flareUnit.flame.visible=actualFlareGas>.1;flareUnit.flameInner.visible=actualFlareGas>.1;}
  updateInstrumentationReadings({flow,methane,pressure,efficiency,flareShare,auxiliaryPower,engineGas:actualEngineGas,flareGas:actualFlareGas,gasTemperature,condensateLevel,coolantTemperature,engineRunning});
  renderEngineeringLiveData();
  if(selected)updateComponentPanel(selected);
  $('processLabel').textContent='Gross '+Math.round(power).toLocaleString('en-US')+' / Net '+Math.round(netPower).toLocaleString('en-US')+' kW · ก๊าซ '+Math.round(flow)+' Nm³/h';
}
function bindInput(id,min,max,step){
  const slider=$(id+'Input'),number=$(id+'Number');
  const apply=(value)=>{
    const n=Math.min(max,Math.max(min,Number(value)));
    const scaled=step<1?Number(n.toFixed(1)):Math.round(n/step)*step;
    slider.value=scaled;number.value=scaled;updateMetrics();
  };
  slider.addEventListener('input',()=>apply(slider.value));
  number.addEventListener('change',()=>apply(number.value));
}
bindInput('flow',50,1200,10);
bindInput('methane',30,70,1);
bindInput('pressure',1,15,.1);
bindInput('efficiency',25,45,1);
bindInput('flare',0,50,1);
bindInput('auxPower',0,150,1);
bindInput('gasTemp',10,45,.5);
bindInput('condensate',0,100,1);
bindInput('coolantTemp',70,110,.5);
function resetSimulation(){
  $('flowInput').value=250;$('methaneInput').value=52;$('pressureInput').value=4.5;$('efficiencyInput').value=38;$('flareInput').value=5;$('auxPowerInput').value=35;
  $('gasTempInput').value=25;$('condensateInput').value=34;$('coolantTempInput').value=88;
  updateMetrics();
}

function updateComponentPanel(c){
  selected=c;
  $('detailTag').textContent=c?c.tag:'SYSTEM OVERVIEW';
  $('detailTitle').textContent=c?c.title:'ภาพรวมระบบ';
  $('detailSummary').textContent=c?c.summary:'เลือกเครื่องจักรจากรายการ หรือคลิกอุปกรณ์ในโมเดลเพื่ออ่านคำอธิบาย';
  $('detailFunction').textContent=c?c.fn:'ก๊าซจากหลุมฝังกลบจะถูกรวบรวม ปรับปรุงคุณภาพ และนำไปใช้กับเครื่องยนต์ก๊าซเพื่อผลิตกระแสไฟฟ้า';
  $('detailEquipment').innerHTML=c?c.parts.map(p=>'<li>'+p.title+'</li>').join(''):'<li>ระบบรวบรวมก๊าซ</li><li>ระบบปรับปรุงคุณภาพก๊าซ</li><li>ระบบผลิตและส่งจ่ายไฟฟ้า</li>';
  $('panelIndex').textContent=c?String(components.indexOf(c)+1).padStart(2,'0')+' / 07':'00 / 07';
  document.querySelectorAll('.component-item').forEach(b=>b.classList.toggle('active',!!c&&b.dataset.component===c.id));
  const flow=Number($('flowInput').value),methane=Number($('methaneInput').value),pressure=Number($('pressureInput').value),eff=Number($('efficiencyInput').value),flare=Number($('flareInput').value),auxiliaryPower=Number($('auxPowerInput').value);
  const engineGas=flow*(1-flare/100),flareGas=flow*flare/100,power=engineGas*methane/100*9.94*eff/100,netPower=Math.max(0,power-auxiliaryPower);
  let a='—',b='—',la='ค่าจำลอง',lb='ค่าจำลอง',ua='—',ub='—';
  if(c){
    if(c.id==='landfill'){a=flow.toFixed(0);b=methane.toFixed(0);la='อัตราการไหล';lb='มีเทน';ua='Nm³/h';ub='%';}
    if(c.id==='pipe'||c.id==='blower'){a=flow.toFixed(0);b=pressure.toFixed(1);la='อัตราการไหล';lb='ความดัน';ua='Nm³/h';ub='kPa';}
    if(c.id==='treatment'){a=engineGas.toFixed(0);b='−10';la='ก๊าซหลังแยก';lb='จุดน้ำค้างตัวอย่าง';ua='Nm³/h';ub='°C';}
    if(c.id==='flare'){a=flareGas.toFixed(0);b='900';la='ก๊าซเข้า Flare';lb='อุณหภูมิเปลวไฟ';ua='Nm³/h';ub='°C';}
    if(c.id==='engine'){a=Math.round(power).toLocaleString('en-US');b=Math.round(netPower).toLocaleString('en-US');la='กำลังไฟฟ้ารวม';lb='กำลังไฟฟ้าสุทธิ';ua='kW';ub='kW';}
    if(c.id==='transformer'){a='0.4';b=Math.round(netPower).toLocaleString('en-US');la='แรงดันด้านออก';lb='กำลังสุทธิจำลอง';ua='kV*';ub='kW';}
  }
  $('detailMetric1').textContent=a;$('detailMetric2').textContent=b;
  $('detailMetric1Label').textContent=la;$('detailMetric2Label').textContent=lb;
  $('detailMetric1Unit').textContent=ua;$('detailMetric2Unit').textContent=ub;
}
function updatePartPanel(p){
  selectedPart=p;
  if(!p){$('partType').textContent='PART DETAIL';$('partTitle').textContent='เลือกชิ้นส่วน';$('partDescription').textContent='รายละเอียดชิ้นส่วนที่เลือกจะแสดงที่นี่';}
  else{$('partType').textContent=p.component.tag;$('partTitle').textContent=p.title;$('partDescription').textContent=p.description;}
  document.querySelectorAll('.part-item').forEach(b=>b.classList.toggle('active',!!p&&b.dataset.part===p.id));
  addSelectionHelper();
}
function renderParts(c){
  $('partList').innerHTML=c.parts.map((p,i)=>
    '<button class="part-item" data-part="'+p.id+'"><span>'+String(i+1).padStart(2,'0')+'</span><b>'+p.title+'</b><i>↗</i></button>'
  ).join('');
  $('partCount').textContent=c.parts.length+' PARTS';
  $('part-explorer').classList.remove('hidden');
  updatePartPanel(c.parts[0]||null);
}
function focusComponent(c){
  if(!c)return;
  if(storyEmbedMode){
    beginStoryCameraMove(c.id);
    return;
  }
  c.group.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(c.group);
  const sphere=bounds.getBoundingSphere(new THREE.Sphere());
  const target=sphere.center.clone();
  const radius=Math.max(1.6,sphere.radius);
  const distance=radius/Math.sin(THREE.MathUtils.degToRad(camera.fov*.5))*.72;
  const viewDirection=new THREE.Vector3(1,.68,1.22).normalize();
  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(viewDirection,distance);
  controls.minDistance=Math.max(2,radius*.72);
  controls.maxDistance=Math.max(70,radius*10);
  controls.update();
}
function applyStoryAutoRotate(){
  if(!storyEmbedMode)return;
  const active=storyAutoRotatePreference&&storyMotionAllowed&&document.visibilityState==='visible'&&!storyCameraTransition&&storyAutoRotateInteractionReady;
  controls.autoRotate=active;
  controls.autoRotateSpeed=.48;
  document.documentElement.dataset.storyAutoRotate=active?'on':'off';
}
let storyAutoRotateInteractionReady=true;
function setStoryAutoRotate(enabled){
  if(!storyEmbedMode)return;
  storyAutoRotateInteractionReady=!!enabled;
  applyStoryAutoRotate();
}
function setStoryAutoRotatePreference(enabled){
  if(!storyEmbedMode)return;
  storyAutoRotatePreference=!!enabled;
  if(storyAutoRotatePreference)storyAutoRotateInteractionReady=true;
  else storyAutoRotateInteractionReady=false;
  clearStoryAutoRotateTimer();
  applyStoryAutoRotate();
}
function clearBuilderRouteHighlights(){
  builderRouteHelpers.forEach(helper=>{scene.remove(helper);helper.geometry?.dispose();helper.material?.dispose();});
  builderRouteHelpers=[];
}
function setBuilderRouteHighlights(mainIds=[],branchIds=[]){
  clearBuilderRouteHighlights();
  const allowed=new Set(['landfill','pipe','blower','treatment','flare','engine','transformer']);
  const add=(ids,color)=>{
    ids.filter(id=>allowed.has(id)).forEach(id=>{
      const component=components.find(item=>item.id===id);
      if(!component)return;
      component.group.updateMatrixWorld(true);
      const helper=new THREE.BoxHelper(component.group,new THREE.Color(color));
      helper.material.depthTest=false;helper.material.transparent=true;helper.material.opacity=.88;helper.renderOrder=12;
      scene.add(helper);builderRouteHelpers.push(helper);
    });
  };
  add(mainIds,'#5f8468');add(branchIds,'#bc8750');
  document.documentElement.dataset.builderRoute=[...mainIds,...branchIds].join(',');
}
function updateBuilderRouteHighlights(){builderRouteHelpers.forEach(helper=>helper.update());}
function setStoryCameraTransition(move){
  if(storyCameraTransition?.fallbackTimer!==undefined)window.clearTimeout(storyCameraTransition.fallbackTimer);
  storyCameraTransition=move;
  document.documentElement.dataset.storyCameraState='moving';
  // Keep the embedded preview recoverable if a backgrounded/throttled tab pauses RAF.
  move.fallbackTimer=window.setTimeout(()=>finishStoryCameraTransition(move),Math.max(3500,move.duration*2000));
}
function finishStoryCameraTransition(move){
  if(!move||storyCameraTransition!==move)return;
  if(move.fallbackTimer!==undefined)window.clearTimeout(move.fallbackTimer);
  camera.position.copy(move.toPosition);
  controls.target.copy(move.toTarget);
  controls.minDistance=move.minDistance;
  controls.maxDistance=move.maxDistance;
  controls.enabled=true;
  storyCameraTransition=null;
  document.documentElement.dataset.storyCameraState='idle';
  setStoryAutoRotate(true);
}
function beginStoryOverviewMove(){
  if(!storyEmbedMode)return;
  clearStoryAutoRotateTimer();setStoryAutoRotate(false);
  const restoreMinDistance=storyCameraTransition?.minDistance??controls.minDistance;
  const restoreMaxDistance=storyCameraTransition?.maxDistance??controls.maxDistance;
  const move={
    elapsed:0,duration:1.15,fromPosition:camera.position.clone(),toPosition:new THREE.Vector3(68,50,-82),
    fromTarget:controls.target.clone(),toTarget:new THREE.Vector3(-11,.65,0),
    minDistance:restoreMinDistance,maxDistance:restoreMaxDistance
  };
  controls.enabled=false;
  setStoryCameraTransition(move);
}
function clearStoryAutoRotateTimer(){
  if(storyAutoRotateTimer!==null){window.clearTimeout(storyAutoRotateTimer);storyAutoRotateTimer=null;}
}
function scheduleStoryAutoRotateResume(delay=1900){
  if(!storyEmbedMode||!storyMotionAllowed)return;
  clearStoryAutoRotateTimer();
  storyAutoRotateTimer=window.setTimeout(()=>{
    storyAutoRotateTimer=null;
    if(!storyCameraTransition&&document.visibilityState==='visible')setStoryAutoRotate(true);
  },delay);
}
function beginStoryCameraMove(id){
  if(!document.documentElement.classList.contains('embed-mode'))return;
  const component=components.find(item=>item.id===id);
  if(!component)return;
  document.documentElement.dataset.storyTarget=id;
  clearStoryAutoRotateTimer();
  setStoryAutoRotate(false);
  if(walkMode)exitWalkMode();
  if(exploded)exitExploded();
  if(processTour)stopProcessTour(false);
  component.group.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(component.group);
  const sphere=bounds.getBoundingSphere(new THREE.Sphere());
  const target=sphere.center.clone();
  const radius=Math.max(1.6,sphere.radius);
  const direction=new THREE.Vector3(.92,.48,-1.28).normalize();
  const distance=Math.max(8.5,radius/Math.sin(THREE.MathUtils.degToRad(camera.fov*.5))*.9);
  const restoreMinDistance=storyCameraTransition?.minDistance??controls.minDistance;
  const restoreMaxDistance=storyCameraTransition?.maxDistance??controls.maxDistance;
  const move={
    elapsed:0,duration:1.25,
    fromPosition:camera.position.clone(),toPosition:target.clone().addScaledVector(direction,distance),
    fromTarget:controls.target.clone(),toTarget:target,
    minDistance:restoreMinDistance,maxDistance:restoreMaxDistance
  };
  controls.enabled=false;
  controls.minDistance=Math.max(2,radius*.72);
  controls.maxDistance=Math.max(70,radius*10);
  setStoryCameraTransition(move);
}
function updateStoryCameraTransition(dt){
  const move=storyCameraTransition;if(!move)return;
  move.elapsed+=dt;
  const raw=Math.min(1,move.elapsed/move.duration);
  const eased=raw*raw*(3-2*raw);
  camera.position.lerpVectors(move.fromPosition,move.toPosition,eased);
  controls.target.lerpVectors(move.fromTarget,move.toTarget,eased);
  camera.lookAt(controls.target);
  if(raw>=1)finishStoryCameraTransition(move);
}
function focusPart(p){
  if(!p)return;
  const target=p.group.getWorldPosition(new THREE.Vector3());
  controls.target.copy(target);
  camera.position.copy(target.clone().add(v(3.8,2.8,4.8)));
  controls.update();
}
function selectComponent(c){
  stopProcessTour(false);
  clearInstrumentHelper();selectedInstrument=null;
  if(exploded)exitExploded();
  updateComponentPanel(c);
  if(storyEmbedMode){
    window.parent.postMessage({type:'lfg-story-selection',id:c.id,title:c.title,tag:c.tag},window.location.origin);
    focusComponent(c);
    $('sceneStatus').textContent='SELECTED: '+c.id.toUpperCase();
    return;
  }
  if(!walkMode)focusComponent(c);
  setTab('components');setInspectorOpen(true);
  $('sceneStatus').textContent='SELECTED: '+c.id.toUpperCase();
}
function trackFadeRoot(root,skipRoot=null){
  const visit=node=>{
    if(!node||node===skipRoot)return;
    if(node.isMesh&&!node.userData.sceneFadeTracked){
      const originalMaterial=node.material;
      const sourceMaterials=Array.isArray(originalMaterial)?originalMaterial:[originalMaterial];
      const copies=sourceMaterials.map(source=>{
        const clone=source.clone();
        const baseOpacity=source.opacity??1;
        clone.transparent=true;clone.depthWrite=source.depthWrite;clone.opacity=baseOpacity*(1-sceneFadeProgress);
        return {clone,baseOpacity,baseDepthWrite:source.depthWrite};
      });
      node.material=Array.isArray(originalMaterial)?copies.map(entry=>entry.clone):copies[0].clone;
      sceneFadeTargets.push({node,originalMaterial,copies,castShadow:node.castShadow,receiveShadow:node.receiveShadow});
      node.userData.sceneFadeTracked=true;
      node.castShadow=false;node.receiveShadow=false;
    }
    node.children?.forEach(visit);
  };
  visit(root);
}
function captureExplodedScene(){
  sceneFadeTargets=[];sceneFadeLabels=[];
  trackFadeRoot(env);
  trackFadeRoot(flowGroup);
  trackFadeRoot(plant,selected?.group||null);
  npcActors.forEach(actor=>trackFadeRoot(actor.root));
  if(playerAvatar?.root)trackFadeRoot(playerAvatar.root);
  labelObjects.forEach(obj=>{
    const element=obj.element;
    sceneFadeLabels.push({element,opacity:element.style.opacity,transition:element.style.transition,baseOpacity:element.style.opacity===''?1:Number(element.style.opacity)});
  });
}
function applySceneFade(progress){
  sceneFadeProgress=THREE.MathUtils.clamp(progress,0,1);
  sceneFadeTargets.forEach(entry=>entry.copies.forEach(material=>{
    material.clone.opacity=material.baseOpacity*(1-sceneFadeProgress);
    material.clone.depthWrite=sceneFadeProgress<.002?material.baseDepthWrite:false;
  }));
  sceneFadeLabels.forEach(entry=>{
    entry.element.style.transition='none';
    entry.element.style.opacity=String(entry.baseOpacity*(1-sceneFadeProgress));
  });
}
function restoreSceneFade(){
  sceneFadeTargets.forEach(entry=>{
    entry.node.material=entry.originalMaterial;
    entry.node.castShadow=entry.castShadow;entry.node.receiveShadow=entry.receiveShadow;
    delete entry.node.userData.sceneFadeTracked;
    entry.copies.forEach(material=>material.clone.dispose());
  });
  sceneFadeLabels.forEach(entry=>{
    entry.element.style.opacity=entry.opacity;
    entry.element.style.transition=entry.transition;
  });
  sceneFadeTargets=[];sceneFadeLabels=[];sceneFadeProgress=0;sceneFadeTransition=null;
}
function beginSceneFade(target,duration=.95){
  if(target>0&&!sceneFadeTargets.length){captureExplodedScene();applySceneFade(0);}
  if(!sceneFadeTargets.length)return;
  sceneFadeTransition={from:sceneFadeProgress,to:target,elapsed:0,duration};
}
function updateSceneFade(dt){
  if(!sceneFadeTransition)return;
  const transition=sceneFadeTransition;
  transition.elapsed+=dt;
  const raw=Math.min(1,transition.elapsed/transition.duration);
  const eased=raw*raw*(3-2*raw);
  applySceneFade(THREE.MathUtils.lerp(transition.from,transition.to,eased));
  if(raw>=1){
    sceneFadeTransition=null;
    if(transition.to===0)restoreSceneFade();
  }
}
function restoreSceneFadeImmediately(){
  if(sceneFadeTargets.length)restoreSceneFade();
  else{sceneFadeProgress=0;sceneFadeTransition=null;}
}
function navigateExplodedComponent(direction){
  if(!exploded||!selected)return;
  const index=components.indexOf(selected);
  const next=components[(index+direction+components.length)%components.length];
  exitExploded(true);
  enterExploded(next);
}

function enterExploded(c){
  stopProcessTour(false);
  c=c||selected||components[0];
  if(!c)return;
  if(exploded)exitExploded(true);
  else if(sceneFadeTargets.length)restoreSceneFadeImmediately();
  selected=c;exploded=true;
  components.forEach(item=>{item.group.visible=true;});
  flowGroup.visible=true;
  beginSceneFade(1,1.05);
  const workspace=document.querySelector('.workspace');
  workspace?.classList.add('exploded-mode');
  if(partExplorerNode)host.closest('.viewport')?.appendChild(partExplorerNode);
  partExplorerNode?.classList.add('horizontal-explorer');
  $('exploded-hint').classList.remove('hidden');
  $('explodeButton').textContent='กลับสู่ภาพรวมอุปกรณ์';
  $('exploded-hint').querySelector('b').textContent='EXPLODED VIEW · '+c.title;
  const currentIndex=components.indexOf(c)+1;
  $('explodedIndex').textContent=String(currentIndex).padStart(2,'0')+' / '+String(components.length).padStart(2,'0');
  renderParts(c);
  setExplodedPartTargets(c,1.08);
  c.parts.forEach(p=>p.group.position.copy(p.originalPosition));
  focusComponent(c);updateComponentPanel(c);
  $('sceneStatus').textContent='EXPLODED: '+c.id.toUpperCase();
  setTab('components');
  requestAnimationFrame(resize);
}
function exitExploded(instantFade=false){
  if(!exploded&&!sceneFadeTargets.length)return;
  exploded=false;selectedPart=null;
  if(instantFade)restoreSceneFadeImmediately();
  else if(sceneFadeTargets.length)beginSceneFade(0,.72);
  components.forEach(c=>{
    c.group.visible=true;
    c.parts.forEach(p=>{
      p.targetPosition=p.originalPosition.clone();
      p.group.userData.targetQuaternion=p.originalQuaternion.clone();
    });
  });
  flowGroup.visible=true;
  $('exploded-hint').classList.add('hidden');
  partExplorerNode?.classList.remove('horizontal-explorer');
  partExplorerNode?.classList.add('hidden');
  if(partExplorerHome&&partExplorerNode)partExplorerHome.insertBefore(partExplorerNode,partExplorerHomeNext);
  document.querySelector('.workspace')?.classList.remove('exploded-mode');
  controls.minDistance=7;controls.maxDistance=140;
  $('explodeButton').textContent='แยกชิ้นส่วนเพื่อสำรวจ';
  updatePartPanel(null);
  if(boxHelper){scene.remove(boxHelper);boxHelper=null;}
  $('sceneStatus').textContent='ASSEMBLED VIEW';
  requestAnimationFrame(resize);
}
function setLabels(on){
  labelsOn=on;
  labelObjects.forEach(o=>{
    const alwaysShow=instrumentTagObjects.includes(o);
    if(alwaysShow){
      o.visible=true;
      o.element.style.display='';
    }else{
      o.visible=on;
      o.element.style.display=on?'':'none';
    }
  });
  document.querySelectorAll('[data-action="labels"]').forEach(b=>b.classList.toggle('active',on));
}
function setView(which){
  if(which==='top'){camera.position.set(0,105,.1);controls.target.set(0,0,0);}
  else if(which==='side'){camera.position.set(0,32,105);controls.target.set(0,1,0);}
  else{camera.position.set(76,70,82);controls.target.set(0,.35,0);}
  controls.update();
}
function syncHallCutawayButton(){
  const button=document.querySelector('[data-action="wall-cutaway"]');
  if(!button)return;
  button.classList.toggle('active',hallCutawayActive);
  button.setAttribute('aria-pressed',String(hallCutawayActive));
  button.textContent=hallCutawayActive?'WALLS OFF':'CUTAWAY';
  button.disabled=walkMode||!!processTour;
}
function toggleHallCutaway(){
  if(storyEmbedMode||processTour)return;
  if(walkMode){
    $('sceneStatus').textContent='ออกจากโหมดเดินก่อนใช้ Cutaway';
    return;
  }
  hallCutawayActive=!hallCutawayActive;
  hallObstructionShell.visible=!hallCutawayActive;
  document.documentElement.dataset.hallCutaway=hallCutawayActive?'on':'off';
  syncHallCutawayButton();
  $('sceneStatus').textContent=hallCutawayActive?'CUTAWAY VIEW · WALLS HIDDEN':'FULL HALL VIEW · WALLS RESTORED';
}
const TOUR_GUIDES={
  waste:{
    machine:'รถบรรทุกขยะและลานรับขยะ',
    type:'WASTE RECEIVING / LANDFILL CELL',
    what:'จุดรับขยะเป็นบริเวณตรวจรับและเทขยะจากรถบรรทุก ก่อนนำไปกระจายและบดอัดในหลุมฝังกลบ',
    role:'รับขยะเข้าสู่พื้นที่อย่างเป็นระบบ จัดตำแหน่งเทขยะ และเตรียมมวลขยะสำหรับการฝังกลบ',
    input:'ขยะชุมชนที่รถเก็บขนรวบรวมมา',
    output:'ขยะที่เทลงลานและเตรียมกระจาย/บดอัดในหลุม',
    route:'รถเข้าประตู → ตรวจรับ/ชั่งน้ำหนัก → เทขยะ → รถดันขยะกระจายและบดอัด → คลุมทับเป็นชั้น',
    principle:'หลังฝังกลบ ขยะอินทรีย์ย่อยสลายภายใต้สภาวะออกซิเจนต่ำหรือไร้ออกซิเจน จึงค่อยเกิดก๊าซหลุมฝังกลบ',
    note:'ก๊าซมีเทนไม่ได้เกิดจากการเผาขยะในโมเดลนี้ แต่เกิดจากกระบวนการย่อยสลายทางชีวภาพภายในมวลขยะตามระยะเวลา'
  },
  landfill:{
    machine:'หลุมฝังกลบและระบบรวบรวมก๊าซ',
    type:'LANDFILL GAS COLLECTION',
    what:'ระบบรวบรวมก๊าซจากมวลขยะที่ย่อยสลายแบบไม่ใช้ออกซิเจน ประกอบด้วยชั้นคลุม บ่อก๊าซแนวดิ่ง และท่อ Header',
    role:'รวบรวมก๊าซชีวภาพดิบจากหลายตำแหน่งในหลุม ลดการรั่วไหล และนำก๊าซเข้าสู่ท่อส่งหลัก',
    input:'ขยะอินทรีย์ที่ย่อยสลายและเกิดก๊าซชีวภาพภายในหลุม',
    output:'ก๊าซหลุมฝังกลบดิบ (มีเทน/คาร์บอนไดออกไซด์และไอน้ำ) เข้าสู่ท่อ Header',
    route:'มวลขยะ → ช่องรับก๊าซในบ่อแนวดิ่ง → ท่อสาขา → ท่อ Header → ระบบท่อเมน',
    principle:'แรงดูดจาก Blower ช่วยดึงก๊าซผ่านบ่อรวบรวมและเครือข่ายท่อ โดยระบบจริงต้องควบคุมแรงดูดและการรั่วซึม',
    note:'หลุมจริงมีชั้นปูรองพื้น ระบบรวบรวมน้ำชะขยะ และชั้นคลุมตามแบบวิศวกรรม รายละเอียดในฉากนี้เป็นแบบจำลองเพื่อสาธิตหลักการ'
  },
  pipe:{
    machine:'ระบบท่อรวบรวมและควบคุมก๊าซ',
    type:'GAS HEADER / PIPE NETWORK',
    what:'เครือข่ายท่อ HDPE/เหล็กตามหน้าที่ของแต่ละช่วง ใช้ลำเลียงก๊าซจาก Header ไปยัง Blower และชุดปรับปรุงคุณภาพ',
    role:'กำหนดเส้นทางการไหล แยกส่วนด้วยวาล์ว รองรับน้ำหนักท่อ และจัดการคอนเดนเสทที่เกิดจากความชื้นในก๊าซ',
    input:'ก๊าซดิบจากท่อ Header ของหลุมฝังกลบ',
    output:'ก๊าซที่ส่งถึงทางดูดของ Blower พร้อมคอนเดนเสทที่รวบรวมแยกออก',
    route:'Header → ท่อเมน → วาล์วแยกส่วน → จุดดักคอนเดนเสท → Blower',
    principle:'แนวท่อควรมีจุดรองรับและความลาดเอียงที่เหมาะสม เพื่อไม่ให้ของเหลวค้างในท่อและไม่สร้างแรงที่หน้าแปลน',
    note:'ขนาดท่อ ความหนา ระยะ Support และความลาดเอียงในโมเดลเป็นค่าประกอบภาพ ไม่ใช่แบบก่อสร้างหรือแบบติดตั้งจริง'
  },
  blower:{
    machine:'เครื่องเป่าก๊าซ / Gas Booster',
    type:'GAS BOOSTER / BLOWER',
    what:'เครื่องจักรหมุนที่สร้างความดันต่าง เพื่อดูดก๊าซออกจากหลุมและส่งต่อไปยังชุดปรับปรุงคุณภาพ',
    role:'สร้างแรงดูดด้านต้นทางและแรงดันส่งด้านปลายทางให้เพียงพอต่อความต้านทานของท่อและอุปกรณ์',
    input:'ก๊าซหลุมฝังกลบจากท่อเมน',
    output:'ก๊าซที่มีแรงดัน/อัตราการไหลเหมาะสมสำหรับชุดปรับปรุงคุณภาพ',
    route:'มอเตอร์ → เพลาขับ/คัปปลิง → โรเตอร์ในตัวเรือน → ท่อจ่าย',
    principle:'มอเตอร์หมุนชุดโรเตอร์ภายในตัวเรือน ทำให้ก๊าซถูกดูดเข้าทาง Suction และถูกส่งออกทาง Discharge',
    note:'ต้องตรวจแรงดัน อุณหภูมิ การสั่นสะเทือน การรั่ว และอุปกรณ์ป้องกันตามชนิด Blower ที่เลือกใช้จริง'
  },
  treatment:{
    machine:'ชุดปรับปรุงคุณภาพก๊าซ',
    type:'GAS CONDITIONING / GAS CLEAN-UP',
    what:'ชุดอุปกรณ์แยกของเหลว กรองสิ่งปนเปื้อน และลดอุณหภูมิก๊าซ เพื่อเตรียมก๊าซให้เหมาะสมกับข้อกำหนดของเครื่องยนต์',
    role:'ลดหยดน้ำ ฝุ่น และสิ่งปนเปื้อนที่อาจทำให้เครื่องยนต์สึกหรอ เกิดการกัดกร่อน หรือเผาไหม้ผิดปกติ',
    input:'ก๊าซจาก Blower ซึ่งอาจมีไอน้ำ หยดน้ำ และสิ่งปนเปื้อน',
    output:'ก๊าซที่ผ่านการปรับสภาพ พร้อมคอนเดนเสทที่แยกออกไปยังถังรวบรวม',
    route:'Knockout Drum → Filter → Gas Cooler → ท่อจ่ายไปเครื่องยนต์',
    principle:'ลดความเร็วเพื่อแยกหยดน้ำ กรองฝุ่น และทำให้เย็นลงเพื่อควบแน่นความชื้นส่วนหนึ่ง ก่อนระบายของเหลวออก',
    note:'ชนิดและลำดับอุปกรณ์จริงต้องอิงคุณภาพก๊าซและข้อกำหนดผู้ผลิตเครื่องยนต์ โมเดลนี้เป็นชุดสาธิตแนวคิด'
  },
  flare:{
    machine:'ระบบเผาก๊าซส่วนเกิน / Flare',
    type:'SAFETY FLARE · BY-PASS SYSTEM',
    what:'ระบบเผาทำลายก๊าซส่วนเกินหรือก๊าซที่ไม่สามารถนำเข้าเครื่องยนต์ได้ในช่วงหยุดเครื่องหรือผิดปกติ',
    role:'เป็นทางระบายก๊าซอย่างควบคุมและลดการปล่อยมีเทนโดยตรงเมื่อระบบผลิตไฟฟ้าไม่สามารถรับก๊าซได้',
    input:'ก๊าซส่วนเกินจากท่อ Header/ท่อแยกที่ส่งไปยัง Flare',
    output:'ก๊าซเผาไหม้และความร้อนที่ระบายออกทางปล่องตามการออกแบบ',
    route:'ท่อแยกก๊าซ → วาล์วนิรภัย/วาล์วตัด → Pilot Burner → หัวเผา Flare',
    principle:'หัว Pilot จุดติดไฟที่หัวเผาหลัก เมื่อมีก๊าซเข้าสู่ Flare จะเกิดการเผาไหม้แบบควบคุม',
    note:'Flare เป็นแขนงความปลอดภัย ไม่ใช่อุปกรณ์ที่ก๊าซต้องไหลผ่านต่อจาก Cooler ก่อนเข้าเครื่องยนต์ตามลำดับปกติ'
  },
  engine:{
    machine:'เครื่องยนต์ก๊าซและเครื่องกำเนิดไฟฟ้า',
    type:'GAS ENGINE / GENERATOR SET',
    what:'ชุดต้นกำลังที่เผาไหม้ก๊าซชีวภาพในเครื่องยนต์เพื่อสร้างแรงหมุน และใช้เพลาขับ Generator ผลิตไฟฟ้ากระแสสลับ',
    role:'เปลี่ยนพลังงานเคมีของก๊าซเป็นพลังงานกล แล้วเปลี่ยนเป็นพลังงานไฟฟ้าด้วย Alternator',
    input:'ก๊าซที่ผ่านการปรับปรุงคุณภาพ อากาศเผาไหม้ และพลังงานช่วยของระบบควบคุม',
    output:'ไฟฟ้ากระแสสลับ ความร้อน และไอเสียจากการเผาไหม้',
    route:'ท่อก๊าซ → ท่อร่วมจ่าย/หัวฉีด → กระบอกสูบ → เพลาข้อเหวี่ยง → คัปปลิง → Alternator',
    principle:'การเผาไหม้ดันลูกสูบให้เกิดแรงหมุนที่เพลาข้อเหวี่ยง จากนั้น Alternator ใช้สนามแม่เหล็กเหนี่ยวนำให้เกิดแรงดันไฟฟ้า',
    note:'กำลังไฟฟ้าจริงขึ้นอยู่กับคุณภาพก๊าซ ค่าความร้อน ประสิทธิภาพเครื่องยนต์ และเงื่อนไขการเดินเครื่อง'
  },
  transformer:{
    machine:'หม้อแปลงและระบบจ่ายไฟฟ้า',
    type:'POWER TRANSFORMER / SWITCHGEAR',
    what:'หม้อแปลงเปลี่ยนระดับแรงดันไฟฟ้ากระแสสลับด้วยการเหนี่ยวนำแม่เหล็กระหว่างขดลวดปฐมภูมิและทุติยภูมิ',
    role:'ปรับแรงดันจาก Generator ให้เหมาะสมกับระบบจำหน่าย พร้อมอุปกรณ์สวิตช์และป้องกัน',
    input:'ไฟฟ้ากระแสสลับจาก Generator ผ่านตู้สวิตช์เกียร์',
    output:'ไฟฟ้าที่ระดับแรงดันตามการออกแบบ เพื่อส่งต่อไปยังโหลดหรือระบบจำหน่าย',
    route:'Alternator → Generator Breaker / Switchgear → หม้อแปลง → ระบบจำหน่าย',
    principle:'ขดลวดปฐมภูมิสร้างฟลักซ์แม่เหล็กในแกนเหล็กและเหนี่ยวนำแรงดันในขดลวดทุติยภูมิ',
    note:'อัตราส่วนแรงดัน ระบบต่อลงดิน การป้องกัน และพิกัดหม้อแปลงต้องกำหนดจากแบบไฟฟ้าจริง'
  }
};
const TOUR_PART_GUIDES={
  'landfill:cover':{what:'ชั้นวัสดุคลุมและมวลขยะในเซลล์ฝังกลบ',role:'จำกัดอากาศและควบคุมพื้นผิว ขณะที่จุลินทรีย์ย่อยสลายสารอินทรีย์จนเกิดก๊าซชีวภาพ',look:'สังเกตผิวคลุมหลุม ความลาดเอียง และขยะที่อยู่ภายในเซลล์'},
  'landfill:wells':{what:'บ่อก๊าซแนวดิ่งที่ติดตั้งท่อรับก๊าซภายในมวลขยะ',role:'รับก๊าซตามระดับความลึกแล้วนำขึ้นสู่จุดต่อบนผิวหลุม',look:'ดูท่อแนวดิ่ง ช่องรับก๊าซ ปลอกบ่อ และจุดต่อแนวนอนเข้าสู่ Header'},
  'landfill:header':{what:'ท่อรวมก๊าซขนาดใหญ่ที่รับก๊าซจากบ่อหลายบ่อ',role:'รวมก๊าซจากท่อสาขาให้ไหลไปยังท่อรวบรวมหลักเพียงแนวทาง',look:'สังเกตท่อ Header สองแนว จุดรวม ท่อแยก และหน้าแปลนปลายท่อ'},
  'pipe:main':{what:'ท่อขนาดหลักสำหรับลำเลียงก๊าซระหว่างโซน',role:'ส่งก๊าซจาก Header ไปยัง Blower ด้วยเส้นทางที่ควบคุมและตรวจสอบได้',look:'สังเกตแนวท่อ ข้อต่อ หน้าแปลน และทิศทางการไหล'},
  'pipe:valve':{what:'วาล์วปิด–เปิดหรือแยกส่วนของระบบท่อ',role:'แยกอุปกรณ์เพื่อซ่อมบำรุงหรือควบคุมการไหล โดยไม่ต้องหยุดทั้งระบบเมื่อออกแบบให้แยกได้',look:'ดูตัวเรือนวาล์ว ก้านวาล์ว มือหมุน และหน้าแปลนทั้งสองด้าน'},
  'pipe:drain':{what:'หม้อดักของเหลวหรือจุดรวบรวมคอนเดนเสทจากท่อ',role:'รับน้ำที่ควบแน่นในแนวท่อและระบายออกอย่างควบคุม ไม่ปล่อยให้สะสมจนขวางการไหล',look:'สังเกตถังดัก จุดรับจากท่อ และท่อระบายด้านล่าง'},
  'pipe:support':{what:'โครงเหล็กและ Saddle รองรับท่อ',role:'รับน้ำหนักท่อและของไหล ลดการแอ่นตัวและแรงกระทำที่ข้อต่อ',look:'ดูเสารอง คานรอง Saddle และแคลมป์ประคองท่อ'},
  'blower:skid':{what:'ฐานเหล็กสำเร็จรูปที่รวมเครื่องจักรไว้บนชุดเดียว',role:'ยึดตำแหน่งมอเตอร์และ Blower ให้คงแนว พร้อมรับแรงสั่นสะเทือน',look:'สังเกตคานฐาน จุดยึด และแผ่นรองเครื่อง'},
  'blower:motor':{what:'มอเตอร์ไฟฟ้าที่เปลี่ยนพลังงานไฟฟ้าเป็นแรงหมุน',role:'ส่งกำลังให้เพลาขับและชุดโรเตอร์ของ Blower',look:'ดูตัวถังมอเตอร์ ครีบระบายความร้อน ฝาครอบพัดลม และเพลา'},
  'blower:casing':{what:'ตัวเรือนแรงดันที่ครอบชุดหมุนและเป็นทางผ่านของก๊าซ',role:'กำหนดทางดูดและทางจ่าย พร้อมปิดผนึกไม่ให้ก๊าซรั่ว',look:'สังเกตทรงตัวเรือน หัวดูด หัวจ่าย และหน้าแปลน'},
  'blower:impeller':{what:'ชุดโรเตอร์/ใบพัดที่หมุนภายในเครื่องเป่าก๊าซ',role:'ถ่ายทอดพลังงานให้ก๊าซและสร้างความดันต่างตามหลักของเครื่องจักรชนิดนั้น',look:'ดูแกนหมุน ใบพัด และทิศการหมุนที่แสดงในโมเดล'},
  'blower:instrument':{what:'เครื่องมือวัดแรงดันและอุปกรณ์ป้องกันการไหลย้อน',role:'ให้ผู้ควบคุมตรวจสอบสภาวะดูด–จ่าย และลดความเสี่ยงจากการไหลย้อนกลับ',look:'สังเกตหน้าปัดเกจ ท่อ impulse ก้านวาล์ว และมือหมุน'},
  'treatment:knockout':{what:'ถังแยกหยดน้ำและของเหลวออกจากกระแสก๊าซ',role:'ลดความเร็ว/เปลี่ยนทิศทางให้หยดของเหลวตกลงก้นถัง ก่อนก๊าซไหลไปขั้นกรอง',look:'ดูทางเข้าด้านข้าง ภายในถัง แผ่นกั้น Demister และท่อระบายด้านล่าง'},
  'treatment:filter':{what:'ถังกรองที่บรรจุไส้กรองหรือวัสดุกรอง',role:'ดักฝุ่นและอนุภาคที่อาจทำลายเครื่องยนต์หรืออุดตันอุปกรณ์ปลายทาง',look:'สังเกตฝาถัง หน้าแปลน ไส้กรองภายใน และเกจตรวจสภาพ'},
  'treatment:cooler':{what:'เครื่องแลกเปลี่ยนความร้อนสำหรับลดอุณหภูมิก๊าซ',role:'ทำให้ไอน้ำบางส่วนควบแน่นเพื่อแยกความชื้นออกจากก๊าซ',look:'ดูครีบระบายความร้อน พัดลม/ช่องลม ท่อเข้า–ออก และเกจอุณหภูมิ'},
  'treatment:drain':{what:'ถังหรือชุดรวบรวมคอนเดนเสทจากอุปกรณ์ปรับสภาพ',role:'รับน้ำจาก Knockout, Filter และ Cooler ก่อนนำไปจัดการตามระบบน้ำเสีย',look:'สังเกตท่อรับหลายจุด ระดับถัง และท่อระบายด้านล่าง'},
  'treatment:manifold':{what:'ชุดท่อ Sampling และวาล์วจุดตรวจวัด',role:'เปิดเก็บตัวอย่างก๊าซเพื่อตรวจคุณภาพ เช่น ความชื้นและองค์ประกอบก๊าซ',look:'ดูท่อขนาดเล็ก วาล์วปิด–เปิด และฝาปิดปลายท่อ'},
  'treatment:separator-internals':{what:'ชุดแยกภายใน Knockout เช่น Inlet Baffle และ Demister',role:'ลดแรงปะทะและดักละอองของเหลวที่ยังปะปนอยู่ในก๊าซ',look:'สังเกตแผ่นเปลี่ยนทิศทางและชั้นตะแกรงดักละอองที่แสดงในชิ้นส่วนแยก'},
  'treatment:mist-drain':{what:'ท่อ/หัวระบายของเหลวที่สะสมใต้ถังแยก',role:'ส่งของเหลวจากก้นถังไปยังจุดรวบรวมโดยไม่ให้ไหลย้อนเข้ากระแสก๊าซ',look:'ดูหัว Drain และท่อแนวดิ่งใต้ถัง'},
  'treatment:filter-cartridge':{what:'ไส้กรองแบบ Cartridge ภายในถังกรอง',role:'เพิ่มพื้นที่กรองและกักอนุภาคไว้ในวัสดุกรอง ซึ่งต้องตรวจและเปลี่ยนตามสภาพ',look:'สังเกตแกนกรอง วงแหวนยึด และชั้นกรองที่แยกออกมา'},
  'flare:foundation':{what:'ฐานคอนกรีตและ Anchor Bolt สำหรับฐานปล่อง',role:'ถ่ายแรงจากปล่องและลวดสลิงลงสู่ฐานราก',look:'ดูฐานคอนกรีต แผ่นฐาน และตำแหน่งสมอยึด'},
  'flare:stack':{what:'ปล่องแนวดิ่งสำหรับยกตำแหน่งเผาไหม้ให้อยู่สูงจากพื้นที่ทำงาน',role:'นำก๊าซไปเผาที่หัวเผาและระบายผลิตภัณฑ์เผาไหม้ขึ้นด้านบน',look:'สังเกตแนวปล่อง วงแหวนเสริมแรง และปลายปล่อง'},
  'flare:ladder':{what:'บันไดตรวจสอบแนวดิ่งและอุปกรณ์ป้องกันการตก',role:'ให้เจ้าหน้าที่เข้าถึงจุดตรวจสอบตามระบบความปลอดภัยที่ออกแบบไว้',look:'ดูรางบันได ขั้นเหยียบ และแนวป้องกันตก'},
  'flare:burner':{what:'ชุดหัวเผาหลักและหัว Pilot สำหรับจุดติดไฟ',role:'จุดและรักษาเปลวไฟเพื่อเผาก๊าซส่วนเกินอย่างควบคุม',look:'สังเกตหัวเผา หัว Pilot และเปลวไฟจำลองที่ปลายปล่อง'},
  'flare:guys':{what:'ชุดลวดสลิงยึดโยง (Guy Wires) และสมอยึด',role:'ช่วยพยุงปล่องสูงและต้านแรงลม โดยถ่ายแรงไปยังจุดยึดรอบฐาน',look:'ดูสลิงที่แผ่ออกจากปล่องไปยังสมอหลายทิศทาง'},
  'flare:gasline':{what:'ท่อป้อนก๊าซและวาล์วตัดก่อนเข้าหัวเผา',role:'ควบคุมการส่งก๊าซไปยังหัวเผาและแยกตัดเมื่อเกิดเหตุ',look:'ดูแนวท่อ วาล์วสีแดง และหน้าแปลนทางเข้า'},
  'engine:base':{what:'ฐาน Skid ที่รองรับเครื่องยนต์และ Generator',role:'รักษาระดับและแนวเพลา ลดการเคลื่อนตัวและแรงสั่นสะเทือน',look:'สังเกตคานฐาน จุดยึดเครื่อง และแท่นรอง'},
  'engine:block':{what:'เสื้อสูบ ฝาสูบ และชิ้นส่วนหลักของเครื่องยนต์',role:'บรรจุกระบอกสูบและห้องเผาไหม้ เปลี่ยนแรงดันจากการเผาไหม้เป็นแรงกล',look:'ดูแถวกระบอกสูบ ฝาสูบ และหัวเทียน/จุดจ่ายก๊าซ'},
  'engine:alternator':{what:'เครื่องกำเนิดไฟฟ้ากระแสสลับ',role:'แปลงแรงหมุนจากเพลาเป็นพลังงานไฟฟ้าด้วยการเหนี่ยวนำแม่เหล็กไฟฟ้า',look:'สังเกตตัวเรือน Generator ฝาปิดปลาย และกล่องขั้วต่อไฟฟ้า'},
  'engine:coupling':{what:'เพลาและคัปปลิงที่เชื่อมเครื่องยนต์กับ Generator',role:'ส่งแรงบิดระหว่างเพลาทั้งสองชุด ต้องจัดแนวศูนย์กลางให้ถูกต้อง',look:'ดูเพลาทรงกระบอก หน้าแปลนคัปปลิง และฝาครอบป้องกัน'},
  'engine:radiator':{what:'หม้อน้ำและชุดระบายความร้อนของเครื่องยนต์',role:'ถ่ายเทความร้อนจากน้ำหล่อเย็นสู่อากาศและรักษาอุณหภูมิให้เหมาะสม',look:'สังเกตแผงครีบ พัดลม ท่อหล่อเย็น และเกจอุณหภูมิ'},
  'engine:exhaust':{what:'ท่อไอเสียและหม้อพักเสียง',role:'นำไอเสียจากเครื่องยนต์ออกสู่จุดปล่อยและลดเสียงจากการเต้นของไอเสีย',look:'ดูท่อโค้ง แคลมป์ยึด และกระบอกหม้อพัก'},
  'engine:control':{what:'ตู้ควบคุมเครื่องยนต์และอุปกรณ์ป้องกัน',role:'แสดงสถานะ รับสัญญาณเซนเซอร์ และสั่งหยุด/ป้องกันเมื่อเกิดความผิดปกติ',look:'ดูหน้าจอ ไฟแสดงสถานะ ปุ่มควบคุม และสายเข้าตู้'},
  'engine:ignition-rail':{what:'รางหัวเทียนและระบบจุดระเบิด',role:'สร้างประกายไฟตามจังหวะการทำงานของกระบอกสูบเพื่อจุดส่วนผสมก๊าซกับอากาศ',look:'สังเกตหัวเทียนเรียงตามกระบอกสูบและสายไฟแรงดันสูง'},
  'engine:gas-manifold':{what:'ท่อร่วมจ่ายก๊าซและหัวจ่ายเชื้อเพลิง',role:'กระจายก๊าซไปยังแต่ละกระบอกสูบในปริมาณและช่วงเวลาที่ควบคุมได้',look:'ดูท่อร่วมแนวยาว ข้อต่อ หน้าแปลน และท่อแยกแต่ละกระบอก'},
  'transformer:base':{what:'แท่นรองรับหม้อแปลง',role:'รับน้ำหนักและรักษาตำแหน่งของหม้อแปลง พร้อมแยกอุปกรณ์จากพื้น',look:'ดูฐานคอนกรีตและแท่นยึดด้านล่าง'},
  'transformer:tank':{what:'ถังเหล็กบรรจุแกนเหล็กและขดลวด',role:'ป้องกันส่วนที่มีไฟฟ้าและเป็นโครงสร้างของหม้อแปลงแบบแช่น้ำมันในแนวคิดนี้',look:'สังเกตถังหลัก ฝาปิด ป้ายเตือน และเกจแสดงสภาพ'},
  'transformer:bushings':{what:'ลูกถ้วยฉนวนและขั้วต่อสายไฟ',role:'นำตัวนำผ่านฝาถังโดยรักษาระยะฉนวนระหว่างส่วนมีไฟฟ้ากับตัวถัง',look:'ดูฉนวนทรงซ้อนเป็นครีบและขั้วต่อด้านบน'},
  'transformer:radiators':{what:'แผงครีบระบายความร้อนหม้อแปลง',role:'เพิ่มพื้นที่ผิวเพื่อถ่ายเทความร้อนจากน้ำมันไปสู่อากาศ',look:'สังเกตแผงครีบเรียงด้านข้างและแนวท่อเชื่อมกับถัง'},
  'transformer:cabinet':{what:'ตู้ควบคุมและชุดป้องกันหม้อแปลง',role:'ตรวจสอบอุณหภูมิ/สถานะและสั่งตัดวงจรเมื่อพบความผิดปกติ',look:'ดูตู้ควบคุม ไฟสถานะ และจุดต่อสายควบคุม'},
  'blower:coupling-guard':{what:'ฝาครอบโลหะครอบบริเวณเพลาและคัปปลิง',role:'ป้องกันไม่ให้ผู้ปฏิบัติงานสัมผัสชิ้นส่วนที่หมุนด้วยความเร็วสูง',look:'ดูโครงครอบเหนือจุดเชื่อมระหว่างมอเตอร์กับตัวเรือน Blower'},
  'flare:access-platform':{what:'แท่นเหล็กและราวกันตกสำหรับเข้าถึงอุปกรณ์ส่วนบน',role:'เป็นจุดยืนตรวจสอบหัวเผาและอุปกรณ์บนปล่องตามขั้นตอนความปลอดภัย',look:'สังเกตพื้นตะแกรง วงราว และเสาราวรอบแท่น'},
  'flare:pilot-ignition':{what:'ชุดหัวจุด Pilot และวงจรจุดประกายไฟ',role:'จุดเปลวไฟเริ่มต้นเพื่อให้หัวเผาหลักสามารถเผาก๊าซที่ส่งเข้ามาได้',look:'ดูชุดกล่องจุดไฟ ท่อ Pilot และสายไฟที่ขึ้นไปยังหัวเผา'},
  'engine:air-intake':{what:'ตัวกรองอากาศและท่อไอดีของเครื่องยนต์',role:'กรองฝุ่นก่อนนำอากาศเข้าสู่ระบบเผาไหม้ ช่วยปกป้องกระบอกสูบและวาล์ว',look:'สังเกตกระบอกกรอง วงแหวน/ฝาครอบ และท่อส่งอากาศเข้าตัวเครื่อง'},
  'transformer:earthing':{what:'สายตัวนำและจุดต่อลงดินของโครงหม้อแปลง',role:'เชื่อมโครงโลหะเข้าระบบสายดินเพื่อให้กระแสผิดปกติไหลไปตามเส้นทางป้องกัน',look:'ดูหูยึดสายดิน สายตัวนำสีเหลือง และจุดต่อกับฐาน/โครงถัง'}
};

function getTourSteps(){
  const landfill=components.find(c=>c.id==='landfill');
  const order=['landfill','pipe','blower','treatment','flare','engine','transformer'];
  return [
    {kind:'waste',title:'รถขยะเข้าจุดรับและเทขยะ',description:'เริ่มจากการรับขยะจากรถเก็บขน เข้าสู่ลานรับเทและนำไปจัดการในเซลล์ฝังกลบ',detail:'สังเกตรถบรรทุกขยะ การยกกระบะ และบริเวณที่ขยะถูกเทลงก่อนกระจายและบดอัด',component:landfill,guide:TOUR_GUIDES.waste},
    ...order.map(id=>components.find(c=>c.id===id)).filter(Boolean).map((c)=>({
      kind:'component',title:c.title,description:c.summary,detail:c.fn,component:c,guide:TOUR_GUIDES[c.id]
    }))
  ];
}
function getTourPose(step,zoom=1){
  const bounds=new THREE.Box3();
  if(step.kind==='waste'&&landfillDumpSystem){
    landfillDumpSystem.root.updateMatrixWorld(true);landfillDumpSystem.pile.updateMatrixWorld(true);
    bounds.expandByObject(landfillDumpSystem.root);bounds.expandByObject(landfillDumpSystem.pile);
  }else{
    step.component.group.updateMatrixWorld(true);bounds.setFromObject(step.component.group);
  }
  const sphere=bounds.getBoundingSphere(new THREE.Sphere());
  const target=sphere.center.clone(),radius=Math.max(step.kind==='waste'?4.8:1.8,sphere.radius);
  const direction=new THREE.Vector3(1,.54,1.22).normalize();
  const distance=Math.max(6.5,radius/Math.sin(THREE.MathUtils.degToRad(camera.fov*.5))*.72*zoom);
  return {position:target.clone().addScaledVector(direction,distance),target};
}
function syncProcessTourControls(){
  const s=processTour;
  const previous=document.querySelector('[data-tour-control="prev"]');
  const next=document.querySelector('[data-tour-control="next"]');
  const pause=document.querySelector('[data-tour-control="pause"]');
  const exit=document.querySelector('[data-tour-control="exit"]');
  const speed=$('tourSpeed');
  if(previous)previous.disabled=!s||(s.index===0&&s.phase!=='return');
  if(next)next.disabled=!s||s.phase==='return';
  if(pause){
    pause.disabled=!s;
    pause.textContent=s?.paused?'▶ ทำงานต่อ':'Ⅱ พักนำชม';
    pause.setAttribute('aria-pressed',String(!!s&&!s.paused));
  }
  if(exit)exit.disabled=!s;
  if(speed){speed.disabled=!s;if(s)speed.value=String(s.speed||1);}
  document.documentElement.dataset.processTourState=!s?'idle':s.paused?'paused':'running';
}
function setTourButton(){
  const b=$('processTourButton');
  if(b){
    b.textContent=!processTour?'▶ เริ่มกระบวนการ':processTour.paused?'▶ ทำงานต่อ':'Ⅱ หยุดนำชม';
    b.classList.toggle('active',!!processTour&&!processTour.paused);
    b.setAttribute('aria-pressed',String(!!processTour&&!processTour.paused));
  }
  syncProcessTourControls();
}
function navigateProcessTour(direction){
  const s=processTour;if(!s)return;
  let target;
  if(direction<0)target=s.phase==='return'?s.steps.length-1:Math.max(0,s.index-1);
  else target=s.phase==='return'?s.steps.length:Math.min(s.steps.length,s.index+1);
  beginTourStep(target);
  setTourButton();
}
function restoreComponentPartPositions(c){
  if(!c)return;
  c.parts.forEach(p=>{p.targetPosition=p.originalPosition.clone();p.group.userData.targetQuaternion=p.originalQuaternion.clone();});
}
function setExplodedPartTargets(c,spread=1){
  if(!c)return;
  c.group.updateMatrixWorld(true);
  const componentBounds=new THREE.Box3().setFromObject(c.group);
  const componentCenter=c.group.worldToLocal(componentBounds.getCenter(new THREE.Vector3()));
  const componentSize=componentBounds.getSize(new THREE.Vector3());
  c.parts.forEach((p,i)=>{
    p.group.updateMatrixWorld(true);
    const partBounds=new THREE.Box3().setFromObject(p.group);
    const partCenter=c.group.worldToLocal(partBounds.getCenter(new THREE.Vector3()));
    let direction=partCenter.sub(componentCenter);
    if(direction.length()<.16)direction.set(Math.cos(i*2.399),.28+((i%3)-1)*.18,Math.sin(i*2.399));
    direction.normalize();
    const partSize=partBounds.getSize(new THREE.Vector3()).length();
    const distance=THREE.MathUtils.clamp(componentSize.length()*.085,.55,1.35)+THREE.MathUtils.clamp(partSize*.035,.08,.28);
    p.targetPosition=p.originalPosition.clone().add(direction.multiplyScalar(distance*spread));
    p.group.userData.targetQuaternion=p.originalQuaternion.clone();
  });
}
function removeTourHelper(helper){
  if(!helper)return;
  scene.remove(helper);helper.geometry?.dispose();helper.material?.dispose();
}
function clearTourHighlight(){
  removeTourHelper(tourComponentHelper);removeTourHelper(tourPartHelper);
  tourComponentHelper=null;tourPartHelper=null;
  if(tourLight){scene.remove(tourLight);tourLight=null;}
  if(tourHalo){scene.remove(tourHalo);tourHalo.geometry.dispose();tourHalo.material.dispose();tourHalo=null;}
}
function setTourComponentHighlight(object,color='#54e4c0'){
  clearTourHighlight();
  if(!object)return;
  object.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(object),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
  tourComponentHelper=new THREE.BoxHelper(object,new THREE.Color(color));
  tourComponentHelper.material.depthTest=false;tourComponentHelper.material.transparent=true;tourComponentHelper.material.opacity=.78;
  scene.add(tourComponentHelper);
  const ringRadius=Math.max(1.35,Math.max(size.x,size.z)*.62);
  tourHalo=new THREE.Mesh(new THREE.TorusGeometry(1,.035,8,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.32,depthWrite:false}));
  tourHalo.rotation.x=Math.PI/2;tourHalo.position.set(center.x,Math.max(-.35,bounds.min.y+.1),center.z);tourHalo.scale.setScalar(ringRadius);scene.add(tourHalo);
  tourLight=new THREE.PointLight(new THREE.Color(color),2.1,Math.max(9,ringRadius*4),2);
  tourLight.position.copy(center);scene.add(tourLight);
}
function setTourPartHighlight(p){
  removeTourHelper(tourPartHelper);tourPartHelper=null;
  if(!p)return;
  p.group.updateMatrixWorld(true);
  tourPartHelper=new THREE.BoxHelper(p.group,new THREE.Color('#ffd278'));
  tourPartHelper.material.depthTest=false;tourPartHelper.material.transparent=true;tourPartHelper.material.opacity=.98;
  scene.add(tourPartHelper);
  if(tourLight){const center=new THREE.Box3().setFromObject(p.group).getCenter(new THREE.Vector3());tourLight.position.copy(center);}
}
function updateTourHighlights(time){
  tourComponentHelper?.update();tourPartHelper?.update();
  const pulse=.78+.22*Math.sin(time*5.2);
  if(tourLight)tourLight.intensity=1.65+1.15*pulse;
  if(tourHalo)tourHalo.material.opacity=.22+.18*pulse;
}
function animateUiEntry(node){
  if(!node||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  node.classList.remove('ui-view-enter');
  void node.offsetWidth;
  node.classList.add('ui-view-enter');
  node.addEventListener('animationend',()=>node.classList.remove('ui-view-enter'),{once:true});
}
function toggleTourCard(){
  const card=$('process-tour-card');
  if(!card||card.classList.contains('hidden'))return;
  const collapsed=card.classList.toggle('is-collapsed');
  const button=card.querySelector('[data-tour-toggle]');
  if(button){
    button.setAttribute('aria-expanded',String(!collapsed));
    button.setAttribute('aria-label',collapsed?'ขยายคำอธิบาย':'พับคำอธิบาย');
    button.textContent=collapsed?'＋ เปิดคำอธิบาย':'－ พับคำอธิบาย';
  }
  card.dataset.collapsed=String(collapsed);
}
function resetTourCard(){
  const card=$('process-tour-card');
  if(!card)return;
  card.classList.remove('is-collapsed');
  card.dataset.collapsed='false';
  const button=card.querySelector('[data-tour-toggle]');
  if(button){
    button.setAttribute('aria-expanded','true');
    button.setAttribute('aria-label','พับคำอธิบาย');
    button.textContent='－ พับคำอธิบาย';
  }
}

function showTourCard(step,phase,part=null){
  const card=$('process-tour-card');if(!card)return;
  const guide=step.guide||TOUR_GUIDES[step.component?.id]||{};
  card.classList.remove('hidden');card.dataset.phase=phase;
  $('tourPhaseLabel').textContent=phase;
  $('tourStepCount').textContent='ขั้นตอน '+String((processTour?.index??0)+1).padStart(2,'0')+' / '+String(processTour?.steps?.length||8).padStart(2,'0');
  $('tourTitle').textContent=step.title;
  $('tourCompactTitle').textContent=step.title;
  $('tourDescription').textContent=step.description||step.component?.summary||'';
  $('tourMachineName').textContent=guide.machine||step.component?.title||'ระบบผลิตพลังงาน';
  $('tourMachineType').textContent=guide.type||step.component?.tag||'PROCESS EQUIPMENT';
  $('tourMachineIndex').textContent=String((processTour?.index??0)+1).padStart(2,'0');
  $('tourMachineWhat').textContent=guide.what||step.description||'อุปกรณ์ในกระบวนการผลิตพลังงาน';
  $('tourMachineRole').textContent=guide.role||step.detail||step.component?.fn||'ทำหน้าที่สนับสนุนกระบวนการผลิตพลังงาน';
  $('tourMachineInput').textContent=guide.input||'วัตถุดิบหรือพลังงานจากขั้นตอนก่อนหน้า';
  $('tourMachineOutput').textContent=guide.output||'ส่งต่อไปยังขั้นตอนถัดไป';
  $('tourMachineRoute').textContent=guide.route||step.detail||'ทำงานเชื่อมต่อกับอุปกรณ์ในระบบ';
  $('tourMachineNote').textContent=guide.note||'รายละเอียดในโมเดลใช้เพื่อสาธิตหลักการทำงาน ไม่ใช่แบบก่อสร้าง';

  if(part){
    const partIndex=step.component.parts.indexOf(part)+1;
    const partInfo=TOUR_PART_GUIDES[step.component.id+':'+part.id]||{};
    $('tourPartLabel').textContent='ชิ้นส่วน '+partIndex+' / '+step.component.parts.length+' · '+(guide.type||'EQUIPMENT PART');
    $('tourPartTitle').textContent=part.title;
    $('tourPartDescription').textContent=part.description;
    $('tourPartWhat').textContent=partInfo.what||part.title+' เป็นชิ้นส่วนหนึ่งของ'+(guide.machine||step.component.title);
    $('tourPartRole').textContent=partInfo.role||part.description;
    $('tourPartLook').textContent=partInfo.look||'สังเกตตำแหน่งที่ชิ้นส่วนนี้เชื่อมต่อกับอุปกรณ์ข้างเคียง';
  }else{
    $('tourPartLabel').textContent=step.kind==='waste'?'ขั้นตอนรับขยะ / WASTE RECEIVING':'ภาพรวมเครื่องจักร / SYSTEM OVERVIEW';
    $('tourPartTitle').textContent=step.kind==='waste'?'การรับขยะ เทขยะ และเตรียมฝังกลบ':(guide.machine||'หลักการทำงานของอุปกรณ์');
    $('tourPartDescription').textContent=guide.principle||step.detail||step.component?.fn||'ระบบจะเน้นชิ้นส่วนที่กำลังอธิบายให้เห็นชัดเจน';
    $('tourPartWhat').textContent=guide.what||step.description||'ภาพรวมของอุปกรณ์และระบบ';
    $('tourPartRole').textContent=guide.role||step.detail||'ทำหน้าที่เชื่อมต่อกระบวนการตามลำดับ';
    $('tourPartLook').textContent=guide.route||'สังเกตทิศทางการไหลและจุดเชื่อมต่อกับอุปกรณ์ถัดไป';
  }
  animateUiEntry(card.querySelector('.tour-machine-card'));
  animateUiEntry(card.querySelector('.tour-part-focus'));
}
function beginTourStep(index){
  const s=processTour;if(!s)return;
  restoreSceneFadeImmediately();clearTourHighlight();
  if(s.step)restoreComponentPartPositions(s.step.component);
  if(index>=s.steps.length){
    s.phase='return';s.elapsed=0;s.duration=1.9;
    syncProcessTourControls();
    s.fromPosition=camera.position.clone();s.fromTarget=controls.target.clone();
    s.toPosition=s.initialPosition.clone();s.toTarget=s.initialTarget.clone();
    $('timelineProgress').style.width='100%';$('processLabel').textContent='ครบทุกขั้นตอน · กลับสู่ภาพรวม';
    $('tourPhaseLabel').textContent='เสร็จสิ้นกระบวนการ';
    $('tourTitle').textContent='การเปลี่ยนก๊าซหลุมฝังกลบเป็นพลังงานไฟฟ้า';
    $('tourDescription').textContent='ผ่านจุดรับขยะ การรวบรวมก๊าซ การปรับปรุงคุณภาพ การผลิตไฟฟ้า และการส่งจ่ายพลังงานครบแล้ว';
    $('tourPartLabel').textContent='PROCESS COMPLETE';$('tourPartTitle').textContent='ครบทุกขั้นตอน';$('tourPartDescription').textContent='กำลังถอยกล้องกลับสู่ภาพรวมของโรงงาน';
    $('tourMachineName').textContent='โรงงานผลิตพลังงานจากก๊าซหลุมฝังกลบ';
    $('tourMachineType').textContent='LANDFILL GAS TO ENERGY · COMPLETE PROCESS';
    $('tourMachineIndex').textContent='08';
    $('tourMachineWhat').textContent='ระบบนำก๊าซชีวภาพจากหลุมฝังกลบมาปรับปรุงคุณภาพ เผาไหม้ในเครื่องยนต์ และผลิตไฟฟ้าผ่าน Generator';
    $('tourMachineRole').textContent='แสดงความเชื่อมโยงของงานรับขยะ การเก็บก๊าซ การปรับสภาพ การผลิตไฟฟ้า และการส่งจ่าย';
    $('tourMachineInput').textContent='ขยะอินทรีย์และระบบช่วยเดินเครื่อง';
    $('tourMachineOutput').textContent='พลังงานไฟฟ้า ความร้อน และไอเสียที่ต้องจัดการ';
    $('tourMachineRoute').textContent='Landfill → Gas Header → Blower → Gas Treatment → Gas Engine → Alternator → Transformer';
    $('tourMachineNote').textContent='Flare เป็นทางแยกเพื่อเผาก๊าซส่วนเกิน/ก๊าซที่ไม่สามารถป้อนเข้าเครื่องยนต์ได้ ไม่ใช่ทางผ่านหลักของก๊าซทุกส่วน';
    $('tourPartWhat').textContent='อุปกรณ์ทุกชุดทำงานเชื่อมต่อกันตามทิศทางการไหลของก๊าซและพลังงาน';
    $('tourPartRole').textContent='ใช้ก๊าซชีวภาพเป็นเชื้อเพลิงเพื่อลดการปล่อยมีเทนโดยตรงและผลิตพลังงานไฟฟ้า';
    $('tourPartLook').textContent='ลองเลือกอุปกรณ์ในแถบรายการเพื่อกลับไปดูรายละเอียดเฉพาะส่วน';
    return;
  }
  const step=s.steps[index];s.index=index;s.step=step;s.partIndex=0;
  document.documentElement.dataset.processTourStep=String(index+1);
  syncProcessTourControls();
  // One continuous camera move straight to the inspection framing. Hold this exact view
  // through the complete exploded explanation; never make a second push-pull zoom.
  s.close=getTourPose(step,.82);
  s.phase='move';s.elapsed=0;s.duration=1.9;
  s.fromPosition=camera.position.clone();s.fromTarget=controls.target.clone();
  s.toPosition=s.close.position.clone();s.toTarget=s.close.target.clone();
  selected=step.component;updateComponentPanel(step.component);setTab('components');
  $('timelineProgress').style.width=(index/s.steps.length*100)+'%';
  $('processLabel').textContent='ขั้น '+(index+1)+'/'+s.steps.length+' · '+step.title;
  $('sceneStatus').textContent='PROCESS TOUR · STEP '+(index+1)+' OF '+s.steps.length;
  showTourCard(step,'กำลังเคลื่อนกล้อง',null);
  if(step.kind==='component'){
    captureExplodedScene();applySceneFade(0);beginSceneFade(.82,.85);
    setTourComponentHighlight(step.component.group);
  }else if(landfillDumpSystem){
    setTourComponentHighlight(landfillDumpSystem.root,'#ffbd70');
  }
}
function startProcessTour(){
  if(walkMode)exitWalkMode();if(exploded)exitExploded(true);
  if(processTour)stopProcessTour(false);
  const initialInspectorOpen=inspectorOpen;
  if(initialInspectorOpen)setInspectorOpen(false);
  playing=true;$('playButton').innerHTML='<span>Ⅱ</span> หยุดภาพเคลื่อนไหว';
  resetTourCard();
  processTour={steps:getTourSteps(),index:0,step:null,partIndex:0,phase:'approach',elapsed:0,duration:1.5,paused:false,speed:Number($('tourSpeed')?.value)||1,
    initialPosition:camera.position.clone(),initialTarget:controls.target.clone(),
    initialDamping:controls.enableDamping,initialEnabled:controls.enabled,
    initialMinDistance:controls.minDistance,initialMaxDistance:controls.maxDistance,
    initialHallShellVisible:hallObstructionShell.visible,initialInspectorOpen};
  hallObstructionShell.visible=false;
  document.documentElement.dataset.processTourCutaway='on';
  syncHallCutawayButton();
  controls.enabled=false;controls.enableDamping=false;controls.minDistance=2;controls.maxDistance=160;
  $('sceneStatus').textContent='PROCESS TOUR STARTED';beginTourStep(0);setTourButton();
}
function stopProcessTour(restoreCamera=false){
  if(!processTour)return;
  const s=processTour;processTour=null;
  s.steps.forEach(step=>{if(step.component)restoreComponentPartPositions(step.component);});
  restoreSceneFadeImmediately();clearTourHighlight();
  $('process-tour-card')?.classList.add('hidden');resetTourCard();
  controls.enableDamping=s.initialDamping;controls.enabled=s.initialEnabled;
  controls.minDistance=s.initialMinDistance;controls.maxDistance=s.initialMaxDistance;
  hallObstructionShell.visible=s.initialHallShellVisible;
  document.documentElement.dataset.processTourCutaway='off';
  delete document.documentElement.dataset.processTourStep;
  syncHallCutawayButton();
  if(restoreCamera){camera.position.copy(s.initialPosition);controls.target.copy(s.initialTarget);controls.update();}
  setTourButton();
  if(s.initialInspectorOpen)setInspectorOpen(true,{focus:true});
}
function toggleProcessTour(){
  if(!processTour){startProcessTour();return;}
  processTour.paused=!processTour.paused;setTourButton();
  $('sceneStatus').textContent=processTour.paused?'PROCESS TOUR PAUSED':'PROCESS TOUR RUNNING';
  if(!processTour.paused)showTourCard(processTour.step,processTour.phase==='inspect'?'กำลังอธิบายชิ้นส่วน':'กำลังดำเนินกระบวนการ',processTour.step?.component?.parts[processTour.partIndex]||null);
}
function updateProcessTour(dt){
  const s=processTour;if(!s||s.paused)return;
  s.elapsed+=dt*(s.speed||1);
  const raw=Math.min(1,s.elapsed/s.duration);
  // Move the camera only when entering a machine or returning to the overview.
  // Explode, inspect, hold, and collapse are explanation phases: keep the inspection
  // framing completely still while the highlighted part and text change.
  if(s.phase==='move'||s.phase==='return'){
    const e=raw*raw*(3-2*raw);
    camera.position.lerpVectors(s.fromPosition,s.toPosition,e);
    controls.target.lerpVectors(s.fromTarget,s.toTarget,e);
    camera.lookAt(controls.target);
  }
  // OrbitControls is intentionally not updated during the tour: it must not move the camera
  // while an equipment assembly is being explained.
  if(raw<1)return;
  if(s.phase==='move'){
    if(s.step.kind==='waste'){
      s.phase='hold';s.elapsed=0;s.duration=5.5;
      showTourCard(s.step,'สาธิตการรับและเทขยะ',null);
    }else{
      s.phase='overview';s.elapsed=0;s.duration=4.8;
      showTourCard(s.step,'อธิบายภาพรวมเครื่องจักร',null);
    }
  }else if(s.phase==='overview'){
    setExplodedPartTargets(s.step.component,1.08);
    s.phase='explode';s.elapsed=0;s.duration=1.15;
    showTourCard(s.step,'กำลังแยกชิ้นส่วนเครื่องจักร',null);
  }else if(s.phase==='explode'){
    s.phase='inspect';s.elapsed=0;s.duration=4.8;s.partIndex=0;
    const part=s.step.component.parts[0]||null;setTourPartHighlight(part);
    showTourCard(s.step,'อธิบายชิ้นส่วน 1 / '+s.step.component.parts.length,part);
  }else if(s.phase==='inspect'){
    // Keep the camera at the same close-up for every part. Only change the highlighted part
    // and its explanation; do not start zooming out until the final part has finished.
    s.partIndex++;
    if(s.partIndex<s.step.component.parts.length){
      s.elapsed=0;s.duration=4.8;
      const part=s.step.component.parts[s.partIndex];setTourPartHighlight(part);
      showTourCard(s.step,'อธิบายชิ้นส่วน '+(s.partIndex+1)+' / '+s.step.component.parts.length,part);
    }else{
      restoreComponentPartPositions(s.step.component);beginSceneFade(0,.82);
      s.phase='collapse';s.elapsed=0;s.duration=1.05;
      showTourCard(s.step,'อธิบายครบแล้ว · ประกอบชิ้นส่วนกลับ',null);
    }
  }else if(s.phase==='hold'){
    // Keep the camera at this equipment's inspection distance, then glide directly
    // to the next equipment. No separate zoom-out/zoom-in pair between steps.
    beginTourStep(s.index+1);
  }else if(s.phase==='collapse'){
    beginTourStep(s.index+1);
  }else if(s.phase==='return'){
    camera.position.copy(s.initialPosition);controls.target.copy(s.initialTarget);
    controls.enableDamping=s.initialDamping;controls.enabled=s.initialEnabled;
    controls.minDistance=s.initialMinDistance;controls.maxDistance=s.initialMaxDistance;
    restoreSceneFadeImmediately();clearTourHighlight();
    s.steps.forEach(step=>{if(step.component)restoreComponentPartPositions(step.component);});
    hallObstructionShell.visible=s.initialHallShellVisible;
    document.documentElement.dataset.processTourCutaway='off';
    delete document.documentElement.dataset.processTourStep;
    processTour=null;setTourButton();syncHallCutawayButton();
    $('process-tour-card').classList.add('hidden');resetTourCard();
    if(s.initialInspectorOpen)setInspectorOpen(true,{focus:true});
    $('timelineProgress').style.width='100%';$('processLabel').textContent='กระบวนการทำงานครบแล้ว';
    $('sceneStatus').textContent='PROCESS TOUR COMPLETE';controls.update();
  }
}

function rotateSelectedPart(axis){
  if(!selectedPart)return;
  if(axis==='reset'){selectedPart.group.rotation.copy(selectedPart.originalRotation);selectedPart.group.userData.targetQuaternion=selectedPart.group.quaternion.clone();return;}
  const amount=axis[0]==='+'?Math.PI/12:-Math.PI/12;
  selectedPart.group.rotation[axis[1]]+=amount;selectedPart.group.userData.targetQuaternion=selectedPart.group.quaternion.clone();
}
document.querySelectorAll('[data-rotate]').forEach(b=>b.addEventListener('click',()=>rotateSelectedPart(b.dataset.rotate)));

document.addEventListener('click',(e)=>{
  const tourControl=e.target.closest('[data-tour-control]');
  if(tourControl){
    const action=tourControl.dataset.tourControl;
    if(action==='prev')navigateProcessTour(-1);
    else if(action==='next')navigateProcessTour(1);
    else if(action==='pause')toggleProcessTour();
    else if(action==='exit')stopProcessTour(true);
    return;
  }
  const tourToggle=e.target.closest('[data-tour-toggle]');
  if(tourToggle){toggleTourCard();return;}
  const lineSelectButton=e.target.closest('[data-line-select]');
  if(lineSelectButton){
    const lineSelect=$('lineSizingLine');
    if(lineSelect)lineSelect.value=lineSelectButton.dataset.lineSelect;
    renderLineSizing();
    return;
  }
  const datasheetActionButton=e.target.closest('[data-datasheet-action]');
  if(datasheetActionButton){
    const key=$('datasheetEquipment')?.value||'blower';
    selectEngineeringAsset(key);
    if(datasheetActionButton.dataset.datasheetAction==='3d')openEngineeringSelectionIn3D();
    else setEngineeringTab('pid');
    return;
  }
  const engineeringTabButton=e.target.closest('[data-engineering-tab]');
  if(engineeringTabButton){setEngineeringTab(engineeringTabButton.dataset.engineeringTab);return;}
  const engineeringAction=e.target.closest('[data-engineering-action]');
  if(engineeringAction){
    const action=engineeringAction.dataset.engineeringAction;
    if(action==='close')closeEngineeringDesk();
    else if(action==='open-3d')openEngineeringSelectionIn3D();
    return;
  }
  const pidInstrumentButton=e.target.closest('[data-pid-instrument]');
  if(pidInstrumentButton){selectEngineeringInstrument(pidInstrumentButton.dataset.pidInstrument);return;}
  const pidAssetButton=e.target.closest('[data-pid-asset]');
  if(pidAssetButton){selectEngineeringAsset(pidAssetButton.dataset.pidAsset);return;}
  const instrumentButton=e.target.closest('[data-instrument]');
  if(instrumentButton){
    const instrument=instruments.find(ins=>ins.tag===instrumentButton.dataset.instrument);
    if(instrument)selectInstrument(instrument);
    return;
  }
  const engineControlButton=e.target.closest('[data-engine-control]');
  if(engineControlButton){
    const action=engineControlButton.dataset.engineControl;
    if(action==='start')requestEngineStart();
    else if(action==='stop')requestEngineStop();
    else if(action==='reset')resetEngineTrip();
    return;
  }
  const explodedNav=e.target.closest('[data-exploded-nav]');
  if(explodedNav){
    const action=explodedNav.dataset.explodedNav;
    if(action==='prev')navigateExplodedComponent(-1);
    else if(action==='next')navigateExplodedComponent(1);
    else if(action==='close')exitExploded();
    return;
  }
  const componentBtn=e.target.closest('[data-component]');
  if(componentBtn){const c=components.find(x=>x.id===componentBtn.dataset.component);if(c)selectComponent(c);return;}
  const guideBtn=e.target.closest('[data-guide]');
  if(guideBtn){const c=components.find(x=>x.id===guideBtn.dataset.guide);if(c)selectComponent(c);return;}
  const partBtn=e.target.closest('[data-part]');
  if(partBtn&&exploded){const c=components.find(x=>x===selected);const p=c?.parts.find(x=>x.id===partBtn.dataset.part);if(p){updatePartPanel(p);focusPart(p);}return;}
  const button=e.target.closest('[data-action]');
  if(!button)return;
  const action=button.dataset.action;
  if(action==='panel'){toggleInspectorPanel();return;}
  if(action==='panel-close'){setInspectorOpen(false,{restoreFocus:true});return;}
  if(action==='fullscreen'){toggleAppFullscreen();return;}
  if(action==='engineering')openEngineeringDesk();
  if(action==='walk')enterWalkMode();
  if(action==='walk-exit')exitWalkMode();
  if(action==='walk-interact')inspectInFront();
  if(action==='view-first')setWalkView('first');
  if(action==='view-third')setWalkView('third');
  if(action==='overview'){if(walkMode)exitWalkMode();exitExploded();clearInstrumentHelper();selectedInstrument=null;updateComponentPanel(null);setView('fit');}
  if(action==='explode'){if(exploded)exitExploded();else enterExploded(selected);}
  if(action==='labels')setLabels(!labelsOn);
  if(action==='wall-cutaway'){toggleHallCutaway();return;}
  if(action==='tour')toggleProcessTour();
  if(action==='reset'){stopProcessTour(false);if(walkMode)exitWalkMode();exitExploded();clearInstrumentHelper();selectedInstrument=null;updateComponentPanel(null);setView('fit');}
  if(action==='top'||action==='side')setView(action);
  if(action==='focus'){if(exploded&&selectedPart)focusPart(selectedPart);else focusComponent(selected);}
  if(action==='play'){playing=!playing;$('playButton').innerHTML=playing?'<span>Ⅱ</span> หยุดภาพเคลื่อนไหว':'<span>▶</span> เล่นภาพเคลื่อนไหว';$('sceneStatus').textContent=playing?'ANIMATION RUNNING':'ANIMATION PAUSED';}
  if(action==='reset-sim')resetSimulation();
});

document.addEventListener('input',event=>{
  if(event.target.matches('[data-line-sizing]'))renderLineSizing();
});
document.addEventListener('change',event=>{
  if(event.target.id==='lineSizingLine')renderLineSizing();
  if(event.target.id==='datasheetEquipment')renderEquipmentDatasheet();
  if(event.target.id==='tourSpeed'&&processTour){
    processTour.speed=THREE.MathUtils.clamp(Number(event.target.value)||1,.5,2);
    document.documentElement.dataset.processTourSpeed=String(processTour.speed);
  }
});
window.addEventListener('keydown',event=>{
  if(!processTour)return;
  const target=event.target;
  if(target instanceof HTMLElement&&target.matches('input,textarea,select,[contenteditable="true"]'))return;
  if(event.code==='ArrowLeft'){event.preventDefault();navigateProcessTour(-1);}
  else if(event.code==='ArrowRight'){event.preventDefault();navigateProcessTour(1);}
  else if(event.code==='Space'){event.preventDefault();toggleProcessTour();}
  else if(event.code==='Escape'){event.preventDefault();stopProcessTour(true);}
});

const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
let pointerDown=null;
renderer.domElement.addEventListener('pointerdown',e=>{pointerDown={x:e.clientX,y:e.clientY};});
renderer.domElement.addEventListener('pointerup',e=>{
  if(walkMode){pointerDown=null;return;}
  if(!pointerDown||Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)>5){pointerDown=null;return;}
  pointerDown=null;
  const rect=renderer.domElement.getBoundingClientRect();
  pointer.x=((e.clientX-rect.left)/rect.width)*2-1;
  pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
  raycaster.setFromCamera(pointer,camera);
  if(exploded&&selected){
    const hits=raycaster.intersectObject(selected.group,true);
    if(hits.length){
      let obj=hits[0].object,p=obj.userData.partRef;
      while(!p&&obj.parent){obj=obj.parent;p=obj.userData.partRef;}
      if(p){updatePartPanel(p);focusPart(p);}
    }
  }else{
    const hits=raycaster.intersectObjects([...components.map(c=>c.group),...environmentHitTargets],true);
    if(hits.length){
      const hit=hits[0].object;
      let instrument=hit.userData.instrumentRef;
      let node=hit;
      while(!instrument&&node.parent){node=node.parent;instrument=node.userData.instrumentRef;}
      if(instrument)selectInstrument(instrument);
      else{const c=hit.userData.componentRef;if(c)selectComponent(c);}
    }
  }
});

function addSelectionHelper(){
  if(boxHelper){scene.remove(boxHelper);boxHelper=null;}
  if(selectedPart&&exploded){
    boxHelper=new THREE.BoxHelper(selectedPart.group,new THREE.Color('#5de0b4'));
    boxHelper.material.depthTest=false;boxHelper.material.transparent=true;boxHelper.material.opacity=.85;
    scene.add(boxHelper);
  }
}

// update the initial inspector and simulation
setLabels(false);updateMetrics();updateComponentPanel(null);
document.documentElement.dataset.hallCutaway='off';syncHallCutawayButton();

if(storyEmbedMode){
  hallObstructionShell.visible=false;
  instrumentTagObjects.forEach(object=>{
    object.visible=false;
    if(object.element)object.element.style.display='none';
  });
  document.documentElement.dataset.storyScene='cutaway';
  camera.position.set(68,50,-82);
  controls.target.set(-11,.65,0);
  controls.update();
  controls.autoRotateSpeed=.48;
  controls.addEventListener('start',()=>{
    clearStoryAutoRotateTimer();
    setStoryAutoRotate(false);
  });
  controls.addEventListener('end',()=>scheduleStoryAutoRotateResume());
  renderer.domElement.addEventListener('wheel',()=>{
    clearStoryAutoRotateTimer();
    setStoryAutoRotate(false);
    scheduleStoryAutoRotateResume(2100);
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden'){
      clearStoryAutoRotateTimer();
      setStoryAutoRotate(false);
    }else{
      scheduleStoryAutoRotateResume(500);
    }
  });
  setStoryAutoRotatePreference(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

if(document.documentElement.classList.contains('embed-mode')){
  window.addEventListener('message',event=>{
    if(event.source!==window.parent||event.origin!==window.location.origin)return;
    if(event.data?.type==='lfg-story-rotate'){setStoryAutoRotatePreference(event.data.enabled===true);return;}
    if(event.data?.type==='lfg-builder-labels'){setLabels(event.data.enabled===true);return;}
    if(event.data?.type==='lfg-builder-route'){
      setBuilderRouteHighlights(Array.isArray(event.data.main)?event.data.main:[],Array.isArray(event.data.branch)?event.data.branch:[]);
      return;
    }
    if(event.data?.type==='lfg-builder-overview'){
      clearBuilderRouteHighlights();beginStoryOverviewMove();document.documentElement.dataset.builderFocus='overview';return;
    }
    if(event.data?.type==='lfg-builder-focus'){
      const target=String(event.data.target||'');
      if(!['landfill','pipe','blower','treatment','flare','engine','transformer'].includes(target))return;
      document.documentElement.dataset.builderFocus=target;beginStoryCameraMove(target);return;
    }
    if(event.data?.type==='lfg-story-focus'){
      const target=String(event.data.target||'');
      if(!['landfill','treatment','engine'].includes(target))return;
      beginStoryCameraMove(target);
    }
  });
}

// Viewport sizing and animation
const clock=new THREE.Clock();
let lastBuilderRenderTime=0;
function updateAlarmBeacon(time){
  if(!alarmBeacon)return;
  const blink=.18+.82*(Math.sin(time*8)>0?1:0);
  alarmBeacon.red.material.emissiveIntensity=currentAlarmSeverity==='critical'?blink:.05;
  alarmBeacon.amber.material.emissiveIntensity=currentAlarmSeverity==='warning'?blink:currentAlarmSeverity==='critical'?.22:.04;
  alarmBeacon.green.material.emissiveIntensity=currentAlarmSeverity==='normal'?.9:.04;
}
function resize(){
  const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  if(!Number.isFinite(w)||!Number.isFinite(h))return;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);labelRenderer.setSize(w,h);
}
let resizeQueued=false;
function scheduleResize(){
  if(resizeQueued)return;
  resizeQueued=true;
  requestAnimationFrame(()=>{
    resizeQueued=false;
    resize();
  });
}
window.addEventListener('resize',scheduleResize,{passive:true});
window.addEventListener('orientationchange',scheduleResize,{passive:true});
window.visualViewport?.addEventListener('resize',scheduleResize,{passive:true});
window.visualViewport?.addEventListener('scroll',scheduleResize,{passive:true});
if(typeof ResizeObserver==='function'){
  const viewportResizeObserver=new ResizeObserver(scheduleResize);
  viewportResizeObserver.observe(host);
}
resize();
let frames=0,lastFps=performance.now();
function animate(timestamp=performance.now()){
  requestAnimationFrame(animate);
  // Keep the embedded Builder responsive on mid-range devices; standalone Lab
  // retains the browser's full refresh rate.
  if(builderEmbedMode&&timestamp-lastBuilderRenderTime<1000/30)return;
  lastBuilderRenderTime=timestamp;
  const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
  updateSceneFade(dt);
  if(!walkMode&&!processTour&&!storyCameraTransition)controls.update();
  updateStoryCameraTransition(dt);
  if(walkTransition){
    walkTransition.elapsed+=dt;const raw=Math.min(1,walkTransition.elapsed/walkTransition.duration),eased=raw*raw*(3-2*raw);
    camera.position.lerpVectors(walkTransition.fromPosition,walkTransition.toPosition,eased);
    camera.quaternion.slerpQuaternions(walkTransition.fromQuaternion,walkTransition.toQuaternion,eased);
    if(raw>=1)walkTransition=null;
  }
  if(walkMode&&!walkTransition)moveWalkPlayer(dt,t);
  npcActors.forEach(actor=>animateHumanoid(actor,t,dt));
  updateEngineControl(dt);
  updateProcessTour(dt);
  if(playing){
    updateLandfillDumpTruck(t);
    particles.forEach(p=>{const speed=p.speed||.04;p.mesh.position.copy(p.curve.getPointAt((t*speed+p.offset)%1));});
    const flare=components.find(c=>c.id==='flare');
    if(flare?.flame){flare.flame.scale.y=.92+Math.sin(t*8)*.12;flare.flameInner.scale.y=.9+Math.sin(t*10+1)*.1;}
    carActors.forEach(a=>{
      const u=(t*a.speed+a.offset)%1;
      const point=a.curve.getPointAt(u),tangent=a.curve.getTangentAt(u);
      a.group.position.set(point.x,-.49,point.z);
      a.group.rotation.y=Math.atan2(tangent.x,tangent.z)+(a.modelLoaded?Math.PI:0);
    });
    if(!exploded){
      components.find(c=>c.id==='blower')?.spinPart?.group.rotateX(dt*1.7);
      if(engineControlState==='running')components.find(c=>c.id==='engine')?.spinPart?.group.rotateX(dt*1.2);
    }
  }
  components.forEach(c=>c.parts.forEach(p=>{
    if(p.targetPosition)p.group.position.lerp(p.targetPosition,1-Math.pow(.002,dt));
    if(p.group.userData.targetQuaternion)p.group.quaternion.slerp(p.group.userData.targetQuaternion,1-Math.pow(.002,dt));
  }));
  if(boxHelper&&selectedPart)boxHelper.update();
  if(instrumentHelper)instrumentHelper.update();
  updateAlarmBeacon(t);
  updateTourHighlights(t);
  updateBuilderRouteHighlights();
  renderer.render(scene,camera);labelRenderer.render(scene,camera);
  frames++;const now=performance.now();
  if(now-lastFps>1000){$('fps').textContent=String(Math.min(60,Math.round(frames*1000/(now-lastFps))));frames=0;lastFps=now;}
}
if(coreWorldAssetsPending===0)$('loading').classList.add('hidden');
animate();

if(new URLSearchParams(location.search).get('tour')==='1'){
  let tourWaitCount=0;
  const startRequestedTour=()=>{
    const loading=$('loading');
    if(loading&&!loading.classList.contains('hidden')&&tourWaitCount++<60){
      window.setTimeout(startRequestedTour,250);
      return;
    }
    startProcessTour();
  };
  window.setTimeout(startRequestedTour,500);
}

