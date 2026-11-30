import * as THREE from 'three';

const $ = (selector) => document.querySelector(selector);
const host = $('#scene');
const scoreEl = $('#score');
const speedEl = $('#speed');
const distanceEl = $('#distance');
const mapStatusDistanceEl = $('#map-status-distance');
const lamp = $('#lamp');
const signalEl = $('#signal');
const toast = $('#toast');
const overlay = $('#overlay');
const totalDistance = 1200;
const speedLimit = 16.67;
const signalGreenSeconds = 5;
const signalYellowSeconds = 3;
const signalRedSeconds = 5;
const signalCycleSeconds = signalGreenSeconds + signalYellowSeconds + signalRedSeconds;
const keys = new Set();

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a8d5dc');
scene.fog = new THREE.Fog('#a8d5dc', 95, 390);

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 450);
camera.position.set(0, 5.7, 11.5);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight('#e8f8ff', '#63714f', 2.05));
const sun = new THREE.DirectionalLight('#fff1cf', 2.2);
sun.position.set(-12, 24, 18);
scene.add(sun);

const materials = {
  grass: new THREE.MeshStandardMaterial({ color: '#879e68', roughness: 1 }),
  asphalt: new THREE.MeshStandardMaterial({ color: '#565e5b', roughness: 1 }),
  curb: new THREE.MeshStandardMaterial({ color: '#ddd6bd', roughness: 1 }),
  line: new THREE.MeshStandardMaterial({ color: '#f3ead1', roughness: 1 }),
  tree: new THREE.MeshStandardMaterial({ color: '#457b50', roughness: 1 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#715744', roughness: 1 }),
  window: new THREE.MeshStandardMaterial({ color: '#9ac5c5', roughness: 0.45, metalness: 0.08 }),
};

function box(parent, size, position, material, castShadow = false) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeSignTexture(text, color = '#f4cf79') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext('2d');
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#23382d';
  c.font = '800 48px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 256, 66, 480);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeTextPlate(text, color = '#f5f3e8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = color;
  c.font = '900 58px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 256, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.28), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }));
}

// Bengaluru street and repeating lane markings.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 620), materials.grass);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.2, -260);
scene.add(ground);

const road = new THREE.Mesh(new THREE.PlaneGeometry(13, 620), materials.asphalt);
road.rotation.x = -Math.PI / 2;
road.position.set(0, -0.11, -260);
scene.add(road);

for (const side of [-1, 1]) {
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 620), materials.curb);
  walk.rotation.x = -Math.PI / 2;
  walk.position.set(side * 7.55, -0.06, -260);
  scene.add(walk);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 620), materials.line);
  edge.position.set(side * 6.48, -0.03, -260);
  scene.add(edge);
}

const roadDashes = [];
for (const x of [-2.16, 2.16]) {
  for (let i = 0; i < 30; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 8.5), materials.line);
    dash.position.set(x, -0.015, 10 - i * 17);
    scene.add(dash);
    roadDashes.push(dash);
  }
}

const crosswalk = new THREE.Group();
for (let i = 0; i < 13; i++) {
  box(crosswalk, [0.42, 0.028, 3.2], [-5.6 + i * 0.93, 0, 0], materials.line);
}
scene.add(crosswalk);

// Compact, low detail city blocks repeat along both sides of the road.
const shopColors = ['#d6a574', '#c77f68', '#e3c483', '#c8c4a3', '#b8c7a2', '#d9c5a7'];
const shopNames = ['DARSHINI', 'UDUPI CAFE', 'BAKERY', 'BENGALURU', 'TEA & TIFFIN', 'AUTO WORKS'];
const shopTextures = shopNames.map((name, i) => makeSignTexture(name, i % 2 ? '#f1d68e' : '#e9c17c'));
const shopSignMaterials = shopTextures.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));

function addBuilding(parent, side, index) {
  const width = 5.8 + (index % 3) * 1.15;
  const height = 4.4 + (index % 4) * 1.4;
  const depth = 8 + (index % 2) * 2;
  const x = side * (10.4 + (index % 2) * 1.1);
  const z = -4 - index * 13;
  const color = new THREE.MeshStandardMaterial({ color: shopColors[(index + (side > 0 ? 0 : 2)) % shopColors.length], roughness: 0.95 });
  box(parent, [width, height, depth], [x, height / 2 - 0.12, z], color);
  box(parent, [width + 0.28, 0.24, depth + 0.25], [x, height - 0.08, z], new THREE.MeshStandardMaterial({ color: '#725c48', roughness: 1 }));
  const frontX = x - side * (width / 2 + 0.035);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.75, 0.72), shopSignMaterials[index % shopSignMaterials.length]);
  sign.position.set(frontX, height - 1.05, z + depth * 0.22);
  sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  parent.add(sign);
  for (let row = 0; row < Math.max(1, Math.floor((height - 2) / 1.6)); row++) {
    const win = box(parent, [0.12, 0.72, 1.15], [frontX, 1.55 + row * 1.55, z - 1.5 + (row % 2) * 3], materials.window);
    win.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
}

