import * as T from './three.module.min.js';
import {World,Body,Vec3,Sphere,Box,SAPBroadphase} from './cannon-es-0.20.0.js';

const renderer = new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene = new T.Scene();
scene.background = new T.Color(0xb8e8f2);
scene.fog = new T.FogExp2(0xb8e8f2,.012);
const camera = new T.PerspectiveCamera(55,1,.1,180);
scene.add(new T.HemisphereLight(0xfff6df,0xaec6bb,2.3));
const sun = new T.DirectionalLight(0xffdfac,2);
sun.position.set(-6,12,5);
scene.add(sun);
function shape(geometry,color,x,y,z,parent=scene){
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,flatShading:true}));
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
function box(w,h,d,color,x,y,z,parent){
  return shape(new T.BoxGeometry(w,h,d),color,x,y,z,parent);
}
box(220,.3,220,0x8cc57c,0,-.17,0);
// Three avenues meet four cross streets. Leave the intersections clear.
const avenues=[-28,-4,24], streets=[-36,-12,10,34];
for(const x of avenues){
  box(7,.08,77,0x495968,x,.01,-1);
  for(let z=-38;z<38;z+=4){
    if(streets.every(cross=>Math.abs(cross-z)>4)) box(.14,.04,1.8,0xffdf88,x,.07,z);
  }
}
for(const z of streets){
  box(59,.09,7,0x495968,-2,.015,z);
  for(let x=-31;x<28;x+=4){
    if(avenues.every(cross=>Math.abs(cross-x)>4)) box(1.8,.04,.14,0xffdf88,x,.07,z);
  }
}
// A diagonal shortcut connects opposite corners of the central block.
const shortcut=box(5,.08,Math.hypot(28,22),0x667887,10,.01,-1);
shortcut.rotation.y=Math.atan2(28,22);
// The perimeter road rejoins the grid at both ends and via two side streets.
const perimeter=new T.CurvePath();
let roadPoint=new T.Vector3(-28,0,-45);
function roadLine(x,z){
  const end=new T.Vector3(x,0,z);
  perimeter.add(new T.LineCurve3(roadPoint,end));
  roadPoint=end;
}
function roadBend(cx,cz,x,z){
  const end=new T.Vector3(x,0,z);
  perimeter.add(new T.QuadraticBezierCurve3(roadPoint,new T.Vector3(cx,0,cz),end));
  roadPoint=end;
}
roadLine(32,-45); roadBend(44,-45,44,-33);
roadLine(44,33); roadBend(44,45,32,45);
roadLine(-32,45); roadBend(-44,45,-44,33);
roadLine(-44,-33); roadBend(-44,-45,-32,-45); roadLine(-28,-45);
const roadLength=perimeter.getLength();
const roadEdges=[];
for(let i=0;i<=200;i++){
  const t=i/200, middle=perimeter.getPoint(t), tangent=perimeter.getTangent(t);
  roadEdges.push([-3,3].map(side=>[middle.x+side*tangent.z,.048,middle.z-side*tangent.x]));
  if(i%4===0 && i<200){
    const stripe=box(.13,.015,1.7,0xffdf88,middle.x,.062,middle.z);
    stripe.rotation.y=Math.atan2(tangent.x,tangent.z);
  }
}
panels(roadEdges,0x495968,scene);
box(20,.09,6,0x495968,34,.008,10);
box(16,.09,6,0x495968,-36,.008,-12);
for(const x of [-28,24]){
  box(7,.08,11,0x495968,x,.01,39.5);
  box(7,.08,9,0x495968,x,.01,-40.5);
}

// Outer boulevards and four links to the city ring.
for(const side of [-1,1]){
  box(139,.08,7,0x495968,0,.01,side*66);
  box(7,.08,125,0x495968,side*66,.01,0);
  box(22,.08,6,0x495968,side*55,.01,side===1?10:-12);
  box(7,.08,21,0x495968,side===1?24:-28,.01,side*55.5);
  for(let i=-60;i<=60;i+=5){
    if(Math.abs(i-(side===1?24:-28))>4) box(2,.02,.16,0xffdf88,i,.062,side*66);
    if(Math.abs(i-(side===1?10:-12))>4) box(.16,.02,2,0xffdf88,side*66,.062,i);
  }
}

// Low-rise blocks face the outer avenues. Keep their solid footprints
// alongside their rendered dimensions for vehicle contact.
const buildings=[];
for(const [x,z,w,d,h,color] of [
  [34,-24,7,10,6,0xc77256],[34,-6,8,11,9,0x7895aa],
  [34,24,7,12,5,0xe4b478],[-36,-26,6,8,7,0x849a87],
  [-36,5,6,10,5,0xb87a64],[-36,24,6,11,8,0x849bad]
]){
  box(w+2,.18,d+2,0xd3cbbb,x,.04,z);
  box(w,h,d,color,x,h/2,z);
  box(w+.4,.25,d+.4,0x485b65,x,h,z);
  for(let y=1.7;y<h-.4;y+=2.3){
    box(w+.04,.85,d*.8,0x38596b,x,y,z);
  }
  buildings.push({x,z,w,d,h});
}
for(const [x,z] of [[38,10],[-40,-12],[24,39],[-28,-40]]){
  const alongZ=x===24 || x===-28;
  for(let i=-2;i<=2;i++){
    box(alongZ?.6:2,.02,alongZ?2:.6,0xf0ece0,
      x+(alongZ?i*1.15:0),.078,z+(alongZ?0:i*1.15));
  }
  const poleX=x+(alongZ?4:0), poleZ=z+(alongZ?0:4);
  box(.16,3.8,.16,0x4e616c,poleX,1.9,poleZ);
  box(alongZ?1.3:.55,.18,alongZ?.55:1.3,0xffe4ac,
    poleX-(alongZ?.5:0),3.8,poleZ-(alongZ?0:.5));
}

