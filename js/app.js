// AR СЫНЫП — негізгі қозғалтқыш
import { THREE, makeHoloButton, makeInfoPanel, Particles, Tweens, holoMat, easeOut, clamp } from './lib.js';
import { startCamera, listBackCameras, rememberCamera } from './camera.js';
import { HandTracker } from './hands.js';
import { exportUSDZ, quickLookSupported } from './quicklook.js';
import biology from './subjects/biology.js';
import chemistry from './subjects/chemistry.js';
import physics from './subjects/physics.js';
import informatics from './subjects/informatics.js';
import mathematics from './subjects/math.js';

const SUBJECTS = [biology, chemistry, physics, informatics, mathematics];
const $ = (s) => document.querySelector(s);

// ---------- Күй ----------
const S = {
  phase: 'start', // start | scan | menu | subject
  surface: 'floor', // floor | table
  surfaceY: { floor: -1.35, table: -0.6 },
  fov: { wide: 62, ultra: 98 },
  lens: 'wide',
  mode: 'move',
  subject: null, subjectInst: null,
  topic: undefined, // пән ішіндегі тақырып; null — таңдау терезесі ашық тұр
  anchor: null,
  orientationOK: false,
};

// ---------- Three.js ----------
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.02, 60);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x30404a, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1, 3, 1.5); scene.add(sun);

const world = new THREE.Group(); scene.add(world);
const tweens = new Tweens();

// ---------- Дыбыс (голограмма шертуі) ----------
let audio;
function beep(freq = 880, dur = 0.08, type = 'sine', vol = 0.06) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) {}
}
export const sfx = {
  click: () => { beep(1200, 0.05); beep(1800, 0.06, 'sine', 0.03); },
  grab: () => beep(520, 0.07, 'triangle'),
  drop: () => beep(330, 0.09, 'triangle'),
  ok: () => { beep(880, 0.1); setTimeout(() => beep(1320, 0.14), 90); },
  whoosh: () => { beep(200, 0.25, 'sawtooth', 0.02); },
  zap: () => beep(90 + Math.random() * 60, 0.12, 'sawtooth', 0.03),
};

// ---------- Құрылғы бағдары (гироскоп) ----------
const devQ = new THREE.Quaternion(); const targetQ = new THREE.Quaternion();
const yawQ = new THREE.Quaternion(); let yawOffset = 0;
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const zee = new THREE.Vector3(0, 0, 1); const eul = new THREE.Euler(); const q0 = new THREE.Quaternion();
let lastOri = null;
function onOrientation(e) {
  if (e.alpha == null) return;
  S.orientationOK = true;
  const d = THREE.MathUtils.DEG2RAD;
  const orient = (screen.orientation ? screen.orientation.angle : window.orientation || 0) * d;
  eul.set(e.beta * d, e.alpha * d, -e.gamma * d, 'YXZ');
  targetQ.setFromEuler(eul); targetQ.multiply(q1); targetQ.multiply(q0.setFromAxisAngle(zee, -orient));
  lastOri = performance.now();
}
function recenter() {
  // қазіргі бағытты «алға» деп есептеу
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(targetQ);
  yawOffset = -Math.atan2(-f.x, -f.z);
  yawQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOffset);
  devQ.copy(targetQ);
}
// Компьютерде тексеру үшін: гироскоп жоқ болса, тышқанмен қарау
let deskPitch = -0.45, deskYaw = 0;

function updateCameraPose() {
  if (S.orientationOK) {
    devQ.slerp(targetQ, 0.6);
    camera.quaternion.copy(yawQ).multiply(devQ);
  } else {
    camera.quaternion.setFromEuler(new THREE.Euler(deskPitch, deskYaw, 0, 'YXZ'));
  }
}