function addTree(parent, x, z, scale = 1) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.23 * scale, 2.2 * scale, 7), materials.trunk);
  trunk.position.set(x, 1.08 * scale, z);
  parent.add(trunk);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15 * scale, 1), materials.tree);
  crown.position.set(x, 2.65 * scale, z);
  crown.scale.set(1.05, 1.2, 1);
  parent.add(crown);
}

const cityBlocks = [];
for (let block = 0; block < 13; block++) {
  const group = new THREE.Group();
  group.position.z = -20 - block * 42;
  addBuilding(group, -1, block);
  addBuilding(group, 1, block + 2);
  addTree(group, -8.7, -13, 0.9 + (block % 3) * 0.08);
  addTree(group, 8.7, -30, 1.05);
  scene.add(group);
  cityBlocks.push(group);
}

// Build the player Brezza and traffic from simple 3D meshes.
function buildCar(color, isPlayer = false) {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.16 });
  const glass = new THREE.MeshStandardMaterial({ color: '#8cb8bd', roughness: 0.24, metalness: 0.05 });
  const tire = new THREE.MeshStandardMaterial({ color: '#202625', roughness: 0.96 });
  const rim = new THREE.MeshStandardMaterial({ color: '#aeb8b1', metalness: 0.6, roughness: 0.36 });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff4ce', emissive: '#f2d98b', emissiveIntensity: 0.7 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#c83d35', emissive: '#c83d35', emissiveIntensity: 0.45 });
  box(group, [1.9, 0.8, 3.9], [0, 0.68, 0.05], paint, isPlayer);
  box(group, [1.53, 0.72, 2.2], [0, 1.35, -0.25], paint, isPlayer);
  box(group, [1.38, 0.48, 1.75], [0, 1.37, -0.22], glass);
  box(group, [1.3, 0.4, 0.12], [0, 1.38, 1.64], glass);
  box(group, [1.42, 0.13, 0.13], [0, 1.78, -0.25], paint);
  for (const x of [-0.98, 0.98]) {
    for (const z of [-1.22, 1.32]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.25, 12), tire);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.46, z);
      group.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.265, 10), rim);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(x * 1.025, 0.46, z);
      group.add(hub);
    }
  }
  for (const x of [-0.65, 0.65]) {
    box(group, [0.38, 0.18, 0.08], [x, 0.88, -1.94], lampMat);
    box(group, [0.32, 0.28, 0.08], [x, 0.8, 2.02], tailMat);
  }
  box(group, [0.48, 0.18, 0.04], [0, 0.58, 2.04], new THREE.MeshStandardMaterial({ color: '#f4f0dc', roughness: 0.65 }));
  if (isPlayer) {
    const plate = makeTextPlate('BREZZA');
    plate.position.set(0, 0.58, 2.07);
    group.add(plate);
  }
  return group;
}

const player = buildCar('#d64a3f', true);
player.position.set(0, 0, 1.4);
player.visible = false;
scene.add(player);

