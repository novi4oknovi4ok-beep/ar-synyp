// Тақырып: компьютер құрылысы. Жүйелік блок — ажырату, құрастыру ойыны, қосу; екілік санау жүйесі
import { THREE, stdMat, glassMat, makeLabel, makeCanvasTexture, makeHoloButton } from '../../lib.js';
import { setGlow } from './ui.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

const INFO = {
  case: ['Корпус', 'Барлық бөлшектерді ұстап, қорғайтын қорап. Ішінде ауа айналымы үшін желдеткіштер орнатылады.'],
  mobo: ['Аналық (жүйелік) плата', 'Компьютердің «жүйке жүйесі»: барлық бөлшекті бір-бірімен байланыстырады. Онда процессор ұясы (сокет), жад слоттары, PCIe слоттары және чипсет орналасқан.'],
  cpu: ['Процессор (CPU)', 'Компьютердің «миы». Секундына миллиардтаған амал орындайды. Негізгі сипаттамалары: ядро саны, жиілігі (ГГц), кэш көлемі.'],
  cooler: ['Салқындатқыш (кулер)', 'Процессордың жылуын радиатор қабырғаларына беріп, желдеткішпен үрлеп шығарады. Онсыз процессор бірнеше секундта қызып кетеді.'],
  ram: ['Жедел жад (RAM)', 'Қазір жұмыс істеп тұрған бағдарламалар мен деректер уақытша сақталатын жылдам жад. Қуат сөнгенде ақпарат өшеді. Көлемі: 8, 16, 32 ГБ.'],
  gpu: ['Бейнекарта (GPU)', 'Кескін мен 3D графиканы өңдейді. Мыңдаған шағын ядросы бар, сондықтан ойындарда және жасанды интеллектте қолданылады.'],
  psu: ['Қуат блогы (PSU)', 'Розеткадағы 220 В айнымалы токты компьютерге қажет 12 В, 5 В, 3,3 В тұрақты токқа түрлендіреді. Қуаты ваттпен (W) өлшенеді.'],
  ssd: ['SSD M.2 жинақтағышы', 'Флеш-жадқа негізделген тұрақты жад. Қозғалмалы бөлшегі жоқ, HDD-дан 10–50 есе жылдам. Операциялық жүйе осында орнатылады.'],
  hdd: ['Қатты диск (HDD)', 'Деректер айналатын магниттік дискілерде сақталады. Арзан әрі көлемі үлкен, бірақ SSD-ден баяу.'],
  fan: ['Корпус желдеткіші', 'Корпусқа салқын ауаны алдынан кіргізіп, ыстық ауаны артқа шығарады.'],
};

function pcbTexture() {
  return makeCanvasTexture((x, W, H) => {
    x.fillStyle = '#0f3a24'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(120,255,170,0.35)'; x.lineWidth = 2;
    for (let i = 0; i < 70; i++) { x.beginPath(); let px = Math.random() * W, py = Math.random() * H; x.moveTo(px, py); for (let k = 0; k < 4; k++) { if (k % 2) px += (Math.random() - 0.5) * 200; else py += (Math.random() - 0.5) * 200; x.lineTo(px, py); } x.stroke(); }
    x.fillStyle = '#c9a24a'; for (let i = 0; i < 120; i++) x.fillRect(Math.random() * W, Math.random() * H, 4, 4);
    x.fillStyle = '#222'; x.fillRect(W * 0.62, H * 0.62, 70, 70);
  }, 512, 512);
}
function fanMesh(r, color = 0x222831) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.08, 6, 32), stdMat(color));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 0.2, 16), stdMat(0x111111)); hub.rotation.x = Math.PI / 2;
  const blades = new THREE.Group();
  for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.65, r * 0.25, r * 0.03), stdMat(0x3a4048, { transparent: true, opacity: 0.9 })); b.position.x = r * 0.5; b.rotation.x = 0.5; const p = new THREE.Group(); p.add(b); p.rotation.z = (i / 7) * Math.PI * 2; blades.add(p); }
  g.add(ring, hub, blades); g.userData.blades = blades;
  return g;
}