// ---------- Бет өлшемі ----------
const overlay = $('#hand');
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  overlay.width = Math.round(w * devicePixelRatio); overlay.height = Math.round(h * devicePixelRatio);
  camera.aspect = w / h; applyFov();
}
function applyFov() {
  // Видео экранды «cover» түрінде толтырады: көлденең/тік қиюды ескеру
  const v = $('#cam');
  let vf = S.fov[S.lens];
  const W = innerWidth, H = innerHeight;
  if (v.videoWidth) {
    // экранның әр пикселіне келетін бұрыш = tan(ұзын/2) / (ұзын жақтың экрандағы жартысы)
    const s = Math.max(W / v.videoWidth, H / v.videoHeight);
    const longDisp = Math.max(v.videoWidth, v.videoHeight) * s;
    const tanLong = Math.tan(THREE.MathUtils.degToRad(vf / 2));
    vf = THREE.MathUtils.radToDeg(2 * Math.atan(tanLong * H / longDisp));
  }
  camera.fov = vf; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- Жазықтық (еден/үстел) және белгі ----------
const reticle = new THREE.Group();
{
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.11, 48), holoMat(0x5ff0ff, 0.9)); ring.rotation.x = -Math.PI / 2;
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.02, 24), holoMat(0xffffff, 0.9)); dot.rotation.x = -Math.PI / 2;
  reticle.add(ring, dot);
}
// Анықталған беткей: анимацияланған тор + сканерлеу толқыны
const planeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x33e1ff) }, uCenter: { value: new THREE.Vector2() } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform vec2 uCenter; varying vec3 vW;
    void main(){ vec2 p = vW.xz; float d = length(p-uCenter);
      vec2 g = abs(fract(p*5.0)-0.5); float line = 1.0-smoothstep(0.0,0.04,min(g.x,g.y));
      float fade = smoothstep(2.6,0.3,d);
      float wave = smoothstep(0.12,0.0,abs(fract(d*0.6 - uTime*0.5)-0.5)*1.6);
      float a = (line*0.35 + wave*0.35)*fade;
      gl_FragColor = vec4(uColor*(0.6+wave), a); }`,
});
const surfacePlane = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), planeMat);
surfacePlane.rotation.x = -Math.PI / 2;
world.add(surfacePlane, reticle);

function setSurface(kind) {
  S.surface = kind;
  surfacePlane.position.y = S.surfaceY[kind];
  $('#surf').textContent = kind === 'floor' ? '⬇ Еден' : '▭ Үстел';
  if (S.anchor) placeAnchorAt(S.anchor.position.clone().setY(S.surfaceY[kind]));
}

// ---------- Якорь, тұғыр (пьедестал) ----------
const anchor = new THREE.Group(); world.add(anchor); anchor.visible = false; S.anchor = anchor;
const stageBase = new THREE.Group(); anchor.add(stageBase);
const pedestal = new THREE.Group(); anchor.add(pedestal);
const pedRingMat = holoMat(0x33e1ff, 0.6);
function buildPedestal(color = 0x33e1ff) {
  pedestal.clear();
  pedRingMat.color.setHex(color);
  const h = stageHeight();
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.34 - i * 0.05, 0.35 - i * 0.05, 64), pedRingMat);
    r.rotation.x = -Math.PI / 2; r.position.y = 0.005 + i * 0.002; r.userData.spin = (i % 2 ? -1 : 1) * (0.3 + i * 0.2);
    pedestal.add(r);
  }
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec2 vUv; void main(){ float a = (1.0-vUv.y)*0.25 + 0.1*sin(vUv.y*40.0-uTime*4.0)*(1.0-vUv.y); gl_FragColor=vec4(uColor, max(a,0.0)); }`,
  });
  if (h > 0.1) {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.33, h, 48, 1, true), beamMat);
    beam.position.y = h / 2; pedestal.add(beam); pedestal.userData.beamMat = beamMat;
    const top = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.3, 64), pedRingMat); top.rotation.x = -Math.PI / 2; top.position.y = h; pedestal.add(top);
  }
  stageBase.position.y = h;
}
function stageHeight() { return S.surface === 'floor' ? 0.85 : 0.02; }
function placeAnchorAt(p) {
  anchor.position.copy(p); anchor.visible = true;
  // якорь камераға қарап тұрсын
  const c = camera.getWorldPosition(new THREE.Vector3());
  anchor.rotation.set(0, Math.atan2(c.x - p.x, c.z - p.z), 0);
  buildPedestal(S.subject ? S.subject.color : 0x33e1ff);
}