// Minimal first-person dashboard: keep only the navigation map and instrument display.
scene.add(camera);
const cockpit = new THREE.Group();
cockpit.scale.setScalar(0.62);
cockpit.position.y = -0.38;
camera.add(cockpit);
const cabinMaterial = new THREE.MeshStandardMaterial({ color: '#24332e', roughness: 0.82 });
const fasciaMaterial = new THREE.MeshStandardMaterial({ color: '#24332e', roughness: 0.82, transparent: true, opacity: 0.42, depthWrite: false });
box(cockpit, [2.75, 0.9, 0.18], [0.12, -0.15, -1.84], fasciaMaterial);
const centerScreen = document.createElement('canvas');
centerScreen.width = 512;centerScreen.height = 320;
const screenContext = centerScreen.getContext('2d');
screenContext.fillStyle = '#132620';screenContext.fillRect(0, 0, 512, 320);
screenContext.fillStyle = '#28453a';screenContext.fillRect(16, 18, 480, 44);
screenContext.fillStyle = '#e2eee3';screenContext.font = '700 24px system-ui';screenContext.fillText('BENGALURU  •  CITY DRIVE', 32, 48);
screenContext.strokeStyle = '#5b7468';screenContext.lineWidth = 13;screenContext.lineCap = 'round';
for (const path of [[[35,110],[180,110],[180,160],[320,160],[320,112],[475,112]],[[70,270],[70,220],[255,220],[255,270],[450,270]],[[405,65],[405,265]]]) {
  screenContext.beginPath();path.forEach(([x,y],index)=>index?screenContext.lineTo(x,y):screenContext.moveTo(x,y));screenContext.stroke();
}
screenContext.strokeStyle = '#e1a649';screenContext.lineWidth = 7;screenContext.beginPath();
screenContext.moveTo(38,110);screenContext.lineTo(182,110);screenContext.lineTo(182,158);screenContext.lineTo(318,158);screenContext.lineTo(318,112);screenContext.lineTo(405,112);screenContext.stroke();
screenContext.fillStyle = '#e55243';screenContext.beginPath();screenContext.arc(405,112,12,0,Math.PI*2);screenContext.fill();
screenContext.fillStyle = '#e4ece5';screenContext.font = '600 18px system-ui';screenContext.fillText('MG ROAD', 326, 93);
screenContext.fillStyle = '#a7c4b1';screenContext.fillText('Route preview', 26, 302);
const centerTexture = new THREE.CanvasTexture(centerScreen);centerTexture.colorSpace = THREE.SRGBColorSpace;
box(cockpit, [0.94, 0.72, 0.12], [-0.62, -0.17, -1.27], cabinMaterial);
const centerDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.58), new THREE.MeshBasicMaterial({ map: centerTexture }));
centerDisplay.position.set(-0.62, -0.17, -1.195);cockpit.add(centerDisplay);
const dashCanvas = document.createElement('canvas');
dashCanvas.width = 640;
dashCanvas.height = 240;
const dashContext = dashCanvas.getContext('2d');
const dashTexture = new THREE.CanvasTexture(dashCanvas);
dashTexture.colorSpace = THREE.SRGBColorSpace;
box(cockpit, [1.42, 0.58, 0.12], [0.58, -0.08, -1.71], cabinMaterial);
const dashDisplay = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.48), new THREE.MeshBasicMaterial({ map: dashTexture, side: THREE.DoubleSide }));
dashDisplay.position.set(0.58, -0.08, -1.635);
cockpit.add(dashDisplay);
let lastDashSpeed = -1;
let lastDashBrake = null;
function updateDashboard(brakeOn) {
  const displayedSpeed = Math.round(speed * 3.6);
  if (displayedSpeed === lastDashSpeed && brakeOn === lastDashBrake) return;
  lastDashSpeed = displayedSpeed;
  lastDashBrake = brakeOn;
  const g = dashContext;
  g.clearRect(0, 0, dashCanvas.width, dashCanvas.height);
  g.fillStyle = '#111b18';
  g.beginPath();
  g.roundRect(4, 4, 632, 232, 28);
  g.fill();
  g.strokeStyle = '#718176';
  g.lineWidth = 5;
  g.stroke();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = '#9eafa2';
  g.font = '700 26px system-ui';
  g.fillText('AUTOMATIC', 108, 48);
  g.fillStyle = '#43d185';
  g.font = '900 86px system-ui';
  g.fillText('D', 108, 139);
  g.fillStyle = '#aebbb1';
  g.font = '700 22px system-ui';
  g.fillText('GEAR', 108, 207);
  g.fillStyle = '#fff';
  g.textAlign = 'right';
  g.font = '900 112px system-ui';
  g.fillText(String(displayedSpeed), 504, 132);
  g.textAlign = 'left';
  g.fillStyle = '#bdc9bd';
  g.font = '700 25px system-ui';
  g.fillText('km/h', 520, 142);
  g.fillStyle = brakeOn ? '#ff6258' : '#6e7d72';
  g.font = '800 24px system-ui';
  g.textAlign = 'center';
  g.fillText(brakeOn ? 'BRAKE ON' : 'BRAKE OFF', 405, 207);
  dashTexture.needsUpdate = true;
}