const traffic=[0x397ad9,0xffb83e,0x755ec0,0x36978d].map((color,i)=>{
  const model=new T.Group();
  scene.add(model);
  box(1.7,.58,3.35,color,0,.68,0,model);
  box(1.42,.54,1.58,0x344c5d,0,1.20,.10,model);
  box(1.45,.10,1.6,color,0,1.51,.10,model);
  for(const side of [-1,1]){
    box(.40,.13,.05,0xfff1b5,side*.54,.78,1.68,model);
    box(.42,.13,.05,0xff4949,side*.54,.78,-1.68,model);
    for(const z of [-1.04,1.04]){
      shape(new T.CylinderGeometry(.35,.35,.2,10),0x25313a,side*.83,.35,z,model).rotation.z=Math.PI/2;
    }
  }
  return {model,progress:i/4,direction:i%2===0?1:-1};
});
const trafficPoint=new T.Vector3(),trafficHeading=new T.Vector3();
function advanceTraffic(dt){
  for(const vehicle of traffic){
    vehicle.progress=(vehicle.progress+vehicle.direction*6*dt/roadLength+1)%1;
    perimeter.getPoint(vehicle.progress,trafficPoint);
    perimeter.getTangent(vehicle.progress,trafficHeading).multiplyScalar(vehicle.direction);
    vehicle.model.position.set(trafficPoint.x-1.45*trafficHeading.z,.055,trafficPoint.z+1.45*trafficHeading.x);
    vehicle.model.rotation.y=Math.atan2(trafficHeading.x,trafficHeading.z);
  }
}

// Jump approaches need higher crossbars for a full-speed crossing.
const route=[[24,-12,6],[-4,-12],[-28,-12],[-28,34,8],[-4,34],[-4,-36,8],[24,-36],[24,10,6],[-4,-12]];
let checkpoint=0;
const gate=new T.Group();
scene.add(gate);
const posts=[-3,3].map(x=>box(.26,1,.26,0xffae23,x,0,0,gate));
const crossbar=box(6.3,.45,.4,0xffae23,0,0,0,gate);
const mission=document.querySelector('#mission');
const scoreDisplay=document.querySelector('#score');
let score=0, missionTimer, collisionCooldown=0;
const approachArrow=shape(new T.ConeGeometry(.85,2,3),0xffdf42,0,.13,-4.5,gate);
approachArrow.rotation.x=Math.PI/2;
approachArrow.scale.z=.04;
function showMission(){
  clearTimeout(missionTimer);
  const heading=document.createElement('strong');
  heading.textContent=score ? '+100 points · Next mission' : 'Mission · 100 points';
  mission.replaceChildren(heading,'Follow the gold arrow through gate '+(checkpoint+1)+'.');
  mission.hidden=false;
  missionTimer=setTimeout(()=>mission.hidden=true,4200);
}
function flashMission(text){
  clearTimeout(missionTimer);
  const heading=document.createElement('strong');
  heading.textContent=text;
  mission.replaceChildren(heading);
  mission.hidden=false;
  missionTimer=setTimeout(()=>mission.hidden=true,2200);
}
function placeGate(){
  const [x,z,barHeight=3.5]=route[checkpoint];
  crossbar.position.y=barHeight;
  for(const post of posts){
    post.position.y=barHeight/2;
    post.scale.y=barHeight;
  }
  const last=score===0 ? [23,8] : route[(checkpoint+route.length-1)%route.length];
  gate.position.set(x,0,z);
  gate.rotation.y=Math.atan2(x-last[0],z-last[1]);
  showMission();
}
placeGate();
for(let i=0;i<44;i++){
  const angle=i*2.4, radius=109+(i%5)*3;
  const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
  box(.8,2,.8,0xab7654,x,1,z);
  shape(new T.ConeGeometry(2.3,5,7),0x358b70,x,4,z);
}
for(let i=0;i<12;i++){
  const x=(i%2?1:-1)*14,z=Math.floor(i/2)*8-20;
  if(x===14 && z>=20) continue;
  box(1,.18,1,0xff923d,x,.18,z);
  shape(new T.ConeGeometry(.42,1.25,12),0xff793d,x,.85,z);
}
const car=new T.Group();
scene.add(car);
car.position.set(23,.06,8);
// Cross sections run from the nose to the tail in local driving coordinates.
function panels(sections,color,parent){
  const vertices=[];
  for(let i=1;i<sections.length;i++){
    const [front,back]=sections.slice(i-1,i+1);
    vertices.push(front[0],front[1],back[0],front[1],back[1],back[0]);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));
  geometry.computeVertexNormals();
  const mesh=shape(geometry,color,0,0,0,parent);
  mesh.material.side=T.DoubleSide;
  return mesh;
}
const coupe=new T.Group();
car.add(coupe);

// Each station defines lengthwise position, half-width and shoulder height.
const shoulders=[[-2.28,.78,.56],[-1.94,1.04,.80],[-1.0,1.13,.93],
  [.55,1.12,.99],[1.58,1.15,.94],[2.1,1.02,.85]];