// ---------- Голограммалы мәзір ----------
const menu = new THREE.Group(); world.add(menu); menu.visible = false;
function buildMenu() {
  menu.clear();
  const title = makeHoloButton({ label: 'AR СЫНЫП', sub: 'Пәнді таңдаңыз — шымшыңыз немесе түртіңіз', w: 0.62, h: 0.13, color: 0x9a7bff });
  title.userData.interactive = false; title.position.set(0, 0.2, -1.0); menu.add(title);
  const n = SUBJECTS.length, R = 1.0, span = 0.92;
  SUBJECTS.forEach((sub, i) => {
    const a = (i - (n - 1) / 2) * (span / (n - 1));
    const b = makeHoloButton({ icon: sub.icon, label: sub.name, sub: sub.tagline, w: 0.17, h: 0.21, color: sub.color, onPress: () => openSubject(sub) });
    b.position.set(Math.sin(a) * R, -0.02, -Math.cos(a) * R);
    b.rotation.y = -a; b.userData.bob = i;
    menu.add(b);
  });
  // айналатын сақиналар
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9 + i * 0.06, 0.003, 6, 128, Math.PI * 0.9), holoMat(0x5ff0ff, 0.6));
    ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI * 1.05; ring.position.set(0, -0.2 - i * 0.03, 0); ring.userData.spin = i ? 0.15 : -0.1;
    menu.add(ring);
  }
}
function showMenu() {
  S.phase = 'menu';
  closeSubject();
  // мәзірді көз алдына, камераның бағытына қою
  const c = camera.getWorldPosition(new THREE.Vector3());
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); f.y = 0; f.normalize();
  menu.position.copy(c); menu.position.y = c.y - 0.08; // доғаның орталығы — пайдаланушы
  menu.rotation.set(0, Math.atan2(-f.x, -f.z), 0);
  menu.visible = true; menu.scale.setScalar(0.01);
  tweens.add(0.6, (e) => menu.scale.setScalar(Math.max(0.01, e)));
  sfx.whoosh();
  setHUD();
}

// ---------- Пәндер ----------
let stage = null; let subMenu = null; let infoPanel = null; let infoTimer = 0;
function closeSubject() {
  if (S.subjectInst && S.subjectInst.dispose) S.subjectInst.dispose();
  S.subjectInst = null; S.subject = null; S.topic = undefined;
  if (stage) { stageBase.remove(stage); stage = null; }
  if (subMenu) { anchor.remove(subMenu); subMenu = null; }
  hideInfo();
}
function openSubject(sub) {
  sfx.ok();
  closeSubject();
  S.subject = sub; S.phase = 'subject';
  tweens.add(0.35, (e) => menu.scale.setScalar(Math.max(0.01, 1 - e)), () => (menu.visible = false));
  buildPedestal(sub.color);
  stage = new THREE.Group(); stageBase.add(stage);
  stage.scale.setScalar(0.01);
  tweens.add(0.9, (e) => stage && stage.scale.setScalar(Math.max(0.01, easeOut(e))));
  S.mode = 'move';
  const ctx = makeCtx(sub);
  S.subjectInst = sub.create(ctx) || {};
  setHUD();
  toast(sub.hint || 'Объектіні шымшып ұстаңыз, түртіп ақпарат алыңыз');
}

function makeCtx(sub) {
  const particles = new Particles(900, { additive: true, size: 0.02 });
  const soft = new Particles(500, { additive: false, size: 0.03 });
  stage.add(particles.points, soft.points);
  const ctx = {
    THREE, stage, camera, scene, tweens, particles, soft, sfx, renderer,
    color: sub.color,
    info: (title, text, obj) => showInfo(title, text, obj, sub.color),
    hideInfo,
    toast, hideToast: () => $('#toast').classList.remove('show'),
    setSubMenu: (items) => buildSubMenu(items, sub.color),
    pointer: () => pointer,
    cursorRay: () => raycaster.ray,
    setMode: (m) => { S.mode = m; setHUD(); },
    setTopic: (t) => { S.topic = t; setHUD(); }, // null — тақырып таңдалып жатыр
    handState: () => hands && hands.state,
  };
  return ctx;
}

function buildSubMenu(items, color) {
  if (subMenu) anchor.remove(subMenu);
  subMenu = new THREE.Group(); anchor.add(subMenu);
  // 5-тен көп түйме екі қатарға бөлінеді (телефонда тым ұсақ болмауы үшін)
  const cols = items.length > 5 ? Math.ceil(items.length / 2) : items.length;
  const w = Math.min(0.15, 0.74 / cols - 0.012), gap = 0.012;
  items.forEach((it, i) => {
    const b = makeHoloButton({ icon: it.icon, label: it.label, w, h: 0.1, color: it.color || color, onPress: () => { it.onPress(); markActive(b); } });
    const row = Math.floor(i / cols), inRow = Math.min(cols, items.length - row * cols);
    b.position.set((i % cols - (inRow - 1) / 2) * (w + gap), -row * 0.112, 0);
    b.userData.active = !!it.active;
    b.userData.group = 'sub';
    subMenu.add(b);
  });
  // басқару пульті: көрменің алдында, сәл төменірек, пайдаланушыға қарай қисайған
  subMenu.position.set(0, stageHeight() - 0.06, 0.42);
  subMenu.userData.tilt = -0.55;
}
function markActive(b) {
  if (!subMenu) return;
  subMenu.children.forEach((c) => (c.userData.active = c === b));
}