let soundEnabled = true;
let audioContext = null;
let masterGain = null;
let engineOscillator = null;
let engineGain = null;
function initAudio() {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  if (!audioContext) {
    audioContext = new AudioCtor();
    masterGain = audioContext.createGain();
    masterGain.gain.value = soundEnabled ? 0.75 : 0;
    masterGain.connect(audioContext.destination);
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    engineOscillator = audioContext.createOscillator();
    engineOscillator.type = 'sawtooth';
    engineOscillator.frequency.value = 45;
    engineGain = audioContext.createGain();
    engineGain.gain.value = 0;
    engineOscillator.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(masterGain);
    engineOscillator.start();
  }
  audioContext.resume();
}
function cueTone(frequency, delay = 0, duration = 0.13, type = 'sine', volume = 0.14) {
  if (!audioContext || !soundEnabled) return;
  const startAt = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(masterGain);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}
function cueWarning() {
  cueTone(540, 0, 0.19, 'square', 0.12);
  cueTone(540, 0.27, 0.19, 'square', 0.12);
  cueTone(540, 0.54, 0.19, 'square', 0.12);
}
function cueGreen() {
  cueTone(720, 0, 0.12);
  cueTone(960, 0.12, 0.2);
}
function cueCrash() {
  cueTone(150, 0, 0.34, 'sawtooth', 0.28);
  cueTone(82, 0.12, 0.38, 'triangle', 0.24);
}
function updateEngineSound() {
  if (!audioContext || !engineOscillator || !engineGain) return;
  engineOscillator.frequency.setTargetAtTime(42 + speed * 2.5, audioContext.currentTime, 0.08);
  engineGain.gain.setTargetAtTime(soundEnabled && accelerating && speed > 0.3 ? 0.026 + speed * 0.0007 : 0.003, audioContext.currentTime, 0.12);
}
$('#sound-toggle').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  $('#sound-toggle').textContent = soundEnabled ? 'Sound: on' : 'Sound: off';
  $('#sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
  if (audioContext && masterGain) masterGain.gain.setTargetAtTime(soundEnabled ? 0.75 : 0, audioContext.currentTime, 0.04);
});

const trafficColors = ['#e9b649', '#52829c', '#dce2dc', '#bc6758', '#71936c', '#d0d4d0'];
const traffic = [];

function addTrafficCar() {
  const laneIndex = Math.floor(Math.random() * 3) - 1;
  const car = buildCar(trafficColors[Math.floor(Math.random() * trafficColors.length)]);
  car.scale.setScalar(0.88);
  car.position.set(laneIndex * 4.15, 0, -105 - Math.random() * 42);
  scene.add(car);
  traffic.push({ mesh: car, lane: laneIndex, speed: 8 + Math.random() * 5 });
}

// A connected cross street, zebra crossing, and overhead signals mark each junction.
const intersectionRoad = new THREE.Group();
const crossStreetSurface = new THREE.Mesh(new THREE.PlaneGeometry(48, 9), materials.asphalt);
crossStreetSurface.rotation.x = -Math.PI / 2;
crossStreetSurface.position.y = -0.085;
intersectionRoad.add(crossStreetSurface);
for (const z of [-4.15, 4.15]) {
  box(intersectionRoad, [48, 0.025, 0.11], [0, -0.04, z], materials.line);
}
for (let x = -22; x <= 22; x += 8) {
  box(intersectionRoad, [4.1, 0.025, 0.1], [x, -0.04, 0], materials.line);
}
scene.add(intersectionRoad);