for(const side of [-1,1]){
  panels(shoulders.map(([z,w,h])=>[[side*w,h,z],[side*(w-.09),.37,z]]),0xc91c2a,coupe);
  panels(shoulders.map(([z,w,h])=>[[side*(w-.09),.37,z],[side*(w-.12),.28,z]]),0x202936,coupe);
}
panels(shoulders.map(([z,w,h])=>[[-w,h,z],[w,h,z]]),0xf33239,coupe);
for(const [z,w,h] of [shoulders[0],shoulders.at(-1)]){
  panels([[[-w+.09,.36,z],[w-.09,.36,z]],[[-w,h,z],[w,h,z]]],0xd82332,coupe);
}
const coupeWheels=[];
const cabin=[[-.98,.89,.94],[-.32,.77,1.51],[.47,.76,1.53],[1.27,.92,.98]];
for(let i=1;i<cabin.length;i++){
  panels(cabin.slice(i-1,i+1).map(([z,w,h])=>[[-w,h,z],[w,h,z]]),
    i===2?0xff3940:0x253e50,coupe);
}
for(const side of [-1,1]){
  panels(cabin.map(([z,w,h])=>[[side*w,h,z],[side*.94,.95,z]]),0x243442,coupe);
  box(.46,.095,.14,0xd6f8ff,side*.64,.65,-2.15,coupe);
  box(.57,.10,.055,0xff5949,side*.61,.75,2.11,coupe);
  box(.08,.21,.14,0x252c34,side*.75,1.03,1.84,coupe);
  for(const z of [-1.36,1.32]){
    const axle=new T.Group();
    axle.position.set(side*1.06,.46,z);
    coupe.add(axle);
    const wheel=new T.Group();
    axle.add(wheel);
    shape(new T.CylinderGeometry(.46,.46,.32,20),0x1e242a,0,0,0,wheel).rotation.z=Math.PI/2;
    shape(new T.CylinderGeometry(.31,.31,.34,16),0x434f5c,0,0,0,wheel).rotation.z=Math.PI/2;
    for(let spoke=0;spoke<3;spoke++){
      box(.035,.53,.055,0xcbd4da,side*.18,0,0,wheel).rotation.x=spoke*Math.PI/3;
    }
    coupeWheels.push({axle,wheel,front:z<0});
  }
}
box(2.26,.09,.33,0x27333d,0,1.17,1.84,coupe);
box(.9,.14,.05,0x27333d,0,.45,-2.29,coupe);
// Rear-bottom engine mount: one large and one small rotor joined by a belt.
const engine=new T.Group();
engine.position.set(0,.42,2.0);
engine.scale.setScalar(.45);
coupe.add(engine);
box(1.7,.4,.4,0x33424f,0,0,0,engine);
box(1.5,.12,.32,0x8d99a4,0,.26,0,engine);
for(const side of [-1,1]) box(.1,.32,.34,0x1c242c,side*.78,0,0,engine);
function gearGeometry(radius,teeth,depth){
  const gearShape=new T.Shape();
  const inner=radius*.8;
  const step=Math.PI*2/teeth;
  for(let i=0;i<teeth;i++){
    const base=i*step;
    [[base,inner],[base+step*.16,radius],[base+step*.34,radius],[base+step*.5,inner]].forEach(([ang,r],index)=>{
      const px=Math.cos(ang)*r, py=Math.sin(ang)*r;
      if(i===0&&index===0) gearShape.moveTo(px,py);
      else gearShape.lineTo(px,py);
    });
  }
  gearShape.closePath();
  const hole=new T.Path();
  hole.absarc(0,0,radius*.3,0,Math.PI*2,true);
  gearShape.holes.push(hole);
  return new T.ExtrudeGeometry(gearShape,{depth,bevelEnabled:false,curveSegments:16});
}
const engineRotors=[];
for(const [x,radius,teeth] of [[-.34,.30,12],[.40,.17,9]]){
  const spinner=new T.Group();
  spinner.position.set(x,0,.22);
  engine.add(spinner);
  shape(new T.CylinderGeometry(radius,radius,.2,24),0x6f7982,0,0,0,spinner).rotation.x=Math.PI/2;
  shape(gearGeometry(radius*.9,teeth,.12),0xa7b0b8,0,0,.1,spinner);
  shape(new T.CylinderGeometry(radius*.34,radius*.34,.16,14),0xdde3e7,0,0,.16,spinner).rotation.x=Math.PI/2;
  engineRotors.push({spinner,radius});
}
// A tight closed belt runs around both differently sized pulleys.
const pulleyA={x:-.34,r:.30}, pulleyB={x:.40,r:.17};
const centerDist=pulleyB.x-pulleyA.x;
const tangentCos=(pulleyA.r-pulleyB.r)/centerDist;
const tangentSin=Math.sqrt(1-tangentCos*tangentCos);
const tangentAngle=Math.acos(tangentCos);
const beltPoints=[];
const addBeltPoint=(x,y)=>beltPoints.push(new T.Vector3(x,y,.36));
addBeltPoint(pulleyA.x+pulleyA.r*tangentCos,pulleyA.r*tangentSin);
addBeltPoint(pulleyB.x+pulleyB.r*tangentCos,pulleyB.r*tangentSin);
for(let i=1;i<=24;i++){
  const angle=tangentAngle-2*tangentAngle*i/24;
  addBeltPoint(pulleyB.x+pulleyB.r*Math.cos(angle),pulleyB.r*Math.sin(angle));
}
addBeltPoint(pulleyA.x+pulleyA.r*tangentCos,-pulleyA.r*tangentSin);
for(let i=1;i<40;i++){
  const angle=-tangentAngle-(2*Math.PI-2*tangentAngle)*i/40;
  addBeltPoint(pulleyA.x+pulleyA.r*Math.cos(angle),pulleyA.r*Math.sin(angle));
}
const beltPath=new T.CatmullRomCurve3(beltPoints,true);
const beltCanvas=document.createElement('canvas');
beltCanvas.width=64;
beltCanvas.height=8;
const beltContext=beltCanvas.getContext('2d');
beltContext.fillStyle='#1b2229';
beltContext.fillRect(0,0,64,8);
beltContext.fillStyle='#3d4852';
beltContext.fillRect(0,0,10,8);
const beltTexture=new T.CanvasTexture(beltCanvas);
beltTexture.colorSpace=T.SRGBColorSpace;
beltTexture.wrapS=beltTexture.wrapT=T.RepeatWrapping;
beltTexture.repeat.set(12,1);
const beltMesh=shape(new T.TubeGeometry(beltPath,120,.03,6,true),0xffffff,0,0,0,engine);
beltMesh.material.map=beltTexture;
beltMesh.material.needsUpdate=true;
const pressed=new Set(), pointers=new Map();
// Preserve taps that begin and end between animation frames.
const pendingTaps=new Set();
for(const button of document.querySelectorAll('[data-key]')){
  button.onpointerdown=e=>{
    button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,button.dataset.key);
    pendingTaps.add(button.dataset.key);
    button.classList.add('on');
  };
  button.onpointercancel=()=>pendingTaps.delete(button.dataset.key);
  button.onlostpointercapture=e=>{
    pointers.delete(e.pointerId);
    button.classList.toggle('on',[...pointers.values()].includes(button.dataset.key));
  };
}
onkeydown=e=>{if(e.target.tagName!=='INPUT' && e.key.startsWith('Arrow')){e.preventDefault();pressed.add(e.key)}};
onkeyup=e=>pressed.delete(e.key);
function releaseControls(){
  pressed.clear();
  pointers.clear();
  pendingTaps.clear();
  document.querySelectorAll('button.on').forEach(button=>button.classList.remove('on'));
}
window.addEventListener('blur',releaseControls);
window.addEventListener('pagehide',releaseControls);
const controller=window.GameController;
const controllerKey={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
const active=key=>Number(pendingTaps.has(key)||pressed.has(key)||[...pointers.values()].includes(key)||(controller&&controller.state[controllerKey[key]]));
onresize=()=>{
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
};
onresize();
const clock=new T.Clock(), offset=new T.Vector3(), target=new T.Vector3();
const fuelCapacity=50;
let speed=0, fuel=fuelCapacity, wasRefueling=false;
const status=document.querySelector('output');
const navigation=document.querySelector('#navigation');
const navArrow=document.createElement('span');
navArrow.className='nav-arrow';
const navText=document.createTextNode('');
navigation.replaceChildren(navArrow,navText);
// Fuel station: a red tank and pump replace the old charging pad.
const fuelStation=new T.Group();
fuelStation.position.set(31,0,8);
scene.add(fuelStation);
box(4,.08,6,0x3a434c,0,.04,0,fuelStation);
const fuelTank=shape(new T.CylinderGeometry(1.05,1.05,3.4,16),0xd94a3d,0,1.25,-2.3,fuelStation);
fuelTank.rotation.z=Math.PI/2;
for(const x of [-1.1,1.1]) box(.16,1.25,.2,0x2b333b,x,.62,-2.3,fuelStation);
box(.7,1.6,.55,0xe6e9ec,1.8,.8,1.8,fuelStation);
box(.55,.5,.06,0x1f6f9c,1.8,1.25,2.08,fuelStation);
box(.12,.7,.12,0x242b32,1.8,.35,1.8,fuelStation);

const signCanvas=document.createElement('canvas');
signCanvas.width=384;
signCanvas.height=96;
const signContext=signCanvas.getContext('2d');
signContext.fillStyle='#8c2f27';
signContext.fillRect(0,0,384,96);
signContext.fillStyle='white';
signContext.textAlign='center';
signContext.textBaseline='middle';
let signFont=52;
do{
  signContext.font=`bold ${signFont}px system-ui`;
  signFont-=2;
}while(signContext.measureText('FUEL').width>344 && signFont>18);
signContext.fillText('FUEL',192,50);
const signTexture=new T.CanvasTexture(signCanvas);
signTexture.colorSpace=T.SRGBColorSpace;
const fuelSign=new T.Sprite(new T.SpriteMaterial({map:signTexture}));
fuelSign.scale.set(2.4,.6,1);
fuelSign.position.set(fuelStation.position.x+2.8,1.45,fuelStation.position.z+2.2);
scene.add(fuelSign);
box(.12,1.45,.12,0x8c2f27,fuelSign.position.x,.725,fuelSign.position.z);

const settings=document.querySelector('#settings');
const cameraButton=document.querySelector('#camera-toggle');
cameraButton.onclick=()=>{
  settings.hidden=!settings.hidden;
  cameraButton.setAttribute('aria-expanded',String(!settings.hidden));
};
const angle=document.querySelector('#angle'), height=document.querySelector('#height'), distance=document.querySelector('#distance');
const soundButton=document.querySelector('#sound');
let audio, motor, volume, pulse, exhaustFilter, soundEnabled=true;
async function startSound(){
  if(!soundEnabled || audio?.state==="running") return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio){soundButton.textContent='Audio unavailable';soundButton.disabled=true;return;}
  if(!audio){
    audio=new Audio();
    motor=audio.createOscillator();
    motor.frequency.value=95;
    pulse=audio.createOscillator();
    pulse.frequency.value=30;
    const envelope=audio.createGain();
    envelope.gain.value=.7;
    const depth=audio.createGain();
    depth.gain.value=.5;
    pulse.connect(depth).connect(envelope.gain);
    pulse.start();
    // Heavy diesel straight-six: strong low orders give the bus growl.
    const harmonics=new Float32Array([0,.9,.72,.58,.42,.3,.2,.13,.08,.05]);
    motor.setPeriodicWave(audio.createPeriodicWave(new Float32Array(harmonics.length),harmonics));
    exhaustFilter=audio.createBiquadFilter();
    exhaustFilter.type='lowpass';
    exhaustFilter.Q.value=.8;
    const body=audio.createBiquadFilter();
    body.type='peaking';
    body.frequency.value=180;
    body.Q.value=1;
    body.gain.value=6;
    volume=audio.createGain();
    volume.gain.value=0;
    const bassCut=audio.createBiquadFilter();
    bassCut.type='highpass';
    bassCut.frequency.value=70;
    motor.connect(envelope).connect(bassCut).connect(body).connect(exhaustFilter).connect(volume).connect(audio.destination);
    motor.start();
  }
  try { await audio.resume(); } catch { /* Retry on the next user gesture. */ }
}
for(const event of ['pointerdown','pointerup','keydown','click']){
  window.addEventListener(event,e=>{if(e.target!==soundButton) startSound();},{passive:true});
}
function setSound(enabled){
  soundEnabled=enabled;
  if(soundEnabled) startSound();
  else if(volume){
    const now=audio.currentTime;
    const level=volume.gain.value;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setValueAtTime(level,now);
    volume.gain.linearRampToValueAtTime(0,now+.05);
  }
  soundButton.textContent=soundEnabled?'Sound on':'Sound off';
  soundButton.setAttribute('aria-pressed',String(soundEnabled));
}
soundButton.onclick=()=>setSound(!soundEnabled);
function horn(){
  if(!audio||audio.state!=='running') return;
  const now=audio.currentTime;
  const oscillator=audio.createOscillator(),gain=audio.createGain();
  oscillator.type='square';
  oscillator.frequency.setValueAtTime(420,now);
  gain.gain.setValueAtTime(.0001,now);
  gain.gain.exponentialRampToValueAtTime(.12,now+.02);
  gain.gain.exponentialRampToValueAtTime(.0001,now+.24);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);oscillator.stop(now+.26);
}
if(controller){
  controller.on('down',()=>enterDrivingView());
  controller.bind({
    a:pressed=>{if(pressed){startSound();horn();}},
    b:pressed=>{if(pressed)setSound(!soundEnabled);}
  });
}
document.querySelector('#reset-settings').onclick=()=>{
  for(const slider of [angle,height,distance]) slider.value=slider.defaultValue;
  if(!soundButton.disabled) setSound(true);
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    releaseControls();
    if(audio){
      volume.gain.cancelScheduledValues(audio.currentTime);
      volume.gain.setValueAtTime(0,audio.currentTime);
    }
  }
});
const ramps=[{x:24,z:-3,length:12,rise:2.8},{x:-4,z:-25,length:12,rise:3.3}];
function rampHeight(ramp,z){
  const progress=(ramp.z+ramp.length/2-z)/ramp.length;
  return ramp.rise*Math.sin(Math.PI*T.MathUtils.clamp(progress,0,1))**2;
}
for(const ramp of ramps){
  const sections=[];
  for(let i=0;i<=20;i++){
    const z=ramp.z+ramp.length*(.5-i/20);
    const y=.11+rampHeight(ramp,z);
    sections.push([[ramp.x-3.24,y,z],[ramp.x+3.24,y,z]]);
  }
  panels(sections,0xff7216,scene);
  for(const side of [0,1]){
    panels(sections.map(pair=>{
      const [x,y,z]=pair[side];
      return [[x,.05,z],[x,y+.12,z]];
    }),0xffa327,scene);
  }
}
// Sample the same deck triangles for the artwork and the tyres.
// Cannon resolves horizontal chassis motion against the bridge barriers.
// The stunt deck sampler supplies vertical tyre contact, including ramps
// above driveable roads; the loop has its own constrained path.
const chassisWorld=new World();
chassisWorld.broadphase=new SAPBroadphase(chassisWorld);
chassisWorld.defaultContactMaterial.friction=0;
const chassisBody=new Body({mass:1,shape:new Sphere(1.1),fixedRotation:true,linearDamping:0});
chassisBody.linearFactor.set(1,0,1);
chassisWorld.addBody(chassisBody);
function addBridgeRail(a,b){
  const dx=b[0]-a[0],dz=b[2]-a[2];
  const rail=new Body({mass:0,shape:new Box(new Vec3(.12,.48,Math.hypot(dx,dz)/2+.015))});
  rail.position.set((a[0]+b[0])/2,(a[1]+b[1])/2+.36,(a[2]+b[2])/2);
  rail.quaternion.setFromAxisAngle(new Vec3(0,1,0),Math.atan2(dx,dz));
  chassisWorld.addBody(rail);
}
const stuntLanes=[];
function buildStuntLane(stations,railColor=0xffad24,bridge=false){
  const edges=stations.map(({x,z,y,heading,bank=0,halfWidth=3.6})=>{
    return [-1,1].map(side=>[
      x+side*halfWidth*Math.cos(heading), y+side*bank, z+side*halfWidth*Math.sin(heading)
    ]);
  });
  // Narrow strips keep the changing bank smooth across this wide deck.
  // Use the very same triangles for rendering and tyre contact.
  const triangles=[];
  const strips=bridge?8:1;
  for(let j=0;j<strips;j++){
    const strip=strips===1?edges:edges.map(([a,b])=>
      [j/strips,(j+1)/strips].map(t=>a.map((v,k)=>v+(b[k]-v)*t)));
    panels(strip,0xff680c,scene);
    for(let i=1;i<strip.length;i++){
      const [a,b]=strip[i-1], [c,d]=strip[i];
      triangles.push([a,b,c],[b,d,c]);
    }
  }
  if(bridge){
    panels(stations.map(({x,y,z})=>[[x,y-.4,z],[x,y-.02,z]]),0x345c73,scene);
  }
  for(const side of [0,1]){
    panels(edges.map((pair,i)=>{
      const [x,y,z]=pair[side];
      const barrier=bridge && stations[i].guarded;
      if(barrier && i && stations[i-1].guarded) addBridgeRail(edges[i-1][side],pair[side]);
      return [[x,y-.22,z],[x,y+(barrier?.84:.19),z]];
    }),railColor,scene);
  }
  const bounds=new T.Box3();
  const point=new T.Vector3();
  for(const pair of edges){
    for(const vertex of pair) bounds.expandByPoint(point.fromArray(vertex));
  }
  stuntLanes.push({bounds,triangles});
  for(let i=1;i<edges.length;i++){
    const station=stations[i];
    if(i%5===0 && station.y>1){
      const supportHeight=station.y-(bridge?.35:0);
      box(.6,supportHeight,.65,0x345c73,station.x,supportHeight/2,station.z);
    }
  }
}
const climb=[];
for(let i=0;i<=22;i++){
  const t=i/22;
  climb.push({x:-28,z:32-i,y:.11+3.6*(1-Math.cos(Math.PI*t))/2,heading:0,halfWidth:3.6+1.4*t,guarded:i>=18});
}
for(let i=1;i<=24;i++){
  const angle=Math.PI*i/48;
  climb.push({x:-18-10*Math.cos(angle),z:10-10*Math.sin(angle),
    y:3.71,heading:angle,bank:-1.25*Math.sin(angle*2)**2,halfWidth:5,guarded:true});
}
for(let i=1;i<=9;i++){
  climb.push({x:-18+i,z:0,y:3.71+.028*i*i,heading:Math.PI/2,halfWidth:5-1.4*i/9,guarded:i<=3});
}
buildStuntLane(climb,0xffad24,true);
const landing=[];
for(let i=0;i<=15;i++){
  landing.push({x:-4+i,z:0,y:.11+5.1*(1-i/15)**1.5,heading:Math.PI/2});
}
buildStuntLane(landing);
// Two off-road lines between the northern cross streets. Both entrances
// meet the grass, so each course can also be driven in reverse.
const rhythm=[], tabletop=[];
for(let i=0;i<=40;i++){
  const t=i/40, z=-34+20*t;
  rhythm.push({x:-20,z,y:.06+.88*Math.sin(2*Math.PI*t)**2,heading:0});
  const approach=Math.min(1,t/.35,(1-t)/.35);
  tabletop.push({x:6,z,y:.06+2.6*(1-Math.cos(Math.PI*approach))/2,heading:0});
}
buildStuntLane(rhythm);
buildStuntLane(tabletop);
// Northern drag strip. The quadratic takeoff ends with an upward tangent;
// the descending catch deck follows the full-throttle landing trajectory.
const takeoff=[],catchRamp=[];
for(let i=0;i<=20;i++){
  const t=i/20;
  takeoff.push({x:-26+22*t,z:-55,y:.06+3.8*t*t,heading:Math.PI/2});
  catchRamp.push({x:5+20*t,z:-55,y:.06+3.8*(1-t)**1.4,heading:Math.PI/2});
}
buildStuntLane(takeoff,0x37ceeb);
buildStuntLane(catchRamp,0x37ceeb);