function showInfo(title, text, obj, color) {
  hideInfo();
  infoPanel = makeInfoPanel(title, text, { color, w: 0.42 });
  infoPanel.userData.interactive = true; infoPanel.userData.isButton = true; infoPanel.userData.onPress = hideInfo;
  const p = new THREE.Vector3();
  if (obj) obj.getWorldPosition(p); else anchor.getWorldPosition(p).add(new THREE.Vector3(0, stageHeight() + 0.4, 0));
  // панельді объект пен камераның арасына, сәл жоғары қою
  const c = camera.getWorldPosition(new THREE.Vector3());
  const dir = c.clone().sub(p); const dist = dir.length(); dir.normalize();
  p.addScaledVector(dir, Math.min(0.35, dist * 0.35)); p.y += 0.16;
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  // тақырып ішінде панель экран енінің ~65%-ын алады (0.5× камерада да оқылуы үшін), әйтпесе бұрынғы өлшемде
  const visW = 2 * p.distanceTo(c) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  const size = S.topic ? clamp(0.65 * visW / 0.42, 0.8, 2.4) : 1;
  p.addScaledVector(right, S.topic ? 0 : 0.22);
  infoPanel.position.copy(p); infoPanel.lookAt(c);
  world.add(infoPanel); infoTimer = 14;
  infoPanel.scale.setScalar(0.01); const ip = infoPanel;
  tweens.add(0.3, (e) => ip.scale.setScalar(Math.max(0.01, e * size)));
  sfx.click();
}
function hideInfo() { if (infoPanel) { world.remove(infoPanel); infoPanel = null; } }

// ---------- Енгізу: қол + сенсорлы экран ----------
const raycaster = new THREE.Raycaster();
const pointer = { active: false, down: false, ndc: new THREE.Vector2(), source: 'none', scale: 0, roll: 0 };
let touch = { active: false, down: false, x: 0, y: 0, pinchDist: 0, n: 0 };
let hands = null;

canvas.addEventListener('pointerdown', (e) => { touch.active = true; touch.down = true; touch.pending = true; touch.x = e.clientX; touch.y = e.clientY; touch.n++; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!S.orientationOK && e.buttons === 2) { deskYaw -= e.movementX * 0.004; deskPitch -= e.movementY * 0.004; }
  touch.x = e.clientX; touch.y = e.clientY; if (e.pointerType === 'mouse') touch.active = true;
});
const endTouch = () => { touch.down = false; touch.n = Math.max(0, touch.n - 1); setTimeout(() => { if (!touch.down) touch.active = false; }, 120); };
canvas.addEventListener('pointerup', endTouch); canvas.addEventListener('pointercancel', endTouch);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { wheelScale *= Math.exp(-e.deltaY * 0.001); });
let wheelScale = 1;
// екі саусақпен масштаб
canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length === 2) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (touch.pinchDist) wheelScale *= d / touch.pinchDist; touch.pinchDist = d;
  }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', () => (touch.pinchDist = 0));

function readInput() {
  const hs = hands && hands.state;
  if (touch.active) {
    pointer.active = true; pointer.source = 'touch'; pointer.down = touch.down || !!touch.pending; touch.pending = false;
    pointer.ndc.set((touch.x / innerWidth) * 2 - 1, -(touch.y / innerHeight) * 2 + 1);
    pointer.scale = 0; pointer.roll = 0;
  } else if (hs && hs.present) {
    pointer.active = true; pointer.source = 'hand'; pointer.down = hs.pinch;
    pointer.ndc.set((hs.x / overlay.width) * 2 - 1, -(hs.y / overlay.height) * 2 + 1);
    pointer.scale = hs.scale; pointer.roll = hs.roll;
  } else { pointer.active = false; pointer.down = false; pointer.source = 'none'; }
}