const signalGroup = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#66746d', roughness: 0.85 });
const signalHousing = new THREE.MeshStandardMaterial({ color: '#202a27', roughness: 0.72 });
const gantry = box(signalGroup, [15.5, 0.27, 0.32], [0, 7.25, 0], poleMat);
for (const x of [-7.25, 7.25]) {
  const support = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.4, 8), poleMat);
  support.position.set(x, 3.7, 0);
  signalGroup.add(support);
}
const titlePanel = box(signalGroup, [5.3, 0.64, 0.18], [0, 8.08, 0.05], new THREE.MeshStandardMaterial({ color: '#f0cc78', roughness: 0.8 }));
const titleTexture = makeSignTexture('TRAFFIC SIGNAL  •  BENGALURU', '#f0cc78');
const titleFace = new THREE.Mesh(new THREE.PlaneGeometry(5.15, 0.55), new THREE.MeshBasicMaterial({ map: titleTexture, side: THREE.DoubleSide }));
titleFace.position.set(0, 8.08, 0.16);
signalGroup.add(titleFace);
const signalLamps = [];
for (const x of [-4.15, 0, 4.15]) {
  box(signalGroup, [1.18, 3.1, 0.72], [x, 5.15, 0], signalHousing);
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshStandardMaterial({ color: '#ec3f34', emissive: '#ec3f34', emissiveIntensity: 1.3 }));
  const amber = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12), new THREE.MeshStandardMaterial({ color: '#f1b83d', emissive: '#f1b83d', emissiveIntensity: 0.18 }));
  const green = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshStandardMaterial({ color: '#36bc67', emissive: '#36bc67', emissiveIntensity: 0.15 }));
  red.position.set(x, 6.05, 0.39);
  amber.position.set(x, 5.15, 0.39);
  green.position.set(x, 4.25, 0.39);
  signalGroup.add(red, amber, green);
  signalLamps.push({ red, amber, green });
}
const redGlow = new THREE.PointLight('#ff4033', 7, 22);
const amberGlow = new THREE.PointLight('#f1b83d', 0.1, 22);
const greenGlow = new THREE.PointLight('#35e574', 0.1, 22);
redGlow.position.set(0, 5.9, 1.5);
amberGlow.position.set(0, 5.15, 1.5);
greenGlow.position.set(0, 4.15, 1.5);
signalGroup.add(redGlow, amberGlow, greenGlow);
scene.add(signalGroup, crosswalk);

let active = false;
let last = 0;
let elapsed = 0;
let distance = 0;
let speed = 0;
let score = 0;
let playerX = 0;
let targetX = 0;
let accelerating = false;
let braking = false;
let signalTime = 0;
let nextLight = 185;
let spawnAt = 55;
let toastTimer = 0;
let safeSeconds = 0;
let speedingSeconds = 0;
let speeding = false;
let warnedLight = false;
let violations = 0;
let steering = 0;
let liveMap = null;
let mapVisible = false;
let maplibregl = null;
let driverMarker = null;
let progressSource = null;
let lastMapDataDistance = -1;
let lastMapCenterDistance = -Infinity;
let lastMapStatusMeters = -1;
const cityRoute = [
  [0, 77.606768, 12.975477],
  [228, 77.608244, 12.975991],
  [312, 77.608495, 12.976705],
  [477, 77.607707, 12.977465],
  [610, 77.606545, 12.977845],
  [798, 77.604902, 12.97839],
  [1019, 77.602968, 12.979019],
  [1058, 77.602623, 12.979131],
  [1216, 77.602201, 12.977906],
];

function routePosition(meters) {
  for (let i = 1; i < cityRoute.length; i++) {
    const a = cityRoute[i - 1], b = cityRoute[i];
    if (meters <= b[0]) {
      const t = THREE.MathUtils.clamp((meters - a[0]) / (b[0] - a[0]), 0, 1);
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
  }
  const end = cityRoute.at(-1);
  return [end[1], end[2]];
}

function routeHeading(meters) {
  const here = routePosition(meters);
  const ahead = routePosition(Math.min(totalDistance, meters + 12));
  const lat1 = here[1] * Math.PI / 180, lat2 = ahead[1] * Math.PI / 180;
  const deltaLongitude = (ahead[0] - here[0]) * Math.PI / 180;
  return Math.atan2(Math.sin(deltaLongitude) * Math.cos(lat2),
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLongitude)) * 180 / Math.PI;
}

function routeProgressCoordinates(meters) {
  const coords = cityRoute.filter((point) => point[0] < meters).map((point) => [point[1], point[2]]);
  coords.push(routePosition(meters));
  return coords.length > 1 ? coords : [routePosition(0), routePosition(meters + 0.01)];
}

function updateLiveMap() {
  const drivenMeters = Math.floor(distance / 10) * 10;
  if (mapStatusDistanceEl && drivenMeters !== lastMapStatusMeters) {
    mapStatusDistanceEl.textContent = `${drivenMeters} m`;
    lastMapStatusMeters = drivenMeters;
  }
  if (!liveMap || !driverMarker) return;
  const position = routePosition(distance);
  driverMarker.setLngLat(position);
  if (progressSource && Math.abs(distance - lastMapDataDistance) >= 3) {
    progressSource.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: routeProgressCoordinates(distance) } });
    lastMapDataDistance = distance;
  }
  if (mapVisible && Math.abs(distance - lastMapCenterDistance) >= 2.5) {
    liveMap.easeTo({
      center: position,
      offset: [0, Math.min(100, liveMap.getCanvasContainer().clientHeight * 0.15)],
      bearing: routeHeading(distance),
      zoom: 16.7,
      pitch: 58,
      duration: 180,
      essential: true,
    });
    lastMapCenterDistance = distance;
  }
}