export default {
  id: 'pc', name: 'Компьютер құрылысы', icon: '🖥️', color: 0x33e1ff, taskCount: 5, top: 0.6,
  hint: 'Бөлшекті түртіп ақпарат алыңыз, «Ажырату» арқылы 3D-ге бөліңіз',
  create(ctx) {
    const { stage, tweens, particles, soft, sfx } = ctx;
    const pc = new THREE.Group(); pc.position.y = 0.01; stage.add(pc);
    const parts = []; const fans = []; const rgb = [];
    let powered = false; let game = false; let placed = 0;

    const W = 0.42, H = 0.44, D = 0.2;
    // Корпус
    const caseG = new THREE.Group();
    const frameM = stdMat(0x1c2128, { metalness: 0.7, roughness: 0.35 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.006), frameM); back.position.set(0, H / 2, -D / 2); caseG.add(back);
    const top = new THREE.Mesh(new THREE.BoxGeometry(W, 0.006, D), frameM); top.position.set(0, H, 0); caseG.add(top);
    const bot = top.clone(); bot.position.y = 0.003; caseG.add(bot);
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.006, H, D), frameM); side.position.set(-W / 2, H / 2, 0); caseG.add(side);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.006, H, D), glassMat(0x88ccff, 0.15)); front.position.set(W / 2, H / 2, 0); caseG.add(front);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glassMat(0x99ddff, 0.08)); glass.position.set(0, H / 2, D / 2); glass.userData.noPick = true; caseG.add(glass);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)), new THREE.LineBasicMaterial({ color: 0x33e1ff, transparent: true, opacity: 0.6 })); edges.position.y = H / 2; caseG.add(edges);
    caseG.traverse((m) => { if (m.isMesh && m !== glass) { m.userData.interactive = true; m.userData.info = INFO.case; } });
    pc.add(caseG);

    function part(key, obj, home, explodeOff, extra = {}) {
      obj.position.copy(home); obj.userData.home = home.clone(); obj.userData.exp = home.clone().add(explodeOff);
      obj.userData.interactive = true; obj.userData.grab = true; obj.userData.info = INFO[key]; obj.userData.key = key;
      obj.userData.onRelease = () => trySnap(obj);
      Object.assign(obj.userData, extra);
      pc.add(obj); parts.push(obj); return obj;
    }

    // Аналық плата
    const mobo = new THREE.Group();
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.006), new THREE.MeshStandardMaterial({ map: pcbTexture(), roughness: 0.6 }));
    mobo.add(pcb);
    for (let i = 0; i < 2; i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.14, 0.008), stdMat(0x111111)); sl.position.set(0.075 + i * 0.016, 0.05, 0.006); mobo.add(sl); }
    const pcie = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.008, 0.008), stdMat(0x111111)); pcie.position.set(-0.02, -0.05, 0.006); mobo.add(pcie);
    const io = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.03), stdMat(0x777f88, { metalness: 0.8 })); io.position.set(-0.13, 0.08, 0.018); mobo.add(io);
    part('mobo', mobo, V(-0.04, 0.27, -D / 2 + 0.01), V(0, 0.05, -0.12));

    // Процессор
    const cpu = new THREE.Group();
    const sub = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.004), stdMat(0x1d6b3a)); cpu.add(sub);
    const ihs = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.004), stdMat(0xd9dde2, { metalness: 0.95, roughness: 0.2 })); ihs.position.z = 0.004; cpu.add(ihs);
    const cpuLbl = makeLabel('CPU', { size: 0.012, bg: null, color: '#333' }); cpuLbl.position.z = 0.007; cpu.add(cpuLbl);
    part('cpu', cpu, V(-0.04, 0.32, -D / 2 + 0.017), V(0, 0.02, 0.32));

    // Кулер
    const cooler = new THREE.Group();
    for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.0015, 0.06), stdMat(0xc0c8d0, { metalness: 0.9, roughness: 0.25 })); f.position.set(0, -0.035 + i * 0.0055, 0.04); cooler.add(f); }
    for (let i = 0; i < 3; i++) { const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 8), stdMat(0xb87333, { metalness: 0.9 })); hp.position.set(-0.02 + i * 0.02, 0, 0.04); cooler.add(hp); }
    const cf = fanMesh(0.035); cf.position.set(0, 0, 0.075); cooler.add(cf); fans.push(cf);
    part('cooler', cooler, V(-0.04, 0.32, -D / 2 + 0.02), V(0, 0.05, 0.2));

    // RAM
    for (let i = 0; i < 2; i++) {
      const ram = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.13, 0.032), stdMat(0x0b5a3a)); ram.add(b);
      for (let k = 0; k < 4; k++) { const ch = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.016), stdMat(0x111111)); ch.position.set(0, -0.045 + k * 0.03, 0); ram.add(ch); }
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.13, 0.005), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000 })); led.position.z = 0.018; ram.add(led); rgb.push(led.material);
      part('ram', ram, V(0.035 + i * 0.016, 0.32, -D / 2 + 0.028), V(i * 0.05, 0.02, 0.3), { expQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)) }); // ажыратқанда бет жағымен бұрылады
    }

    // GPU
    const gpu = new THREE.Group();
    const gb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.045, 0.11), stdMat(0x22262c, { metalness: 0.6 })); gpu.add(gb);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.006, 0.11), stdMat(0x3a4250, { metalness: 0.7 })); shroud.position.y = -0.025; gpu.add(shroud);
    for (let i = 0; i < 2; i++) { const f = fanMesh(0.036); f.rotation.x = Math.PI / 2; f.position.set(-0.06 + i * 0.12, -0.03, 0); gpu.add(f); fans.push(f); }
    const gstrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.004), new THREE.MeshStandardMaterial({ color: 0x222222 })); gstrip.position.set(0, 0.0, 0.057); gpu.add(gstrip); rgb.push(gstrip.material);
    const gl = makeLabel('GPU', { size: 0.016, bg: null, color: '#9fe' }); gl.position.set(0.08, 0.0, 0.058); gpu.add(gl);
    part('gpu', gpu, V(-0.06, 0.2, -D / 2 + 0.065), V(0, -0.02, 0.3));

    // SSD
    const ssd = new THREE.Group();
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.02, 0.003), stdMat(0x0d4f8f)); ssd.add(sb);
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.002), stdMat(0x111111)); sl.position.z = 0.002; ssd.add(sl);
    part('ssd', ssd, V(-0.06, 0.255, -D / 2 + 0.016), V(-0.12, 0.08, 0.25));

    // PSU
    const psu = new THREE.Group();
    const pb = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.085, 0.14), stdMat(0x15181c, { metalness: 0.6 })); psu.add(pb);
    const pf = fanMesh(0.04); pf.rotation.x = Math.PI / 2; pf.position.y = 0.044; psu.add(pf); fans.push(pf);
    const pl = makeLabel('650W', { size: 0.016, bg: null, color: '#ffd27a' }); pl.position.set(0, 0, 0.071); psu.add(pl);
    part('psu', psu, V(-0.12, 0.048, 0), V(-0.12, -0.0, 0.32));

    // HDD
    const hdd = new THREE.Group();
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.026, 0.14), stdMat(0x9aa3ad, { metalness: 0.9, roughness: 0.3 })); hdd.add(hb);
    const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.08), stdMat(0xffffff)); hl.rotation.x = -Math.PI / 2; hl.position.y = 0.0135; hdd.add(hl);
    part('hdd', hdd, V(0.12, 0.04, 0), V(0.2, 0.05, 0.3));

    // Корпус желдеткіші (алдыңғы)
    for (let i = 0; i < 2; i++) {
      const f = fanMesh(0.055, 0x1a1f25); f.rotation.y = Math.PI / 2; fans.push(f);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.003, 6, 40), new THREE.MeshStandardMaterial({ color: 0x222222 })); f.add(ring); rgb.push(ring.material);
      part('fan', f, V(W / 2 - 0.015, 0.2 + i * 0.13, 0), V(0.18, 0, 0));
    }

    // монитор голограммасы
    const scrTex = makeCanvasTexture(() => {}, 512, 300);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.MeshBasicMaterial({ map: scrTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    screen.position.set(0, H + 0.15, 0); screen.visible = false; screen.userData.noPick = true; stage.add(screen);
    let bootT = 0;
    function drawScreen() {
      const { ctx: x, canvas: c } = scrTex.userData; const w = c.width, h = c.height;
      x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(0,25,40,0.85)'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#33e1ff'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
      x.fillStyle = '#7fffd0'; x.font = '22px monospace';
      const lines = ['AR-BIOS v2.6 … OK', 'CPU: 8 ядро @ 4.2 ГГц … OK', 'RAM: 2 × 16 ГБ … OK', 'GPU: 12 ГБ … OK', 'SSD: 1 ТБ NVMe … OK', 'Жүйе жүктелуде …', '✔ Компьютер жұмыс істеп тұр!'];
      const n = Math.min(lines.length, Math.floor(bootT * 2));
      for (let i = 0; i < n; i++) x.fillText(lines[i], 20, 40 + i * 36);
      if (n >= lines.length) { x.fillStyle = '#33e1ff'; x.fillRect(20, h - 30, (w - 40) * Math.min(1, (bootT - 3.5) / 2), 10); }
      scrTex.needsUpdate = true;
    }

    function setExploded(on, dur = 1.0) {
      for (const p of parts) { const from = p.position.clone(); const to = on ? p.userData.exp : p.userData.home; const fq = p.quaternion.clone(); tweens.add(dur, (e) => { p.position.lerpVectors(from, to, e); p.quaternion.slerpQuaternions(fq, on && p.userData.expQ ? p.userData.expQ : new THREE.Quaternion(), e); }); p.userData.placed = !on; }
    }
    function trySnap(p) {
      if (!game || p.userData.placed) return;
      if (p.position.distanceTo(p.userData.home) < 0.08) {
        p.userData.placed = true; placed++;
        const from = p.position.clone(), fq = p.quaternion.clone();
        tweens.add(0.3, (e) => { p.position.lerpVectors(from, p.userData.home, e); p.quaternion.slerpQuaternions(fq, new THREE.Quaternion(), e); });
        for (let i = 0; i < 30; i++) particles.emit(p.userData.home, V().randomDirection().multiplyScalar(0.25), 0x50ff90, { life: 0.6, size: 0.012 });
        sfx.ok();
        const total = parts.length;
        if (placed >= total) { game = false; ctx.info('🎉 Компьютер жиналды!', 'Барлық бөлшек өз орнында. Енді «Қосу» түймесін басып, компьютерді іске қосыңыз!', screen); setPower(true); }
        else ctx.toast(`✅ ${p.userData.info[0]} орнатылды (${placed}/${total})`);
      } else ctx.toast('Жақынырақ әкеліңіз — бөлшек өз орнына «тартылады»');
    }
    function startGame() {
      game = true; placed = 0; setPower(false);
      parts.forEach((p, i) => {
        const a = (i / parts.length) * Math.PI * 1.6 - Math.PI * 0.8 + Math.PI / 2;
        const to = V(Math.cos(a) * 0.45, 0.1 + (i % 3) * 0.12, Math.sin(a) * 0.3 + 0.12);
        const from = p.position.clone(); tweens.add(1, (e) => p.position.lerpVectors(from, to, e)); p.userData.placed = false;
      });
      ctx.info('🎮 Құрастыру ойыны', 'Бөлшектер шашылып кетті! Әр бөлшекті шымшып алып, корпустағы өз орнына апарыңыз. Дұрыс орынға жақындағанда бөлшек өзі бекиді. Ретін ойлаңыз: алдымен аналық плата, кейін процессор, кулер, жад…', null);
    }
    function setPower(on) {
      powered = on; screen.visible = on; bootT = 0;
      if (on) { sfx.ok(); ctx.toast('⚡ Қуат берілді — желдеткіштер айналуда'); }
    }

    // ---- Екілік санау ----
    const bin = new THREE.Group(); bin.position.set(0, 0.02, 0.28); bin.visible = false; stage.add(bin);
    const bits = [0, 0, 0, 0, 0, 0, 0, 0];
    const bulbs = [];
    const binTex = makeCanvasTexture(() => {}, 512, 128);
    const binScr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshBasicMaterial({ map: binTex, transparent: true, depthWrite: false }));
    binScr.position.set(0, 0.22, 0); bin.add(binScr);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 18, 12), new THREE.MeshStandardMaterial({ color: 0x333a40, emissive: 0x000000 }));
      m.position.set((i - 3.5) * 0.05, 0.1, 0); bin.add(m); bulbs.push(m);
      const l = makeLabel(String(2 ** (7 - i)), { size: 0.016 }); l.position.set((i - 3.5) * 0.05, 0.06, 0); bin.add(l);
      m.userData.interactive = true; m.userData.isButton = true;
      m.userData.onPress = () => { bits[i] ^= 1; drawBin(); ctx.tasks.notify(); };
    }
    function drawBin() {
      const n = bits.reduce((a, b, i) => a + b * 2 ** (7 - i), 0);
      bulbs.forEach((b, i) => setGlow(b, bits[i] ? 0xffe066 : 0x333a40, bits[i] ? 0xffaa00 : 0));
      const { ctx: x, canvas: c } = binTex.userData; x.clearRect(0, 0, c.width, c.height);
      x.fillStyle = 'rgba(0,25,40,0.85)'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#33e1ff'; x.lineWidth = 3; x.strokeRect(2, 2, c.width - 4, c.height - 4);
      x.fillStyle = '#fff'; x.font = 'bold 34px monospace'; x.textBaseline = 'middle';
      const ch = n >= 32 && n < 127 ? ` = '${String.fromCharCode(n)}'` : '';
      x.fillText(`${bits.join('')}₂ = ${n}₁₀${ch}`, 20, 64); binTex.needsUpdate = true;
    }
    drawBin();
    const binInfo = makeHoloButton({ icon: 'ℹ️', label: 'Екілік код', w: 0.1, h: 0.07, onPress: () => ctx.info('Екілік санау жүйесі', 'Компьютер тек 0 мен 1-ді «түсінеді» (ток жоқ / бар). 8 бит = 1 байт, ол 0-ден 255-ке дейінгі санды сақтайды. Шамдарды түртіп, сан құрастырыңыз: мысалы 01000001 = 65 = «A» әрпі (ASCII).', bin) });
    binInfo.position.set(0.27, 0.1, 0); bin.add(binInfo);

    // ---- Тапсырмалар ----
    const value = () => bits.reduce((a, b, i) => a + b * 2 ** (7 - i), 0);
    const showBin = (on) => { bin.visible = on; pc.visible = !on; bits.fill(0); drawBin(); };
    function prepare(binary) { game = false; setPower(false); showBin(binary); if (!binary) setExploded(true, 0.6); }
    for (const p of parts) p.userData.onTap = () => { if (!ctx.tasks.pick(p.userData.key)) ctx.info(p.userData.info[0], p.userData.info[1], p); };
    const tasks = [
      { q: 'Компьютердің «миы» — барлық есептеуді орындайтын бөлшекті тауып, түртіңіз.', pick: 'cpu', setup: () => prepare(false), hint: 'Кішкентай шаршы микросхема, бетінде CPU деп жазылған.', explain: 'Бұл — процессор (CPU). Ол секундына миллиардтаған амал орындайды.' },
      { q: 'Қуат сөнгенде ішіндегі ақпарат өшіп қалатын жадты түртіңіз.', pick: 'ram', setup: () => prepare(false), hint: 'Ұзын жіңішке жасыл планкалар, екеуі қатар тұрады.', explain: 'Бұл — жедел жад (RAM). SSD мен HDD ақпаратты қуатсыз да сақтайды.' },
      { q: 'Розеткадағы 220 В токты 12, 5 және 3,3 вольтқа түрлендіретін бөлшекті түртіңіз.', pick: 'psu', setup: () => prepare(false), hint: 'Үстінде желдеткіші бар ауыр қорап, 650W деген жазуы бар.', explain: 'Бұл — қуат блогы (PSU).' },
      { q: 'Шамдарды түртіп, 13 санын екілік кодпен жазыңыз.', check: () => value() === 13, setup: () => prepare(true), hint: '13 = 8 + 4 + 1. Осы сандардың үстіндегі шамдарды жағыңыз.', explain: '13 = 8 + 4 + 1, яғни 1101₂.' },
      { q: 'Латынның «A» әрпінің ASCII коды — 65. Оны екілік кодпен жазыңыз.', check: () => value() === 65, setup: () => prepare(true), hint: '65 = 64 + 1.', explain: '65 = 64 + 1, яғни 01000001₂. Мәтін компьютерде осылай сандармен сақталады.' },
    ];

    const menu = () => ctx.setSubMenu([
      { icon: '💥', label: 'Ажырату', onPress: () => { game = false; setExploded(true); ctx.toast('Бөлшектерге ажыратылды — әрқайсысын ұстап, айналдырып қараңыз'); } },
      { icon: '🔧', label: 'Құрастыру', onPress: () => { game = false; setExploded(false); } },
      { icon: '🎮', label: 'Ойын', onPress: startGame },
      { icon: '⚡', label: 'Қосу/Өшіру', onPress: () => setPower(!powered) },
      { icon: '🔢', label: 'Екілік код', onPress: () => { bin.visible = !bin.visible; pc.visible = true; } },
    ]);

    let acc = 0;
    return {
      tasks, top: () => (ctx.tasks.active && bin.visible ? 0.32 : 0.6),
      reset() { game = false; showBin(false); setExploded(false, 0.6); menu(); },
      update(dt, t) {
        acc += dt;
        for (const f of fans) f.userData.blades.rotation.z += dt * (powered ? 25 : 0);
        rgb.forEach((m, i) => { if (powered) { m.color.setHSL((t * 0.2 + i * 0.12) % 1, 1, 0.5); m.emissive.setHSL((t * 0.2 + i * 0.12) % 1, 1, 0.5); } else { m.emissive.setHex(0); m.color.setHex(0x222222); } });
        if (powered) {
          bootT += dt; drawScreen();
          // деректер ағыны: SSD → RAM → CPU → GPU
          if (acc > 0.06) {
            const path = [parts.find((p) => p.userData.key === 'ssd'), parts.find((p) => p.userData.key === 'ram'), parts.find((p) => p.userData.key === 'cpu'), parts.find((p) => p.userData.key === 'gpu')];
            const k = Math.floor(Math.random() * 3);
            const a = path[k].position.clone().add(pc.position), b = path[k + 1].position.clone().add(pc.position);
            a.z += 0.03; b.z += 0.03;
            particles.emit(a, b.sub(a).multiplyScalar(2.2), [0x33e1ff, 0x50ff90, 0xffd24d][k], { life: 0.45, size: 0.01 });
          }
        }
        // орта: «екілік жаңбыр»
        if (acc > 0.06) {
          acc = 0;
          const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 0.3;
          soft.emit(V(Math.cos(a) * r, 0.9, Math.sin(a) * r), V(0, -0.18, 0), Math.random() < 0.5 ? new THREE.Color(0x33e1ff) : new THREE.Color(0x50ff90), { life: 5, size: 0.012 });
        }
      },
    };
  },
};