// Ұстау (grab) күйі
let hovered = null; let grab = null; let wasDown = false; let press = null;
function findInteractive(obj) {
  while (obj) { if (obj.userData && obj.userData.interactive && obj.visible !== false) return obj; obj = obj.parent; }
  return null;
}
function visibleDeep(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
function pick() {
  raycaster.setFromCamera(pointer.ndc, camera);
  const targets = [];
  scene.traverseVisible((o) => { if ((o.isMesh || o.isSprite) && !o.userData.noPick) targets.push(o); });
  const hits = raycaster.intersectObjects(targets, false);
  // түймелер басымдықпен
  let best = null;
  for (const h of hits) {
    const it = findInteractive(h.object);
    if (it && visibleDeep(it)) { if (it.userData.isButton) return { obj: it, hit: h }; if (!best) best = { obj: it, hit: h }; }
  }
  return best;
}
function setHover(obj) {
  if (hovered === obj) return;
  if (hovered) highlight(hovered, false);
  hovered = obj;
  if (hovered) highlight(hovered, true);
}
function highlight(obj, on) {
  if (obj.userData.holo) { obj.userData.holo.uniforms.uHover.value = on ? 1 : 0; return; }
  obj.traverse((m) => {
    if (!m.isMesh || !m.material || !m.material.emissive) return;
    if (!m.userData._own) { m.material = m.material.clone(); m.userData._own = true; m.userData._em = m.material.emissive.getHex(); m.userData._ei = m.material.emissiveIntensity; }
    m.material.emissive.setHex(on ? 0x2a7090 : m.userData._em); m.material.emissiveIntensity = on ? 1 : m.userData._ei;
  });
}

function handleInteraction(dt) {
  readInput();
  if (!pointer.active) { setHover(null); if (grab) endGrab(); wasDown = false; $('#cursor').style.opacity = 0; return; }
  const p = grab ? null : pick();
  if (!grab) setHover(p ? p.obj : null);
  // сенсор курсоры (тек сенсорлы режимде)
  const down = pointer.down;
  if (down && !wasDown) onPressStart(p);
  else if (down && grab) onDrag(dt);
  else if (!down && wasDown) onPressEnd();
  wasDown = down;
}

function onPressStart(p) {
  const now = performance.now();
  press = { t: now, ndc: pointer.ndc.clone(), obj: p && p.obj };
  if (S.phase === 'scan') { if (reticle.visible) { placeAnchorAt(reticle.position.clone()); sfx.ok(); showMenu(); } return; }
  if (p && p.obj.userData.isButton) { sfx.click(); p.obj.userData.onPress && p.obj.userData.onPress(p); press.button = true; return; }
  const cam = camera.getWorldPosition(new THREE.Vector3());
  if (p && (p.obj.userData.grab || p.obj.userData.grabTarget)) {
    const target = p.obj.userData.grabTarget || p.obj;
    const wp = target.getWorldPosition(new THREE.Vector3());
    const hitDist = p.hit.distance;
    grab = {
      kind: 'object', obj: target, picked: p.obj, dist: hitDist,
      offset: wp.clone().sub(p.hit.point), scale0: pointer.scale, roll0: pointer.roll,
      q0: target.quaternion.clone(), ndc0: pointer.ndc.clone(), s0: target.scale.x, moved: false,
      wq0: target.getWorldQuaternion(new THREE.Quaternion()),
    };
    if (S.mode === 'move') { sfx.grab(); target.userData.onGrab && target.userData.onGrab(); }
    return;
  }
  if (p) { grab = { kind: 'tapOnly', obj: p.obj }; return; }
  // бос кеңістік: пәннің өз әрекеті (мысалы, ауада сызу) немесе бүкіл көрмені айналдыру
  if (S.subjectInst && S.subjectInst.onEmptyPress && S.subjectInst.onEmptyPress(raycaster.ray)) { grab = { kind: 'custom' }; return; }
  if (stage) grab = { kind: 'stage', ndc0: pointer.ndc.clone(), ry0: stageBase.rotation.y, s0: stage.scale.x, rx0: stage.rotation.x };
  void cam;
}

const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
function onDrag() {
  const dx = pointer.ndc.x - grab.ndc0?.x, dy = pointer.ndc.y - grab.ndc0?.y;
  if (grab.kind === 'stage') {
    if (S.mode === 'scale') { stage.scale.setScalar(clamp(grab.s0 * Math.exp(dy * 1.5), 0.3, 3)); }
    else { stageBase.rotation.y = grab.ry0 + dx * 3.2; if (S.mode === 'rotate') stage.rotation.x = clamp(grab.rx0 - dy * 2, -1.2, 1.2); }
    return;
  }
  if (grab.kind === 'custom') { raycaster.setFromCamera(pointer.ndc, camera); S.subjectInst.onEmptyDrag && S.subjectInst.onEmptyDrag(raycaster.ray); return; }
  if (grab.kind !== 'object') return;
  const o = grab.obj; const ud = o.userData;
  if (Math.hypot(dx, dy) > 0.02) grab.moved = true;
  if (S.mode === 'move' && !ud.noMove) {
    let dist = grab.dist;
    if (pointer.source === 'hand' && grab.scale0 > 0) {
      // қол камераға жақындаса — объект жақындайды
      dist = grab.dist * clamp(Math.pow(grab.scale0 / pointer.scale, 1.6), 0.35, 2.6);
    }
    raycaster.setFromCamera(pointer.ndc, camera);
    _v.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, dist).add(grab.offset);
    if (ud.constrain) ud.constrain(_v); // мысалы: тек бір осьте
    o.parent.worldToLocal(_v); o.position.copy(_v);
    // қолды бұру → объектіні бұру
    if (pointer.source === 'hand' && !ud.noRoll) {
      let dr = pointer.roll - grab.roll0; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      _q.setFromAxisAngle(fwd, -dr * (ud.rollGain ?? 1));
      const wq = _q.multiply(grab.wq0);
      const pq = o.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
      o.quaternion.copy(pq.multiply(wq));
    }
    ud.onDrag && ud.onDrag();
  } else if (S.mode === 'rotate' || (S.mode === 'move' && ud.noMove)) {
    const up = new THREE.Vector3(0, 1, 0); const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const qa = new THREE.Quaternion().setFromAxisAngle(up, dx * 4);
    const qb = new THREE.Quaternion().setFromAxisAngle(right, ud.yawOnly ? 0 : -dy * 4);
    const wq = qa.multiply(qb).multiply(grab.wq0);
    const pq = o.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    o.quaternion.copy(pq.multiply(wq));
    ud.onDrag && ud.onDrag();
  } else if (S.mode === 'scale') {
    o.scale.setScalar(clamp(grab.s0 * Math.exp(dy * 2), 0.2, 6));
  }
}