async function showLiveMap() {
  mapVisible = true;
  host.style.visibility = 'hidden';
  $('#map-preview').style.display = 'block';
  overlay.style.display = 'none';
  $('#map-toggle').textContent = 'Back to drive';
  $('#map-toggle').setAttribute('aria-pressed', 'true');
  if (!maplibregl) {
    $('#map-toggle').disabled = true;
    try {
      maplibregl = await import('https://unpkg.com/maplibre-gl@6.19.0/dist/maplibre-gl.mjs');
    } catch {
      showDriveScene();
      announce('Map preview could not load. Check your internet connection.');
      $('#map-toggle').disabled = false;
      return;
    }
    $('#map-toggle').disabled = false;
    if (!mapVisible) return;
  }
  if (!liveMap) {
    liveMap = new maplibregl.Map({
      container: 'map-preview',
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: routePosition(distance),
      zoom: 16.3,
      pitch: 63,
      bearing: routeHeading(distance),
      maxPitch: 82,
      attributionControl: true,
      cooperativeGestures: true,
    });
    liveMap.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
    liveMap.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');
    liveMap.on('load', () => {
      liveMap.resize();
      const labelLayer = liveMap.getStyle().layers.find((layer) => layer.type === 'symbol' && layer.layout?.['text-field']);
      const routeFeature = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: cityRoute.map((point) => [point[1], point[2]]) } };
      liveMap.addSource('bengaluru-drive-route', { type: 'geojson', data: routeFeature });
      liveMap.addLayer({ id: 'bengaluru-drive-route-line', type: 'line', source: 'bengaluru-drive-route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#d7505a', 'line-width': 5, 'line-opacity': 0.92 } }, labelLayer?.id);
      liveMap.addSource('bengaluru-drive-progress', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: routeProgressCoordinates(distance) } } });
      progressSource = liveMap.getSource('bengaluru-drive-progress');
      liveMap.addLayer({ id: 'bengaluru-drive-progress-line', type: 'line', source: 'bengaluru-drive-progress', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#087a57', 'line-width': 8, 'line-opacity': 1 } }, labelLayer?.id);
      const marker = document.createElement('div');
      marker.className = 'map-driver-marker';
      marker.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11 6.2 7.6A2 2 0 0 1 8.1 6h7.8a2 2 0 0 1 1.9 1.6L19 11c.7.2 1.2.9 1.2 1.6v3.1a1.2 1.2 0 0 1-1.2 1.2h-.7a2 2 0 0 1-3.8 0h-5a2 2 0 0 1-3.8 0H5a1.2 1.2 0 0 1-1.2-1.2v-3.1c0-.7.5-1.4 1.2-1.6Zm2.2-.2h9.6l-.9-2.5H8.1l-.9 2.5Zm-.9 2.1a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm11.4 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"/></svg>';
      marker.setAttribute('aria-label', 'Live Brezza position');
      marker.style.cssText = 'font-size:28px;line-height:1;filter:drop-shadow(0 2px 3px #16231c99);';
      driverMarker = new maplibregl.Marker({ element: marker, anchor: 'bottom' })
        .setLngLat(routePosition(distance))
        .setPopup(new maplibregl.Popup({ offset: 26 }).setText('Brezza • Live position'))
        .addTo(liveMap);
      updateLiveMap();
    });
  }
  requestAnimationFrame(() => liveMap.resize());
}

function showDriveScene() {
  mapVisible = false;
  $('#map-preview').style.display = 'none';
  host.style.display = 'block';
  host.style.visibility = 'visible';
  overlay.style.display = active ? 'none' : 'grid';
  $('#map-toggle').textContent = 'Live 3D map';
  $('#map-toggle').setAttribute('aria-pressed', 'false');
  resize();
}

$('#map-toggle').addEventListener('click', () => {
  if (mapVisible) showDriveScene();
  else {
    if (!active) start();
    showLiveMap();
  }
});

function announce(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1500);
}

function currentSignalPhase() {
  const phaseTime = signalTime % signalCycleSeconds;
  if (phaseTime < signalGreenSeconds) return 'green';
  if (phaseTime < signalGreenSeconds + signalYellowSeconds) return 'yellow';
  return 'red';
}

