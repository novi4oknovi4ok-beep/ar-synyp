// ФИЗИКА: Ньютон бесігі, плазма шары, призма (жарық дисперсиясы), гравитация
import { THREE, stdMat, glassMat, holoMat, makeLabel, lightningPoints } from '../lib.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

export default {
  id: 'phys', name: 'Физика', icon: '⚛️', tagline: 'Тәжірибелер · Wow!', color: 0x5f9dff,
  hint: 'Шетіндегі шарды шымшып тартып жіберіңіз',
  create(ctx) {
    const { stage, tweens, particles, soft, sfx } = ctx;
    const exps = {}; let cur = null;

    // ================= 1. НЬЮТОН БЕСІГІ =================
    {
      const g = new THREE.Group(); g.name = 'cradle';
      const metal = stdMat(0xc9d3dc, { metalness: 0.95, roughness: 0.15 });
      const frameM = stdMat(0x2b3440, { metalness: 0.7, roughness: 0.3 });
      const W = 0.34, H = 0.34, D = 0.14, L = 0.2, r = 0.025;
      const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, 0.02, D + 0.04), frameM); base.position.y = 0.01; g.add(base);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, H, 8), metal); p.position.set(sx * W / 2, H / 2 + 0.02, sz * D / 2); g.add(p); }
      for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, W, 8), metal); b.rotation.z = Math.PI / 2; b.position.set(0, H + 0.02, sz * D / 2); g.add(b); }
      const balls = [];
      const strM = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
      for (let i = 0; i < 5; i++) {
        const piv = new THREE.Group(); piv.position.set((i - 2) * 2 * r, H + 0.02, 0); g.add(piv);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), metal.clone()); ball.position.y = -L;
        const sg = new THREE.BufferGeometry().setFromPoints([V(0, 0, -D / 2), V(0, -L, 0), V(0, 0, D / 2)]);
        piv.add(new THREE.Line(sg, strM), ball);
        ball.userData.interactive = true;
        ball.userData.info = ['Ньютон бесігі', 'Импульс пен энергияның сақталу заңы. Бір шар соқтығысқанда оның импульсі ортадағы шарлар арқылы беріліп, ең шеткі шар дәл сондай жылдамдықпен ұшып шығады. Екі шарды тартсаңыз — екі шар ұшады!'];
        if (i === 0 || i === 4) {
          ball.userData.grab = true; ball.userData.noRoll = true;
          ball.userData.onGrab = () => (sim.held = i);
          ball.userData.onDrag = () => {
            const wp = ball.getWorldPosition(new THREE.Vector3()); g.worldToLocal(wp);
            let a = Math.atan2(wp.x - piv.position.x, -(wp.y - piv.position.y));
            a = i === 0 ? Math.min(0, Math.max(-1.3, a)) : Math.max(0, Math.min(1.3, a));
            sim.th[i === 0 ? 0 : 1] = a; sim.w[i === 0 ? 0 : 1] = 0; ball.position.set(0, -L, 0);
          };
          ball.userData.onRelease = () => { sim.held = -1; ball.position.set(0, -L, 0); };
        }
        balls.push({ piv, ball });
      }
      const sim = { th: [-0.9, 0], w: [0, 0], held: -1 };
      const lb = makeLabel('Ньютон бесігі — импульс сақталуы', { size: 0.025 }); lb.position.set(0, H + 0.09, 0); g.add(lb);
      g.userData.update = (dt) => {
        const k = 9.8 / L; const steps = 4; const h = dt / steps;
        for (let s = 0; s < steps; s++) {
          for (let j = 0; j < 2; j++) { if (sim.held === (j ? 4 : 0)) continue; sim.w[j] += -k * Math.sin(sim.th[j]) * h; sim.w[j] *= 1 - 0.04 * h; sim.th[j] += sim.w[j] * h; }
          // соқтығыс
          if (sim.th[0] > 0 && sim.held !== 0) { sim.w[1] += sim.w[0] * 0.985; sim.w[0] = 0; sim.th[0] = 0; hit(); }
          if (sim.th[1] < 0 && sim.held !== 4) { sim.w[0] += sim.w[1] * 0.985; sim.w[1] = 0; sim.th[1] = 0; hit(); }
        }
        balls[0].piv.rotation.z = -sim.th[0] * -1; balls[4].piv.rotation.z = sim.th[1];
        balls[0].piv.rotation.z = sim.th[0];
      };
      function hit() { sfx.click(); const p = V(-r, H + 0.02 - L, 0); for (let i = 0; i < 6; i++) particles.emit(p.clone().add(V((Math.random() - 0.5) * 0.2, 0, 0)), V((Math.random() - 0.5) * 0.1, Math.random() * 0.1, (Math.random() - 0.5) * 0.1), 0x9fd0ff, { life: 0.4, size: 0.006 }); }
      exps.cradle = g;
    }

    // ================= 2. ПЛАЗМА ШАРЫ =================
    {
      const g = new THREE.Group(); g.name = 'plasma';
      const R0 = 0.13, cy = 0.2;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.08, 32), stdMat(0x111418, { metalness: 0.6, roughness: 0.3 })); base.position.y = 0.04; g.add(base);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(R0, 48, 32), glassMat(0x9a7bff, 0.18)); sphere.position.y = cy; g.add(sphere);
      sphere.userData.interactive = true;
      sphere.userData.info = ['Плазма шары (Тесла)', 'Ортадағы электродқа жоғары жиілікті жоғары кернеу беріледі. Шыны ішіндегі сиретілген инертті газ иондалып, плазма жіпшелері пайда болады. Саусақты жақындатсаңыз — денеңіз жерге тұйықталу жолын жасайды, сондықтан разряд саусаққа қарай тартылады!'];
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffb0ff })); core.position.y = cy; g.add(core);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xc060ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(0.16); glow.position.y = cy; g.add(glow);
      const N = 9; const bolts = []; const boltM = new THREE.MeshBasicMaterial({ color: 0xff8cff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      for (let i = 0; i < N; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), boltM); m.userData.noPick = true; g.add(m); bolts.push({ m, th: Math.random() * 6.28, ph: Math.random() * 3.14, s1: 0.5 + Math.random(), s2: 0.4 + Math.random() }); }
      const lb = makeLabel('Плазма шары — саусағыңызды жақындатыңыз ⚡', { size: 0.022 }); lb.position.set(0, cy + R0 + 0.06, 0); g.add(lb);
      let frame = 0;
      g.userData.update = (dt, t) => {
        frame++;
        const center = V(0, cy, 0);
        // курсор сәулесі шарға жақын ба?
        let touch = null;
        const p = ctx.pointer();
        if (p.active) {
          const ray = ctx.cursorRay().clone();
          const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(); ray.applyMatrix4(inv);
          const cp = new THREE.Vector3(); ray.closestPointToPoint(center, cp);
          const d = cp.distanceTo(center);
          if (d < R0 * 1.8) touch = center.clone().add(cp.sub(center).normalize().multiplyScalar(R0 * 0.98));
        }
        glow.scale.setScalar(0.15 + Math.sin(t * 13) * 0.01);
        if (frame % 2) return;
        bolts.forEach((b, i) => {
          b.th += dt * b.s1 * 2; b.ph += dt * b.s2 * 1.4;
          let end = V(Math.sin(b.ph) * Math.cos(b.th), Math.cos(b.ph), Math.sin(b.ph) * Math.sin(b.th)).multiplyScalar(R0 * 0.97).add(center);
          if (touch && i < 6) end = touch.clone().add(V((Math.random() - 0.5) * 0.01, (Math.random() - 0.5) * 0.01, (Math.random() - 0.5) * 0.01));
          const pts = lightningPoints(center, end, 10, touch && i < 6 ? 0.035 : 0.05);
          b.m.geometry.dispose();
          b.m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, touch && i < 6 ? 0.0022 : 0.0014, 3);
        });
        boltM.color.setHex(touch ? 0xffc8ff : 0xff8cff);
        if (touch) { for (let i = 0; i < 2; i++) particles.emit(touch, V((Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15), 0xffd0ff, { life: 0.3, size: 0.01 }); if (Math.random() < 0.25) sfx.zap(); }
      };
      exps.plasma = g;
    }

    // ================= 3. ПРИЗМА =================
    {
      const g = new THREE.Group(); g.name = 'prism';
      const cy = 0.16;
      const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 3), glassMat(0xddf4ff, 0.35));
      prism.position.set(0, cy, 0); g.add(prism);
      prism.add(new THREE.LineSegments(new THREE.EdgesGeometry(prism.geometry), new THREE.LineBasicMaterial({ color: 0xbff4ff })));
      prism.userData.interactive = true; prism.userData.grab = true; prism.userData.noMove = true; prism.userData.yawOnly = true;
      prism.userData.info = ['Жарық дисперсиясы', 'Ақ жарық — түрлі түсті сәулелердің қоспасы. Призмада әр түстің сыну көрсеткіші әртүрлі: күлгін сәуле көбірек, қызыл сәуле азырақ сынады. Сондықтан ақ жарық кемпірқосаққа жіктеледі (Ньютон, 1666). Призманы шымшып бұрып көріңіз!'];
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), stdMat(0x333333, { metalness: 0.7 })); lamp.position.set(-0.3, cy, 0); g.add(lamp);
      const beamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const inBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.27, 8), beamM); inBeam.rotation.z = Math.PI / 2; inBeam.position.set(-0.15, cy, 0); g.add(inBeam);
      const cols = [0xff2020, 0xff8a00, 0xffee00, 0x30ff40, 0x00b8ff, 0x3030ff, 0x9a30ff];
      const names = ['қызыл', 'сарғылт', 'сары', 'жасыл', 'көгілдір', 'көк', 'күлгін'];
      const rays = cols.map((c, i) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.006), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.geometry.translate(0.2, 0, 0); m.position.set(0.02, cy, 0); m.userData.noPick = true; g.add(m); return m;
      });
      const screenM = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.22), new THREE.MeshBasicMaterial({ color: 0x223344, transparent: true, opacity: 0.4, side: THREE.DoubleSide }));
      screenM.position.set(0.38, cy, 0); screenM.rotation.y = Math.PI / 2; g.add(screenM);
      const lb = makeLabel('Призма — ақ жарық кемпірқосаққа жіктеледі 🌈', { size: 0.022 }); lb.position.set(0, cy + 0.17, 0); g.add(lb);
      const spot = []; cols.forEach((c) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.setScalar(0.05); g.add(s); spot.push(s); });
      g.userData.update = (dt, t) => {
        const phi = prism.rotation.y; // ең аз ауытқу маңында
        const off = Math.atan2(Math.sin(phi * 3), Math.cos(phi * 3)) / 3;
        const dev = 0.35 + 2.2 * off * off;
        const spread = 0.035 * (1 + 4 * Math.abs(off));
        rays.forEach((m, i) => {
          const a = -(dev + i * spread);
          m.rotation.set(0, a, 0);
          const end = V(Math.cos(a) * 0.4 + 0.02, cy, -Math.sin(a) * 0.4);
          spot[i].position.copy(end); spot[i].material.opacity = 0.6 + Math.sin(t * 3 + i) * 0.2;
        });
        // жарық тозаңы
        if (Math.random() < 0.4) { const i = Math.floor(Math.random() * 7); const a = -(dev + i * spread); const d = Math.random() * 0.4; particles.emit(V(Math.cos(a) * d, cy, -Math.sin(a) * d), V(0, 0.01, 0), cols[i], { life: 0.6, size: 0.008 }); }
        rays.forEach((m, i) => (m.userData.info = null));
        void names;
      };
      exps.prism = g;
    }

    // ================= 4. ГРАВИТАЦИЯ =================
    {
      const g = new THREE.Group(); g.name = 'gravity';
      const cy = 0.25; const GM = 0.0085;
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.05, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffd24d }));
      sun.position.y = cy; g.add(sun);
      const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff9a20, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); corona.scale.setScalar(0.3); corona.position.y = cy; g.add(corona);
      sun.userData.interactive = true;
      sun.userData.info = ['Бүкіләлемдік тартылыс заңы', 'F = G·m₁·m₂ / r²\nКүн планеталарды тартады, ал планеталардың жылдамдығы оларды құлап кетуден сақтайды — нәтижесінде орбита пайда болады. Планетаны шымшып алып, лақтырып көріңіз: баяу лақтырсаңыз — құлайды, тез лақтырсаңыз — ғарышқа ұшып кетеді!'];
      const defs = [[0.09, 0x9a9a9a, 0.010, 'Меркурий'], [0.14, 0xe0b070, 0.015, 'Шолпан'], [0.2, 0x3d8bff, 0.017, 'Жер'], [0.27, 0xff5a3d, 0.013, 'Марс']];
      const planets = defs.map(([r, c, s, n], i) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 14), stdMat(c, { emissive: c, emissiveIntensity: 0.25 }));
        const a = i * 1.7; const p = { m, pos: V(Math.cos(a) * r, cy, Math.sin(a) * r), vel: new THREE.Vector3(), r0: r, a0: a, held: false, hist: [], trail: [] };
        const v = Math.sqrt(GM / r); p.vel.set(-Math.sin(a) * v, 0, Math.cos(a) * v);
        m.position.copy(p.pos); g.add(m);
        m.userData.interactive = true; m.userData.grab = true; m.userData.noRoll = true;
        m.userData.info = [n, `Күннен орташа қашықтығы ${['0,39', '0,72', '1', '1,52'][i]} а.б. Орбитада Күннің тартылыс күші мен планетаның инерциясы теңеседі.`];
        m.userData.onGrab = () => { p.held = true; p.hist = []; };
        m.userData.onRelease = () => {
          p.held = false; p.pos.copy(m.position);
          const h = p.hist; if (h.length > 2) { const a = h[0], b = h[h.length - 1]; const dt = (b.t - a.t) / 1000; if (dt > 0) p.vel.copy(b.p).sub(a.p).multiplyScalar(1 / dt * 0.9); } else p.vel.set(0, 0, 0);
          if (p.vel.length() > 1.2) p.vel.setLength(1.2);
          ctx.toast('🚀 Лақтырылды! Орбитаны бақылаңыз');
        };
        // із
        const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(150 * 3), 3));
        const tl = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.6 })); tl.frustumCulled = false; g.add(tl); p.tl = tl;
        return p;
      });
      // орбита торы
      const grid = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.36, 64, 6), new THREE.MeshBasicMaterial({ color: 0x5f9dff, wireframe: true, transparent: true, opacity: 0.12 }));
      grid.rotation.x = -Math.PI / 2; grid.position.y = cy - 0.002; grid.userData.noPick = true; g.add(grid);
      const lb = makeLabel('Гравитация — планетаны лақтырып көріңіз 🪐', { size: 0.022 }); lb.position.set(0, cy + 0.2, 0); g.add(lb);
      g.userData.update = (dt) => {
        const sc = V(0, cy, 0);
        for (const p of planets) {
          if (p.held) { p.hist.push({ t: performance.now(), p: p.m.position.clone() }); if (p.hist.length > 6) p.hist.shift(); p.pos.copy(p.m.position); continue; }
          const steps = 6, h = dt / steps;
          for (let s = 0; s < steps; s++) {
            const d = sc.clone().sub(p.pos); const r2 = Math.max(d.lengthSq(), 0.0016);
            p.vel.addScaledVector(d.normalize(), (GM / r2) * h); p.pos.addScaledVector(p.vel, h);
          }
          const dist = p.pos.distanceTo(sc);
          if (dist < 0.05 || dist > 1.3) {
            if (dist < 0.05) { for (let i = 0; i < 40; i++) particles.emit(sc, V().randomDirection().multiplyScalar(0.3 * Math.random()), 0xffaa33, { life: 0.8, size: 0.015 }); sfx.zap(); ctx.toast('💥 Планета Күнге құлады! Жылдамырақ лақтырыңыз'); }
            const a = Math.random() * 6.28; p.pos.set(Math.cos(a) * p.r0, cy, Math.sin(a) * p.r0); const v = Math.sqrt(GM / p.r0); p.vel.set(-Math.sin(a) * v, 0, Math.cos(a) * v); p.trail = [];
          }
          p.m.position.copy(p.pos);
          p.m.rotation.y += dt * 2;
        }
        for (const p of planets) {
          p.trail.push(p.m.position.clone()); if (p.trail.length > 150) p.trail.shift();
          const arr = p.tl.geometry.attributes.position.array; p.trail.forEach((q, i) => arr.set([q.x, q.y, q.z], i * 3));
          p.tl.geometry.setDrawRange(0, p.trail.length); p.tl.geometry.attributes.position.needsUpdate = true;
        }
        corona.material.rotation += dt * 0.2;
      };
      exps.gravity = g;
    }

    Object.values(exps).forEach((e) => { e.visible = false; stage.add(e); });
    function show(name) {
      Object.entries(exps).forEach(([k, v]) => (v.visible = k === name)); cur = name; ctx.hideInfo();
      const v = exps[name]; v.scale.setScalar(0.01); tweens.add(0.6, (e) => v.scale.setScalar(Math.max(0.01, e)));
      sfx.whoosh(); particles.clear();
      const hints = { cradle: 'Шеткі шарды шымшып, сыртқа тартып жіберіңіз', plasma: 'Саусағыңызды плазма шарына жақындатыңыз ⚡', prism: 'Призманы шымшып бұрыңыз — түстер жылжиды', gravity: 'Планетаны шымшып алып, лақтырыңыз' };
      ctx.toast(hints[name]);
    }
    ctx.setSubMenu([
      { icon: '⚪', label: 'Ньютон бесігі', onPress: () => show('cradle') },
      { icon: '⚡', label: 'Плазма шары', onPress: () => show('plasma') },
      { icon: '🌈', label: 'Призма', onPress: () => show('prism') },
      { icon: '🪐', label: 'Гравитация', onPress: () => show('gravity') },
    ]);
    show('cradle');

    // орта: атом электрондары
    const atom = new THREE.Group(); atom.position.y = 0.55; stage.add(atom);
    const orbs = [];
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.0015, 4, 96), holoMat(0x5f9dff, 0.15)); o.rotation.set(Math.PI / 2 + (i - 1) * 0.5, i * 1.05, 0); o.userData.noPick = true; atom.add(o);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9fd0ff })); o.add(e); orbs.push({ e, sp: 0.8 + i * 0.3 });
    }
    return {
      update(dt, t) {
        const e = exps[cur]; if (e && e.userData.update) e.userData.update(dt, t);
        orbs.forEach((o, i) => { const a = t * o.sp + i * 2; o.e.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0); });
        particles.update(dt); soft.update(dt);
      },
    };
  },
};

let _glow;
function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); _glow = new THREE.CanvasTexture(c); return _glow;
}