function onPressEnd() {
  const dt = performance.now() - (press ? press.t : 0);
  const moved = press ? press.ndc.distanceTo(pointer.ndc) : 1;
  const isTap = press && !press.button && dt < 450 && moved < 0.05;
  if (grab && grab.kind === 'custom' && S.subjectInst && S.subjectInst.onEmptyRelease) S.subjectInst.onEmptyRelease();
  if (grab && grab.kind === 'object') {
    const ud = grab.obj.userData;
    if (S.mode === 'move') { ud.onRelease && ud.onRelease(); if (grab.moved) sfx.drop(); }
  }
  if (isTap && press.obj) {
    const o = press.obj; const ud = o.userData;
    const tgt = ud.onTap ? o : (ud.grabTarget && ud.grabTarget.userData.onTap ? ud.grabTarget : o);
    if (tgt.userData.onTap) tgt.userData.onTap();
    else if (ud.info) showInfo(ud.info[0], ud.info[1], o, S.subject && S.subject.color);
  } else if (isTap && !press.obj && infoPanel) hideInfo();
  grab = null; press = null;
}
function endGrab() { if (grab && grab.kind === 'object' && grab.obj.userData.onRelease) grab.obj.userData.onRelease(); grab = null; }

// ---------- HUD ----------
function toast(msg, ms = 3200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
function setHUD() {
  $('#title').textContent = S.subject ? `${(S.topic || S.subject).icon} ${(S.topic || S.subject).name}` : S.phase === 'scan' ? '🔍 Беткейді іздеу' : '✨ AR СЫНЫП';
  document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
  $('#modes').style.display = S.phase === 'subject' ? 'flex' : 'none';
  $('#home').style.display = S.phase === 'subject' ? '' : 'none';
  $('#qlbtn').style.display = S.phase === 'subject' && S.topic !== null ? '' : 'none';
  $('#scanhint').style.display = S.phase === 'scan' ? 'block' : 'none';
}
document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => { S.mode = b.dataset.mode; setHUD(); sfx.click(); }));
$('#home').addEventListener('click', () => showMenu());
// LiDAR AR: көрініп тұрған модельді AR Quick Look-қа жіберу
$('#qlbtn').addEventListener('click', async () => {
  if (!stage) return;
  const box = $('#ql'); box.classList.add('show'); $('#qllink').style.display = 'none'; $('#qldl').style.display = 'none';
  $('#qlmsg').textContent = 'Модель USDZ форматына айналдырылуда…';
  try {
    const name = (S.topic && S.topic.id) || (S.subject && S.subject.id) || 'model';
    const { url, size } = await exportUSDZ(stage, name);
    $('#qllink').href = url; $('#qldl').href = url; $('#qldl').download = name + '.usdz';
    if (quickLookSupported()) { $('#qllink').style.display = 'inline-block'; $('#qlmsg').textContent = `Дайын (${(size / 1048576).toFixed(1)} МБ). Қазір экранда тұрған күйі (ажыратылған болса — ажыратылған күйі) AR-ға жіберіледі.`; }
    else { $('#qldl').style.display = 'inline-block'; $('#qlmsg').textContent = 'Бұл браузер AR Quick Look қолдамайды (тек айфон/айпад Safari). Файлды жүктеп алуға болады.'; }
  } catch (e) { console.error(e); $('#qlmsg').textContent = 'Экспорт сәтсіз: ' + e.message; }
});
$('#qlclose').addEventListener('click', () => $('#ql').classList.remove('show'));
$('#replace').addEventListener('click', () => { closeSubject(); menu.visible = false; anchor.visible = false; S.phase = 'scan'; setHUD(); });
$('#surf').addEventListener('click', () => setSurface(S.surface === 'floor' ? 'table' : 'floor'));
$('#gear').addEventListener('click', () => $('#settings').classList.toggle('show'));
$('#fov').addEventListener('input', (e) => { S.fov[S.lens] = +e.target.value; $('#fovv').textContent = e.target.value + '°'; applyFov(); });
$('#handsOn').addEventListener('change', (e) => { if (hands) hands.enabled = e.target.checked; });
$('#recenter').addEventListener('click', () => { recenter(); toast('Бағыт қалпына келтірілді'); });