function updateHud() {
  scoreEl.textContent = score;
  scoreEl.classList.toggle('negative', score < 0);
  speedEl.textContent = Math.round(speed * 3.6);
  distanceEl.textContent = Math.max(0, (totalDistance - distance) / 1000).toFixed(2);
  const phase = currentSignalPhase();
  const isGreen = phase === 'green';
  const isYellow = phase === 'yellow';
  lamp.classList.toggle('green', isGreen);
  lamp.classList.toggle('yellow', isYellow);
  $('#signal-display').classList.toggle('is-green', isGreen);
  $('#signal-display').classList.toggle('is-yellow', isYellow);
  signalEl.textContent = phase.toUpperCase();
  for (const lamps of signalLamps) {
    lamps.red.material.emissiveIntensity = phase === 'red' ? 1.8 : 0.12;
    lamps.amber.material.emissiveIntensity = isYellow ? 1.8 : 0.12;
    lamps.green.material.emissiveIntensity = isGreen ? 1.8 : 0.12;
  }
  redGlow.intensity = phase === 'red' ? 8 : 0.1;
  amberGlow.intensity = isYellow ? 8 : 0.1;
  greenGlow.intensity = isGreen ? 8 : 0.1;
}

function resize() {
  const { width, height } = host.getBoundingClientRect();
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  if (!active) renderer.render(scene, camera);
}
new ResizeObserver(resize).observe(host);

function reset() {
  active = true;
  elapsed = distance = speed = score = playerX = targetX = signalTime = 0;
  nextLight = 185;
  spawnAt = 55;
  safeSeconds = speedingSeconds = violations = 0;
  speeding = warnedLight = false;
  steering = 0;
  lastDashSpeed = -1;
  lastDashBrake = null;
  for (const car of traffic) scene.remove(car.mesh);
  traffic.length = 0;
  cityBlocks.forEach((block, i) => { block.position.z = -20 - i * 42; });
  renderer.render(scene, camera);
}