// Southern hairpin. A raised 180-degree bend joins parallel approach and
// return lanes, with the outer rail rising progressively around the turn.
const hairpin=[];
for(let i=0;i<=20;i++){
  const t=i/20;
  hairpin.push({x:24-24*t,z:49,y:.06+2*Math.sin(Math.PI*t/2)**2,heading:-Math.PI/2});
}
for(let i=1;i<=40;i++){
  const angle=Math.PI*i/40;
  hairpin.push({x:-5*Math.sin(angle),z:54-5*Math.cos(angle),y:2.06,
    heading:-Math.PI/2-angle,bank:1.2*Math.sin(angle)});
}
for(let i=1;i<=20;i++){
  hairpin.push({x:1.2*i,z:59,y:.06+2*Math.cos(Math.PI*i/40)**2,heading:Math.PI/2});
}
buildStuntLane(hairpin,0xab87ff);

// Eastern S-curves. Derive each cross-section from the centreline tangent.
const slalom=[];
for(let i=0;i<=60;i++){
  const t=i/60, angle=2*Math.PI*t;
  const wave=Math.sin(angle), dx=21*Math.PI*wave*wave*Math.cos(angle);
  slalom.push({x:55+3.5*wave**3,z:13+46*t,y:.06+1.5*wave*wave,
    heading:-Math.atan2(dx,46),bank:.55*wave**3});
}
buildStuntLane(slalom,0x7bdd51);
function stuntHeight(x,z){
  for(const {bounds,triangles} of stuntLanes){
    if(x<bounds.min.x || x>bounds.max.x || z<bounds.min.z || z>bounds.max.z) continue;
    for(const [a,b,c] of triangles){
      const bx=b[0]-a[0], bz=b[2]-a[2], cx=c[0]-a[0], cz=c[2]-a[2];
      const dx=x-a[0], dz=z-a[2], det=bx*cz-bz*cx;
      const u=(dx*cz-dz*cx)/det, v=(bx*dz-bz*dx)/det;
      if(u>=-1e-9 && v>=-1e-9 && u+v<=1+1e-9) return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
    }
  }
  return .06;
}
function trackHeight(x,z){
  const ramp=ramps.find(r=>Math.abs(x-r.x)<=3.24 && Math.abs(z-r.z)<=r.length/2);
  return ramp ? .11+rampHeight(ramp,z) : stuntHeight(x,z);
}
const gravity=9.81;
const wheelbase=2.68;
const physicsStep=1/120;
let verticalSpeed=0, grounded=true, grade=0, steerAngle=0;
const loop=new T.Group();
loop.position.set(12,.06,24);
scene.add(loop);
const loopRadius=4.5;
const loopHalfWidth=3.3;
const laneOffset=4.2;
const fullTurn=2*Math.PI;
// Half a cosine shifts the deck sideways with a horizontal, straight
// tangent at both ends. In reverse the car follows the same strip.
function loopLaneZ(a){
  return -laneOffset*Math.cos(a/2);
}
for(const side of [-1,1]){
  const z=loop.position.z+side*laneOffset;
  box(14,.06,2*loopHalfWidth,0xff680c,12+side*7,.03,z);
  for(const dx of [7,10]){
    for(const edge of [-1,1]){
      const stripe=box(1.2,.014,.2,0xffe29b,12+side*dx,.068,z+edge*.4);
      stripe.rotation.y=-edge*side*.65;
    }
  }
}
const surface=[];
const rails=[[],[]];
for(let i=0;i<=96;i++){
  const angle=i*Math.PI/48;
  const point=(radius,z)=>[radius*Math.sin(angle),loopRadius-radius*Math.cos(angle),loopLaneZ(angle)+z];
  surface.push([point(loopRadius,-loopHalfWidth),point(loopRadius,loopHalfWidth)]);
  for(const [side,z] of [-loopHalfWidth,loopHalfWidth].entries()){
    rails[side].push([point(loopRadius-.12,z),point(loopRadius+.18,z)]);
  }
}
panels(surface,0xff680c,loop);
for(const rail of rails) panels(rail,0xffad24,loop);
for(const x of [-loopRadius,loopRadius]){
  for(const z of [-loopHalfWidth,loopHalfWidth]) box(.22,loopRadius,.22,0x345c73,x,loopRadius/2,z+loopLaneZ(x>0?Math.PI/2:3*Math.PI/2),loop);
}
let loopAngle=null,loopCooldown=0,loopDirection=1;
let lanePosition=0;
const loopForward=new T.Vector3(),loopUp=new T.Vector3(),loopRight=new T.Vector3();
const loopBack=new T.Vector3();
const orientation=new T.Matrix4();
function laneDerivative(a){return laneOffset*.5*Math.sin(a/2);}
function poseOnLoop(){
  const a=loopAngle, dir=loopDirection;
  car.position.set(loop.position.x+dir*loopRadius*Math.sin(a),
    loop.position.y+loopRadius*(1-Math.cos(a)),
    loop.position.z+dir*loopLaneZ(a)+lanePosition);
  loopForward.set(dir*loopRadius*Math.cos(a),loopRadius*Math.sin(a),dir*laneDerivative(a)).normalize();
  loopRight.set(dir*Math.sin(a),-Math.cos(a),0).cross(loopForward).normalize();
  loopUp.crossVectors(loopRight,loopForward);
  orientation.makeBasis(loopRight,loopUp,loopBack.copy(loopForward).negate());
  car.setRotationFromMatrix(orientation);
  coupe.rotation.set(0,0,0);
  verticalSpeed=0;
}
function tryLoopEntry(startX,startZ){
  const dir=Math.sign(car.position.x-startX);
  if(loopCooldown || !grounded || speed<=0 || !dir ||
     (startX-loop.position.x)*dir>0 || (car.position.x-loop.position.x)*dir<=0 ||
     -Math.sin(car.rotation.y)*dir<.85) return;
  const t=(loop.position.x-startX)/(car.position.x-startX);
  const crossZ=startZ+t*(car.position.z-startZ);
  const lateral=crossZ-(loop.position.z+dir*loopLaneZ(0));
  if(Math.abs(lateral)>loopHalfWidth-1.3) return;
  lanePosition=lateral;
  loopDirection=dir;
  speed*=-Math.sin(car.rotation.y)*dir;
  loopAngle=(car.position.x-loop.position.x)*dir/loopRadius;
  poseOnLoop();
}
function driveLoop(dt,throttle){
  const metric=Math.hypot(loopRadius,laneDerivative(loopAngle));
  const incline=loopRadius*Math.sin(loopAngle)/metric;
  const drive=throttle*12*(fuel>0?1:.25)*Math.max(0,1-throttle*speed/16.8);
  speed+=(drive-gravity*incline)*dt;
  const step=speed*dt;
  const next=loopAngle+step/metric;
  loopAngle=T.MathUtils.clamp(next,0,fullTurn);
  poseOnLoop();
  const cosine=Math.cos(loopAngle);
  const end=next>=fullTurn || next<=0;
  const trackSpeed=speed*loopRadius/Math.hypot(loopRadius,laneDerivative(loopAngle));
  if(end || trackSpeed*trackSpeed < -gravity*loopRadius*cosine){
    verticalSpeed=end?0:speed*loopForward.y;
    car.position.x+=loopDirection*(next-loopAngle)*loopRadius;
    car.rotation.set(0,Math.atan2(-loopForward.x,-loopForward.z),0);
    speed*=Math.hypot(loopForward.x,loopForward.z);
    grounded=end;
    grade=0;
    loopAngle=null;
    loopCooldown=1;
  }
  return Math.abs(step);
}
function driveGround(dt,steering,startX,startZ,throttle=0){
  steerAngle=T.MathUtils.damp(steerAngle,steering*.68,14,dt);
  let yawStep=0;
  if(grounded){
    // Opposite pedal input brakes to rest before engaging reverse.
    const braking=throttle*speed<0;
    const limit=(throttle<0?7.5:16.8)*(fuel>0?1:.25);
    const motor=braking?0:throttle*15*Math.max(0,1-Math.abs(speed)/limit);
    const resistance=(braking?17:.48)+.003*speed*speed;
    const incline=gravity*grade/(1+grade*grade);
    const driven=speed+(motor-incline)*dt;
    speed=Math.sign(driven)*Math.max(0,Math.abs(driven)-resistance*dt);
    // Bicycle steering model, limited by the tyres' lateral acceleration.
    const onBridgeBend=car.position.y>2.3 && startX<=-17 && startZ<=12 &&
      startZ>=-5 && Math.abs(Math.hypot(startX+18,startZ-10)-10)<5;
    const gripLimit=(onBridgeBend?24:10)/Math.max(.1,Math.abs(speed));
    const yawRate=T.MathUtils.clamp(speed*Math.tan(steerAngle)/wheelbase,-gripLimit,gripLimit);
    yawStep=yawRate*dt;
  }
  const heading=car.rotation.y+yawStep/2;
  chassisBody.position.set(startX,car.position.y+.65,startZ);
  chassisBody.aabbNeedsUpdate=true;
  chassisWorld.broadphase.dirty=true;
  chassisBody.velocity.set(-Math.sin(heading)*speed,0,-Math.cos(heading)*speed);
  chassisWorld.step(dt);
  car.position.x=chassisBody.position.x;
  car.position.z=chassisBody.position.z;
  car.rotation.y+=yawStep;
  if(chassisWorld.contacts.length){
    // A glancing contact follows the rail. A head-on contact sheds speed.
    const {x,z}=chassisBody.velocity;
    const along=-x*Math.sin(heading)-z*Math.cos(heading);
    if(along*speed>0 && Math.abs(along)>.5){
      const sign=Math.sign(speed);
      car.rotation.y=Math.atan2(-x*sign,-z*sign);
      speed=sign*Math.min(Math.abs(speed),Math.hypot(x,z));
    } else {
      speed=0;
    }
  }
  car.position.x=T.MathUtils.clamp(car.position.x,-72,72);
  car.position.z=T.MathUtils.clamp(car.position.z,-72,72);
  for(const b of buildings){
    if(car.position.y>b.h || Math.abs(car.position.x-b.x)>b.w/2+1.2 ||
       Math.abs(car.position.z-b.z)>b.d/2+1.2) continue;
    car.position.x=startX;
    car.position.z=startZ;
    speed=0;
    break;
  }
  const roadHeight=.06;
  const deck=trackHeight(car.position.x,car.position.z);
  const previousY=car.position.y;
  const travel=Math.hypot(car.position.x-startX,car.position.z-startZ);
  // Ramps rise by less than one metre per metre travelled. A taller
  // step is the side of an overhead deck, which the car can pass under.
  const ground=deck<=previousY+.055+travel ? deck : roadHeight;
  // While supported, verticalSpeed is the previous step's average slope
  // velocity. Compare successive deck displacements with g * dt² to
  // detect loss of contact at a crest. In flight integrate the parabola.
  const freeY=previousY+verticalSpeed*dt-(grounded?1:.5)*gravity*dt*dt;
  verticalSpeed-=gravity*dt;
  car.position.y=Math.max(ground,freeY);
  const forwardX=-Math.sin(car.rotation.y), forwardZ=-Math.cos(car.rotation.y);
  const nearHeight=(dx,dz)=>{
    const y=trackHeight(car.position.x+dx,car.position.z+dz);
    return Math.abs(y-ground)<=1 ? y : ground;
  };
  const slope=nearHeight(forwardX,forwardZ)-nearHeight(-forwardX,-forwardZ);
  if(car.position.y===ground && dt>0){
    // A join between road and ramp may contain a small step. Only the
    // grade traversed by the tyres can supply launch velocity.
    if(grounded){
      verticalSpeed=T.MathUtils.clamp((ground-previousY)/dt,-travel/dt,travel/dt);
    } else {
      // Remove the component into the deck on touchdown, retaining momentum
      // along its tangent. A flat landing keeps the horizontal speed.
      const landingGrade=slope/2;
      speed=(speed+verticalSpeed*landingGrade)/(1+landingGrade*landingGrade);
      verticalSpeed=speed*landingGrade;
    }
  }
  grounded=car.position.y===ground;
  grade=grounded?slope/2:0;
  const bank=grounded ? Math.atan2(nearHeight(-forwardZ,forwardX)-nearHeight(forwardZ,-forwardX),2) : 0;
  coupe.rotation.z=T.MathUtils.damp(coupe.rotation.z,bank,10,dt);
  const pitch=grounded?Math.atan2(slope,2):Math.atan2(verticalSpeed*Math.sign(speed),Math.max(5,Math.abs(speed)));
  coupe.rotation.x=T.MathUtils.damp(coupe.rotation.x,pitch,9,dt);
  return travel;
}
const worldUp=new T.Vector3(0,1,0);
let sideView=0;
const sideEye=new T.Vector3(),sideTarget=new T.Vector3();
function updateDriveCamera(dt){
  const orbit=T.MathUtils.degToRad(angle.valueAsNumber);
  offset.set(Math.sin(orbit)*distance.valueAsNumber,height.valueAsNumber,Math.cos(orbit)*distance.valueAsNumber).applyAxisAngle(worldUp,car.rotation.y).add(car.position);

  target.set(-Math.sin(orbit)*4.5,.8,-Math.cos(orbit)*4.5).applyAxisAngle(worldUp,car.rotation.y).add(car.position);
  const dx=car.position.x-loop.position.x;
  const approach=Math.abs(dx)<10 && Math.abs(dx)>0 &&
    Math.abs(car.position.z-loop.position.z-Math.sign(dx)*laneOffset)<2 &&
    Math.sin(car.rotation.y)*Math.sign(dx)>.85 && speed>1 && !loopCooldown;
  sideView=T.MathUtils.damp(sideView,loopAngle!==null || approach?1:0,5,dt);
  sideTarget.set(loop.position.x,loop.position.y+loopRadius,loop.position.z);
  sideTarget.lerp(car.position,.25);
  sideEye.copy(sideTarget);
  sideEye.y+=1.4;
  sideEye.z+=Math.max(18,14/camera.aspect);
  camera.position.copy(offset.lerp(sideEye,sideView));
  camera.lookAt(target.lerp(sideTarget,sideView));
}
let timeBank=0;
renderer.setAnimationLoop(()=>{
  // Bound catch-up after a suspended tab while keeping ordinary frame-rate
  // changes independent of the tyre and contact integration step.
  timeBank+=Math.min(.2,clock.getDelta());
  const steps=Math.floor(timeBank/physicsStep);
  if(!steps) return;
  const dt=steps*physicsStep;
  timeBank-=dt;
  advanceTraffic(dt);
  const throttle=active('ArrowUp')-active('ArrowDown');
  const steering=active('ArrowLeft')-active('ArrowRight');
  pendingTaps.clear();
  const startX=car.position.x,startZ=car.position.z,previousY=car.position.y;
  let travel=0;
  for(let i=0;i<steps;i++){
    loopCooldown=Math.max(0,loopCooldown-physicsStep);
    if(loopAngle!==null){
      travel+=driveLoop(physicsStep,throttle);
    } else {
      const x=car.position.x,z=car.position.z;
      travel+=driveGround(physicsStep,steering,x,z,throttle);
      tryLoopEntry(x,z);
    }
  }
  for(const {axle,front} of coupeWheels){
    if(front) axle.rotation.y=steerAngle;
  }
  const roadSpeed=dt>0 ? travel/dt : 0;
  for(const {wheel} of coupeWheels) wheel.rotation.x-=Math.sign(speed)*travel/.46;
  for(const {spinner,radius} of engineRotors) spinner.rotation.z+=(1.4+Math.abs(speed)*.16)/radius*dt;
  if(audio){
    const revs=Math.abs(speed)/15;
    const load=Math.abs(throttle);
    const rpm=600+1900*revs+300*load;
    const idleFlutter=(1-revs)*.55*Math.sin(audio.currentTime*8);
    pulse.frequency.setTargetAtTime(rpm/20+idleFlutter,audio.currentTime,.18);
    motor.frequency.setTargetAtTime(90+70*revs+8*load,audio.currentTime,.18);
    exhaustFilter.frequency.setTargetAtTime(700+260*revs,audio.currentTime,.2);
    if(soundEnabled && !document.hidden){
      volume.gain.setTargetAtTime(.06+.09*revs+.03*load,audio.currentTime,.12);
    }
  }
  updateDriveCamera(dt);
  const refueling=Math.abs(speed)<.5 && Math.abs(car.position.x-fuelStation.position.x)<2.2 && Math.abs(car.position.z-fuelStation.position.z)<3.2;
  if(refueling && !wasRefueling && fuel<fuelCapacity) flashMission('Fueling…');
  wasRefueling=refueling;
  const burn=.02+Math.abs(throttle)*.12+Math.abs(speed)/15*(Math.abs(throttle)>0?.08:.01);
  fuel=T.MathUtils.clamp(fuel+dt*(refueling?fuelCapacity/5:-burn),0,fuelCapacity);
  let dx=gate.position.x-car.position.x,dz=gate.position.z-car.position.z;
  const nx=Math.sin(gate.rotation.y), nz=Math.cos(gate.rotation.y);
  const before=(startX-gate.position.x)*nx+(startZ-gate.position.z)*nz;
  const after=-dx*nx-dz*nz;
  // Interpolate the exact point where this movement crosses the gate plane.
  if(before<0 && after>=0){
    const t=-before/(after-before);
    const crossX=startX+(car.position.x-startX)*t-gate.position.x;
    const crossZ=startZ+(car.position.z-startZ)*t-gate.position.z;
    const roofAtCrossing=previousY+(car.position.y-previousY)*t+1.53;
    if(Math.abs(crossX*nz-crossZ*nx)<3 && roofAtCrossing<crossbar.position.y-.225){
      score+=100;
      scoreDisplay.textContent='Score '+score;
      checkpoint=(checkpoint+1)%route.length;
      placeGate();
      dx=gate.position.x-car.position.x;
      dz=gate.position.z-car.position.z;
    }
  }
  collisionCooldown=Math.max(0,collisionCooldown-dt);
  for(const vehicle of traffic){
    const hitX=car.position.x-vehicle.model.position.x, hitZ=car.position.z-vehicle.model.position.z;
    if(hitX*hitX+hitZ*hitZ<6.25 && Math.abs(car.position.y-vehicle.model.position.y)<1.4){
      if(!collisionCooldown){
        score-=25;
        scoreDisplay.textContent='Score '+score;
        collisionCooldown=1.2;
        speed*=-.35;
        flashMission('Collision · -25 points');
      }
    }
  }
  const bearing=Math.atan2(-dx,-dz)-car.rotation.y;
  const direction=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(bearing/(Math.PI/4))%8+8)%8];
  navArrow.textContent=direction;
  navText.nodeValue=' Gate '+(checkpoint+1)+' / '+route.length+' · '+Math.round(Math.hypot(dx,dz))+' m';
  status.value=String(Math.round(roadSpeed*3.6)).padStart(3,'0')+' km/h  ·  Fuel '+fuel.toFixed(3).padStart(7,'0')+' L'+(refueling ? (fuel<fuelCapacity?' · Fueling':' · Tank full') : (fuel<=0?' · Empty!':''));
  renderer.render(scene,camera);
});

// Touchscreens grant fullscreen activation on release. Respect a manual exit.
let fullscreenOffered=false;
const fullscreenButton=document.querySelector('.game-fullscreen-toggle');
fullscreenButton.addEventListener('click',()=>{fullscreenOffered=true;});
function enterDrivingView(){
  if(!fullscreenOffered && !document.fullscreenElement){
    fullscreenOffered=true;
    fullscreenButton.click();
  }
}
window.addEventListener('keydown',event=>{
  if(event.key.startsWith('Arrow') && event.target.tagName!=='INPUT') enterDrivingView();
});