// ---------- Басты цикл ----------
const clock = new THREE.Clock();
let handBusy = false; let frame = 0;
function loop() {
  const dt = Math.min(0.05, clock.getDelta()); const t = clock.elapsedTime;
  frame++;
  updateCameraPose();
  camera.updateMatrixWorld();
  if (hands && !handBusy) hands.update(performance.now());
  handleInteraction(dt);
  // қол күйі белгішесі
  const hp = hands && hands.state.present;
  $('#handst').textContent = hands ? (hp ? (hands.state.pinch ? '🤏 Шымшу' : '✋ Қол көрінеді') : '✋ Қолды камераға көрсетіңіз') : '…';
  $('#handst').classList.toggle('ok', !!hp);

  // беткейде белгі
  if (S.phase === 'scan') {
    raycaster.setFromCamera(pointer.active && pointer.source === 'hand' ? pointer.ndc : new THREE.Vector2(0, 0), camera);
    const y = S.surfaceY[S.surface];
    const r = raycaster.ray;
    if (r.direction.y < -0.05) {
      const k = (y - r.origin.y) / r.direction.y;
      if (k > 0.3 && k < 6) { reticle.visible = true; reticle.position.copy(r.origin).addScaledVector(r.direction, k); reticle.scale.setScalar(0.8 + 0.1 * Math.sin(t * 5)); planeMat.uniforms.uCenter.value.set(reticle.position.x, reticle.position.z); }
      else reticle.visible = false;
    } else reticle.visible = false;
    surfacePlane.visible = true;
  } else { reticle.visible = false; }
  planeMat.uniforms.uTime.value = t;
  if (S.phase !== 'scan') planeMat.uniforms.uCenter.value.set(anchor.position.x, anchor.position.z);

  // мәзір анимациясы
  if (menu.visible) menu.children.forEach((c) => {
    if (c.userData.holo) c.userData.holo.uniforms.uTime.value = t;
    if (c.userData.bob !== undefined) c.position.y = -0.02 + Math.sin(t * 1.4 + c.userData.bob) * 0.012;
    if (c.userData.spin) c.rotation.z += c.userData.spin * dt;
  });
  if (subMenu) subMenu.children.forEach((c) => {
    if (c.userData.holo) { c.userData.holo.uniforms.uTime.value = t; if (c !== hovered) c.userData.holo.uniforms.uHover.value = c.userData.active ? 0.6 : 0; }
  });
  // субменю мен тақырып әрқашан камераға қарасын (тек Y осі бойынша)
  if (subMenu) {
    const c = camera.getWorldPosition(new THREE.Vector3()); anchor.worldToLocal(c);
    subMenu.rotation.set(subMenu.userData.tilt || 0, Math.atan2(c.x - subMenu.position.x, c.z - subMenu.position.z), 0, 'YXZ');
  }
  pedestal.children.forEach((c) => { if (c.userData.spin) c.rotation.z += c.userData.spin * dt; });
  if (pedestal.userData.beamMat) pedestal.userData.beamMat.uniforms.uTime.value = t;
  if (infoPanel) { infoTimer -= dt; if (infoTimer < 0) hideInfo(); }

  // сенсорлы масштаб
  if (wheelScale !== 1 && stage) {
    const target = grab && grab.kind === 'object' ? grab.obj : stage;
    target.scale.multiplyScalar(wheelScale); target.scale.clampScalar(0.2, 6); wheelScale = 1;
  }
  tweens.update(dt);
  if (S.subjectInst && S.subjectInst.update) S.subjectInst.update(dt, t);
  if (stage) stage.traverse((o) => { if (o.userData.holo && o.userData.holo.uniforms) o.userData.holo.uniforms.uTime.value = t; });
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------- Камера таңдау ----------
function setLens(l) {
  S.lens = l; $('#fov').value = S.fov[l]; $('#fovv').textContent = S.fov[l] + '°';
  $('#l05').classList.toggle('on', l === 'ultra'); $('#l1').classList.toggle('on', l === 'wide');
  $('#l05').style.outline = l === 'ultra' ? '2px solid #5ff0ff' : ''; $('#l1').style.outline = l === 'wide' ? '2px solid #5ff0ff' : '';
  applyFov();
}
let camInfo = null;
function applyCam(cam) {
  camInfo = cam; setLens(cam.lens);
  $('#lens').textContent = (cam.lens === 'ultra' ? '✅ 0.5× ультра кең: ' : '⚠️ 0.5× табылмады, қазір: ') + cam.label;
  if (cam.lens !== 'ultra') toast('0.5× камера автоматты табылмады — ⚙️ баптаулардан «Камера» тізімінен таңдаңыз', 6000);
}
async function fillCamList(cur) {
  const sel = $('#camsel'); sel.innerHTML = '';
  for (const d of await listBackCameras()) { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Камера'; o.selected = d.deviceId === cur; sel.appendChild(o); }
}
$('#camsel').addEventListener('change', async (e) => {
  try { const cam = await startCamera($('#cam'), { deviceId: e.target.value }); applyCam(cam); rememberCamera(cam.deviceId, cam.lens); resize(); } catch (err) { toast('Бұл камера ашылмады'); }
});
$('#l05').addEventListener('click', () => { setLens('ultra'); if (camInfo) rememberCamera(camInfo.deviceId, 'ultra'); });
$('#l1').addEventListener('click', () => { setLens('wide'); if (camInfo) rememberCamera(camInfo.deviceId, 'wide'); });

// ---------- Іске қосу ----------
async function start() {
  $('#startbtn').disabled = true; $('#startmsg').textContent = 'Рұқсаттар сұралуда…';
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') toast('Гироскопқа рұқсат берілмеді — объектілер бекітілмейді');
    }
  } catch (e) { console.warn(e); }
  addEventListener('deviceorientation', onOrientation);
  beep(1, 0.01, 'sine', 0.0001); // iOS аудионы ашу
  try {
    const cam = await startCamera($('#cam'));
    applyCam(cam);
    fillCamList(cam.deviceId);
  } catch (e) {
    $('#startmsg').textContent = 'Камера ашылмады: ' + e.message + '. Safari-де HTTPS арқылы ашыңыз және камераға рұқсат беріңіз.';
    $('#startbtn').disabled = false; return;
  }
  $('#start').classList.add('hide');
  resize();
  setTimeout(() => { if (S.orientationOK) recenter(); }, 300);
  S.phase = 'scan'; setHUD();
  toast('Телефонды еденге (немесе үстелге) бағыттаңыз', 4000);
  // Қолды тану моделін фонда жүктеу
  const ht = new HandTracker($('#cam'), overlay);
  $('#handst').textContent = '⏳ Қол моделі жүктелуде…';
  ht.init('./vendor/').then(() => { hands = ht; toast('✋ Қолмен басқару қосылды: сұқ саусақ пен бас бармақты қосып «шымшыңыз»'); })
    .catch((e) => { console.error(e); toast('Қол тану іске қосылмады, экранды түртіп басқарыңыз'); });
}

$('#startbtn').addEventListener('click', start);
buildMenu();
resize();
setSurface('floor');
setHUD();
requestAnimationFrame(loop);

// Компьютерде (камерасыз) көрсету режимі: ?demo
if (location.search.includes('demo')) {
  $('#start').classList.add('hide'); S.phase = 'scan'; setHUD();
  setTimeout(() => {
    placeAnchorAt(new THREE.Vector3(0, S.surfaceY.floor, -1.6)); showMenu();
    const m = location.search.match(/subject=(\w+)/); if (m) { const s = SUBJECTS.find((x) => x.id === m[1]); if (s) openSubject(s); }
  }, 200);
}
window.__ar = { getSub: () => subMenu, S, openSubject, SUBJECTS, scene, camera, stageBase, setDesk: (p, y) => { deskPitch = p; deskYaw = y; } };