function start() {
  if (mapVisible) showDriveScene();
  initAudio();
  reset();
  last = performance.now();
  overlay.style.display = 'none';
  document.body.classList.add('started');
  if (innerWidth < 650) {
    const fullscreen = document.documentElement.requestFullscreen?.();
    fullscreen?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
  requestAnimationFrame(loop);
}

function stopDrive(won) {
  active = false;
  if (audioContext && engineGain) engineGain.gain.setTargetAtTime(0.003, audioContext.currentTime, 0.08);
  overlay.style.display = 'grid';
  $('#panel-title').textContent = won ? 'Destination reached!' : 'Drive complete';
  $('#panel-copy').textContent = won
    ? `You followed the rules and reached your destination with ${score} points. Bengaluru roads are safer with you!`
    : `You reached your destination with ${violations} traffic mistake${violations === 1 ? '' : 's'} and ${score} points. Try a clean drive to win.`;
  $('#start').textContent = 'Drive again';
  $('#start').focus();
}

function penalty(points, message) {
  score -= points;
  violations++;
  announce(`${message} −${points} points`);
  if (message === 'Collision') cueCrash();
  else cueWarning();
  updateHud();
}

function loop(now) {
  if (!active) return;
  const dt = Math.min((now - last) / 1000, 0.05);
  elapsed += dt;
  signalTime += dt;

  const moveLeft = keys.has('ArrowLeft') || keys.has('a') || keys.has('A') || steering < 0;
  const moveRight = keys.has('ArrowRight') || keys.has('d') || keys.has('D') || steering > 0;
  if (moveLeft) targetX = Math.max(-4.05, targetX - dt * 7.2);
  if (moveRight) targetX = Math.min(4.05, targetX + dt * 7.2);
  if (!moveLeft && !moveRight) targetX += (Math.round(targetX / 4.05) * 4.05 - targetX) * Math.min(1, dt * 1.8);
  playerX += (targetX - playerX) * Math.min(1, dt * 6);
  player.position.x = playerX;
  player.rotation.z = THREE.MathUtils.clamp((targetX - playerX) * -0.045, -0.08, 0.08);

  const brake = braking || keys.has('ArrowDown') || keys.has('s') || keys.has('S');
  const gas = accelerating || keys.has('ArrowUp') || keys.has('w') || keys.has('W');
  const desiredSpeed = brake ? 0 : gas ? 19.4 : 0;
  speed += Math.sign(desiredSpeed - speed) * Math.min(Math.abs(desiredSpeed - speed), (brake ? 12 : gas ? 3.5 : 1.2) * dt);

  const remaining = nextLight - distance;
  const phase = currentSignalPhase();
  const green = phase === 'green';
  if (!green && remaining < 85 && remaining > 0 && !warnedLight) {
    announce(phase === 'yellow' ? 'Yellow light — prepare to stop' : 'Red light ahead — brake and stop');
    cueWarning();
    warnedLight = true;
  }
  let moved = speed * dt;
  if (!green && remaining < 2.2 && remaining >= 0 && speed < 1.5) {
    speed = 0;
    moved = 0;
  }
  distance += moved;
  updateLiveMap();

  if (distance >= nextLight) {
    if (!green) {
      penalty(45, phase === 'yellow' ? 'Yellow light violation' : 'Red light violation');
      speed = 0;
    } else {
      score += 30;
      announce('Green light cleared +30 points');
      cueGreen();
    }
    nextLight += 190 + Math.random() * 70;
    warnedLight = false;
  }

  if (speed > speedLimit) {
    speedingSeconds += dt;
    if (!speeding) {
      violations++;
      speeding = true;
      announce('Speeding: limit is 60 km/h');
      cueTone(330, 0, 0.18, 'square', 0.1);
    }
    if (speedingSeconds >= 0.5) {
      score -= 3;
      speedingSeconds -= 0.5;
    }
  } else {
    speeding = false;
    speedingSeconds = 0;
    if (speed > 4) {
      safeSeconds += dt;
      if (safeSeconds >= 1) {
        score += 2;
        safeSeconds -= 1;
      }
    }
  }

  for (const dash of roadDashes) {
    dash.position.z += moved;
    if (dash.position.z > 14) dash.position.z -= 510;
  }
  for (const block of cityBlocks) {
    block.position.z += moved;
    if (block.position.z > 38) block.position.z -= 546;
  }
  crosswalk.position.z = -(nextLight - distance);
  signalGroup.position.z = -(nextLight - distance);
  intersectionRoad.position.z = -(nextLight - distance);

  while (distance >= spawnAt) {
    addTrafficCar();
    spawnAt += 55 + Math.random() * 40;
  }
  for (const trafficCar of traffic) {
    trafficCar.mesh.position.z += (speed - trafficCar.speed) * dt;
    const gap = -trafficCar.mesh.position.z;
    if (gap > -1 && gap < 3.4 && Math.abs(trafficCar.mesh.position.x - playerX) < 1.7) {
      penalty(65, 'Collision');
      speed = 0;
      trafficCar.mesh.position.z = -130;
      trafficCar.mesh.position.x = (Math.floor(Math.random() * 3) - 1) * 4.05;
    }
  }
  for (let i = traffic.length - 1; i >= 0; i--) {
    if (traffic[i].mesh.position.z > 35) {
      scene.remove(traffic[i].mesh);
      traffic.splice(i, 1);
    }
  }

  camera.position.x += (playerX + 0.43 - camera.position.x) * Math.min(1, dt * 7);
  camera.position.y = 1.63 + Math.min(speed / 250, 0.08);
  camera.position.z = 0.65;
  camera.lookAt(playerX + 0.43, -1.9, -22);
  const brakeOn = braking || keys.has('ArrowDown') || keys.has('s') || keys.has('S');
  updateDashboard(brakeOn);
  updateEngineSound();
  updateHud();
  renderer.render(scene, camera);

  if (distance >= totalDistance) {
    stopDrive(violations === 0 && score >= 100);
    return;
  }
  requestAnimationFrame(loop);
}

$('#start').addEventListener('click', start);
document.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(event.key)) event.preventDefault();
  keys.add(event.key);
  if (event.key === 'ArrowLeft' || event.key === 'a') targetX = Math.max(-4.05, targetX - 1.3);
  if (event.key === 'ArrowRight' || event.key === 'd') targetX = Math.min(4.05, targetX + 1.3);
});
document.addEventListener('keyup', (event) => keys.delete(event.key));

function holdButton(selector, callback) {
  const button = $(selector);
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.classList.add('active');
    button.setPointerCapture(event.pointerId);
    callback(true);
  });
  const end = () => {
    button.classList.remove('active');
    callback(false);
  };
  button.addEventListener('pointerup', end);
  button.addEventListener('pointercancel', end);
  button.addEventListener('lostpointercapture', end);
}

holdButton('#left', (pressed) => { steering = pressed ? -1 : 0; });
holdButton('#right', (pressed) => { steering = pressed ? 1 : 0; });
holdButton('#gas', (pressed) => { accelerating = pressed; });
holdButton('#brake', (pressed) => { braking = pressed; });

resize();
updateHud();
