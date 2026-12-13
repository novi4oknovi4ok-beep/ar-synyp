// ХИМИЯ: виртуалды зертхана — реактивтерді таңдау, қолмен ұстау, құю, араластыру, реакциялар
import { THREE, glassMat, stdMat, makeHoloButton, makeLabel, holoMat } from '../lib.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

const R = {
  H2O: { f: 'H₂O', n: 'Су', c: 0x9fd8ff, a: 0.25, info: 'Ең әмбебап еріткіш. Көптеген реакциялар судағы ерітіндіде жүреді.' },
  HCl: { f: 'HCl', n: 'Тұз қышқылы', c: 0xe8fff0, a: 0.25, acid: 1, info: 'Күшті қышқыл. Асқазан сөлінде де бар. Терімен жанасуы қауіпті — нағыз зертханада қолғап киіңіз!' },
  NaOH: { f: 'NaOH', n: 'Натрий гидроксиді', c: 0xf4f4ff, a: 0.25, base: 1, info: 'Күшті сілті (күйдіргіш натр). Сабын жасауға қолданылады. Фенолфталеинді таңқурай түске бояйды.' },
  PHPH: { f: 'Фенолфт.', n: 'Фенолфталеин', c: 0xffffff, a: 0.2, info: 'Индикатор: қышқылды және бейтарап ортада түссіз, сілтілі ортада таңқурай (күлгін-қызғылт) түске боялады.' },
  CuSO4: { f: 'CuSO₄', n: 'Мыс сульфаты', c: 0x1e8cff, a: 0.7, info: 'Көгілдір түсті тұз ерітіндісі. Сілтімен әрекеттесіп, көк тұнба Cu(OH)₂ түзеді.' },
  H2O2: { f: 'H₂O₂', n: 'Сутек асқын тотығы', c: 0xdff7ff, a: 0.25, info: 'Оңай ыдырайтын зат. Катализатор (KI) қосса, оттегін тез бөліп шығарады — «піл тіс пастасы» тәжірибесі!' },
  KI: { f: 'KI', n: 'Калий йодиді', c: 0xfff3b0, a: 0.4, info: 'H₂O₂ ыдырауын жылдамдататын катализатор. Өзі реакцияда жұмсалмайды.' },
  AgNO3: { f: 'AgNO₃', n: 'Күміс нитраты', c: 0xf0f0f0, a: 0.25, info: 'Хлорид иондарын анықтайтын реактив: ақ ірімшік тәрізді AgCl тұнбасын түзеді.' },
  NaCl: { f: 'NaCl', n: 'Ас тұзы ерітіндісі', c: 0xeaf6ff, a: 0.25, info: 'Натрий хлориді — күнделікті ас тұзы. Судағы ерітіндісінде Na⁺ және Cl⁻ иондары бар.' },
  NaHCO3: { f: 'NaHCO₃', n: 'Ас содасы', c: 0xffffff, a: 0.35, info: 'Натрий гидрокарбонаты. Қышқылмен әрекеттескенде көмірқышқыл газы CO₂ бөлінеді — көпіршіктер!' },
  CH3COOH: { f: 'CH₃COOH', n: 'Сірке қышқылы', c: 0xfff8e0, a: 0.25, acid: 0.6, info: 'Әлсіз органикалық қышқыл. Тағам сіркесі — оның 9%-дық ерітіндісі.' },
  Na: { f: 'Na', n: 'Натрий металы', c: 0xc8c8c8, a: 1, solid: true, info: 'Өте белсенді сілтілік металл. Сумен қатты әрекеттесіп, сутек бөледі және жалындайды. Керосин астында сақталады!' },
};
const KEYS = Object.keys(R);

class Vessel {
  constructor(kind, { r = 0.03, h = 0.09, cap = 1 } = {}) {
    this.kind = kind; this.r = r; this.h = h; this.cap = cap;
    this.contents = {}; this.done = new Set(); this.effects = {}; this.precip = null;
    this.group = new THREE.Group();
    const pts = kind === 'flask'
      ? [V(0, 0), V(r, 0), V(r, 0.01), V(r * 0.34, h * 0.72), V(r * 0.34, h), V(r * 0.42, h + 0.004)]
      : [V(0, 0), V(r, 0), V(r, h), V(r * 1.1, h + 0.006)];
    this.profile = pts;
    const glass = new THREE.Mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x, p.y)), 32), glassMat());
    const rim = new THREE.Mesh(new THREE.TorusGeometry(pts[pts.length - 1].x, 0.0018, 6, 32), new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.7 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = pts[pts.length - 1].y;
    // шкала сызықтары
    const marks = new THREE.Group();
    for (let i = 1; i <= 4; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.0015), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
      m.position.set(0, (h * 0.8 * i) / 4 * (kind === 'flask' ? 0.8 : 1), this.radiusAt((h * 0.8 * i) / 4) + 0.001); marks.add(m);
    }
    this.liqMat = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.6, roughness: 0.15, emissive: 0x000000, depthWrite: false });
    this.liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.001, 24), this.liqMat); this.liquid.renderOrder = 1;
    this.glass = glass;
    this.group.add(this.liquid, glass, rim, marks);
    this.solidPiece = null;
    this.level = 0;
  }
  radiusAt(y) {
    const p = this.profile;
    for (let i = 1; i < p.length; i++) if (y <= p[i].y || i === p.length - 1) { const a = p[i - 1], b = p[i]; const t = b.y === a.y ? 1 : Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))); return a.x + (b.x - a.x) * t; }
    return p[p.length - 1].x;
  }
  total() { return Object.values(this.contents).reduce((a, b) => a + b, 0); }
  has(k, min = 0.02) { return (this.contents[k] || 0) > min; }
  add(k, v) { this.contents[k] = (this.contents[k] || 0) + v; }
  take(v) {
    const t = this.total(); if (t <= 0) return {}; const f = Math.min(1, v / t); const out = {};
    for (const k in this.contents) { out[k] = this.contents[k] * f; this.contents[k] -= out[k]; if (this.contents[k] < 1e-4) delete this.contents[k]; }
    return out;
  }
  mouthLocal() { return V(0, this.h + 0.004, 0); }
  updateLiquid(colorOverride) {
    const liq = Object.entries(this.contents).filter(([k]) => !R[k].solid);
    const vol = liq.reduce((a, [, v]) => a + v, 0);
    const level = Math.min(this.h * 0.9, (vol / this.cap) * this.h * 0.85);
    if (Math.abs(level - this.level) > 1e-4 || !this.liquid.geometry.parameters || this._lastR === undefined) {
      this.level = level;
      const rb = this.radiusAt(0) * 0.93, rt = this.radiusAt(level) * 0.93;
      this.liquid.geometry.dispose();
      this.liquid.geometry = new THREE.CylinderGeometry(rt, rb, Math.max(0.0005, level), 28);
      this.liquid.position.y = level / 2 + 0.001; this._lastR = rt;
    }
    this.liquid.visible = vol > 0.005;
    // түстерді араластыру
    const col = new THREE.Color(0, 0, 0); let alpha = 0;
    for (const [k, v] of liq) { const c = new THREE.Color(R[k].c); col.r += c.r * v; col.g += c.g * v; col.b += c.b * v; alpha += R[k].a * v; }
    if (vol > 0) { col.multiplyScalar(1 / vol); alpha /= vol; }
    if (colorOverride) { col.copy(colorOverride.c); alpha = colorOverride.a; }
    this.liqMat.color.lerp(col, 0.15); this.liqMat.opacity += (Math.min(0.92, 0.3 + alpha) - this.liqMat.opacity) * 0.15;
    this.liqMat.emissive.copy(this.liqMat.color).multiplyScalar(0.18);
  }
}

export default {
  id: 'chem', name: 'Химия', icon: '⚗️', tagline: 'Реактивтер · Реакциялар', color: 0xff8a3d,
  hint: 'Сол жақтағы сөреден реактив таңдаңыз → колбаны ұстап, стақанның үстіне әкеліңіз — өзі құйылады',
  create(ctx) {
    const { stage, tweens, particles, soft, sfx } = ctx;
    const vessels = []; const spawned = [];
    let heatOn = false; let stirT = 0;

    // үстел беті
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.008, 64), new THREE.MeshStandardMaterial({ color: 0x1a2630, transparent: true, opacity: 0.55, roughness: 0.3, metalness: 0.4 }));
    tray.position.y = -0.004; tray.userData.noPick = true; stage.add(tray);

    // қыздырғыш тақта
    const plate = new THREE.Group();
    const pb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.018, 32), stdMat(0x333a40, { metalness: 0.6 }));
    const coilM = new THREE.MeshStandardMaterial({ color: 0x441111, emissive: 0x000000 });
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.004, 6, 40), coilM); coil.rotation.x = Math.PI / 2; coil.position.y = 0.0095;
    plate.add(pb, coil); plate.position.set(0, 0.009, 0); stage.add(plate);

    function makeVessel(kind, opts, pos, name) {
      const v = new Vessel(kind, opts); v.group.position.copy(pos); v.name = name;
      v.group.userData.interactive = true; v.group.userData.grab = true; v.group.userData.noRoll = true;
      v.group.userData.onGrab = () => { v.held = true; };
      v.group.userData.onRelease = () => {
        v.held = false; v.pourT = 0;
        // үстелге «түседі»
        const g = v.group; const from = g.position.clone();
        const to = from.clone(); to.y = Math.abs(from.x) < 0.07 && Math.abs(from.z) < 0.07 ? 0.018 : 0; if (Math.hypot(to.x, to.z) > 0.36) to.multiplyScalar(0.3 / Math.hypot(to.x, to.z)), (to.y = 0);
        // басқа ыдыстың ішіне түсіп кетпеу үшін жанына ысыру
        for (let k = 0; k < 3; k++) for (const o of vessels) {
          if (o === v) continue; const op = o.group.position; const dx = to.x - op.x, dz = to.z - op.z; const d = Math.hypot(dx, dz); const need = v.r + o.r + 0.012;
          if (d < need) { const a = d > 1e-4 ? Math.atan2(dz, dx) : Math.random() * 6.28; to.x = op.x + Math.cos(a) * need; to.z = op.z + Math.sin(a) * need; to.y = 0; }
        }
        tweens.add(0.35, (e) => g.position.lerpVectors(from, to, e));
      };
      v.group.userData.onTap = () => describe(v);
      stage.add(v.group); vessels.push(v);
      return v;
    }
    const beaker = makeVessel('beaker', { r: 0.055, h: 0.12, cap: 3 }, V(0, 0.018, 0), 'Үлкен стақан');
    const flask2 = makeVessel('flask', { r: 0.05, h: 0.13, cap: 2 }, V(-0.15, 0, 0.1), 'Колба');
    beaker.add('H2O', 0.8);
    const lbl = makeLabel('Үлкен стақан', { size: 0.022 }); lbl.position.set(0, 0.16, 0); beaker.group.add(lbl);

    function describe(v) {
      const ks = Object.keys(v.contents).filter((k) => v.contents[k] > 0.01);
      if (v.reagent) { const r = R[v.reagent]; ctx.info(`${r.f} — ${r.n}`, r.info, v.group); return; }
      ctx.info(v.name, ks.length ? 'Ішінде: ' + ks.map((k) => `${R[k].f} (${R[k].n})`).join(', ') + (v.lastEq ? '\n\nСоңғы реакция:\n' + v.lastEq : '') : 'Бос ыдыс. Реактив құйыңыз.', v.group);
    }

    // ---- реактив сөресі (голограммалы мәзір) ----
    const shelf = new THREE.Group(); shelf.position.set(-0.4, 0.02, -0.02); shelf.rotation.y = 0.6; stage.add(shelf);
    const head = makeLabel('🧪 Реактивтер', { size: 0.03 }); head.position.set(0, 0.47, 0); shelf.add(head);
    KEYS.forEach((k, i) => {
      const r = R[k]; const col = i % 3, row = Math.floor(i / 3);
      const c = new THREE.Color(r.c); const hsl = {}; c.getHSL(hsl);
      const bcol = hsl.s < 0.2 ? 0x5ff0ff : r.c;
      const b = makeHoloButton({ label: r.f, sub: r.n, w: 0.12, h: 0.075, color: bcol, onPress: () => spawn(k, b) });
      b.position.set((col - 1) * 0.128, 0.4 - row * 0.085, 0); shelf.add(b);
    });

    const slots = [V(0.15, 0, 0.1), V(0.2, 0, -0.04), V(0.1, 0, 0.2), V(-0.02, 0, 0.21), V(0.24, 0, 0.1), V(0.17, 0, -0.16)];
    let slotI = 0;
    function spawn(k, btn) {
      const r = R[k];
      const v = makeVessel(r.solid ? 'beaker' : 'flask', r.solid ? { r: 0.025, h: 0.05, cap: 0.5 } : { r: 0.032, h: 0.095, cap: 1 }, V(0, 0, 0), r.n);
      v.reagent = k; v.add(k, r.solid ? 0.25 : 0.8);
      if (r.solid) { const piece = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.014), stdMat(0xd0d0d0, { metalness: 0.9, roughness: 0.25 })); piece.position.y = 0.008; v.group.add(piece); v.solidPiece = piece; }
      const lb = makeLabel(r.f, { size: 0.018 }); lb.position.set(0, v.h + 0.03, 0); v.group.add(lb);
      const start = btn.getWorldPosition(new THREE.Vector3()); stage.worldToLocal(start);
      v.group.position.copy(start); v.group.scale.setScalar(0.01);
      const to = slots[slotI++ % slots.length].clone();
      // бос емес слоттан қашу
      for (const s of spawned) if (s.group.position.distanceTo(to) < 0.05) to.x += 0.06;
      tweens.add(0.8, (e) => { v.group.position.lerpVectors(start, to, e); v.group.position.y += Math.sin(e * Math.PI) * 0.12; v.group.scale.setScalar(Math.max(0.01, e)); });
      spawned.push(v); sfx.whoosh();
      // сәулелі із
      for (let i = 0; i < 25; i++) particles.emit(start, V((Math.random() - 0.5) * 0.3, Math.random() * 0.2, (Math.random() - 0.5) * 0.3), r.c === 0xffffff ? 0x5ff0ff : r.c, { life: 0.8, size: 0.012 });
      if (spawned.length > 6) { const old = spawned.shift(); stage.remove(old.group); vessels.splice(vessels.indexOf(old), 1); }
      ctx.toast(`${r.f} әкелінді. Колбаны шымшып ұстап, стақанның үстіне апарыңыз`);
    }

    // ---- реакциялар ----
    function react(v) {
      const has = (k) => v.has(k);
      const fire = (id, title, eq, fx) => {
        if (v.done.has(id)) return; v.done.add(id); v.lastEq = eq;
        ctx.info(title, eq, v.group); sfx.ok(); if (fx) fx();
      };
      if (has('H2O2') && has('KI')) fire('foam', '🐘 «Піл тіс пастасы»!', '2H₂O₂ → 2H₂O + O₂↑\nKI — катализатор. Оттегі көп мөлшерде тез бөлініп, көбікті жоғары итереді. Реакция экзотермиялық — ыдыс қызады.', () => (v.effects.foam = 7));
      if (has('Na') && (has('H2O') || has('NaCl') || has('CuSO4'))) fire('na', '🔥 Натрий + су', '2Na + 2H₂O → 2NaOH + H₂↑\nНатрий су бетінде жүгіріп, сутек бөледі, жылу әсерінен сутек жанады. Ерітінді сілтілі болады — фенолфталеин қосып көріңіз!', () => { v.effects.na = 5; });
      if (has('CuSO4') && has('NaOH')) fire('cu', '🔵 Көк тұнба', 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄\nМыс(II) гидроксидінің көк тұнбасы түзіледі. Бұл — алмасу реакциясы.', () => { v.effects.precip = { c: new THREE.Color(0x2a6cff), t: 6 }; });
      if (has('AgNO3') && (has('NaCl') || has('HCl'))) fire('ag', '⚪ Ақ тұнба', (has('NaCl') ? 'AgNO₃ + NaCl → AgCl↓ + NaNO₃' : 'AgNO₃ + HCl → AgCl↓ + HNO₃') + '\nКүміс хлоридінің ақ, ірімшік тәрізді тұнбасы. Хлорид иондарына сапалық реакция.', () => { v.effects.precip = { c: new THREE.Color(0xffffff), t: 6 }; });
      if (has('NaHCO3') && (has('CH3COOH') || has('HCl'))) fire('co2', '🫧 Көмірқышқыл газы', (has('HCl') ? 'NaHCO₃ + HCl → NaCl + H₂O + CO₂↑' : 'NaHCO₃ + CH₃COOH → CH₃COONa + H₂O + CO₂↑') + '\nГаз көпіршіктері бөлінеді — сода «сөнеді».', () => (v.effects.fizz = 6));
      if (has('HCl') && has('NaOH')) fire('neut', '🌡️ Бейтараптану', 'HCl + NaOH → NaCl + H₂O\nҚышқыл мен сілті бірін-бірі бейтараптайды, тұз бен су түзіледі, жылу бөлінеді.', () => (v.effects.heat = 3));
      const acid = (v.contents.HCl || 0) + (v.contents.CH3COOH || 0) * 0.6;
      const base = (v.contents.NaOH || 0);
      const pink = has('PHPH') && base > acid + 0.02;
      if (pink && !v.pink) { v.pink = true; v.done.delete('unpink'); fire('pink' + v.done.size, '💗 Индикатор өзгерді', 'Фенолфталеин сілтілі ортада таңқурай түске боялды.\npH > 8,2. Енді қышқыл (HCl) қосып, түсін жойып көріңіз!'); }
      if (!pink && v.pink) { v.pink = false; fire('unpink' + v.done.size, '🤍 Түс жоғалды', 'Орта бейтарап/қышқыл болды — фенолфталеин қайтадан түссіз.\nHCl + NaOH → NaCl + H₂O'); }
    }

    function colorOf(v) {
      if (v.pink) return { c: new THREE.Color(0xff1f8f), a: 0.75 };
      if (v.done.has('cu')) return { c: new THREE.Color(0x5aa0ff), a: 0.7 };
      if (v.done.has('ag')) return { c: new THREE.Color(0xf2f2f2), a: 0.85 };
      if (v.done.has('foam')) return { c: new THREE.Color(0xffc94d), a: 0.75 };
      return null;
    }

    // ---- ағыс және құю ----
    const _w = new THREE.Vector3(), _t = new THREE.Vector3();
    function pourLogic(v, dt) {
      if (!v.held || v.total() <= 0.001) { v.pourT = 0; return; }
      // астындағы ең жақын ыдыс
      const p = v.group.position; let target = null, best = 1;
      for (const o of vessels) {
        if (o === v) continue; const op = o.group.position;
        const dh = Math.hypot(p.x - op.x, p.z - op.z);
        const above = p.y - (op.y + o.h);
        if (dh < o.r + 0.06 && above > -0.03 && above < 0.3 && dh < best) { best = dh; target = o; }
      }
      v.target = target;
      if (!target) { v.pourT = 0; return; }
      v.pourT = (v.pourT || 0) + dt;
      if (v.pourT < 0.35) return; // аз ғана ұстап тұру керек
      const amount = Math.min(v.total(), dt * (R[v.reagent]?.solid ? 1 : 0.5));
      const got = v.take(amount);
      for (const k in got) target.add(k, got[k]);
      if (v.solidPiece && v.total() < 0.01) { v.solidPiece.visible = false; target.add('Na', 0.0); }
      // ағын бөлшектері
      _w.copy(v.mouthLocal()); v.group.localToWorld(_w); stage.worldToLocal(_w);
      const col = new THREE.Color(R[v.reagent || Object.keys(got)[0]]?.c ?? 0x9fd8ff);
      if (col.getHSL({}).s < 0.15) col.set(0xbfe8ff);
      for (let i = 0; i < 3; i++) particles.emit(_w, V((target.group.position.x - _w.x) * 1.5 + (Math.random() - 0.5) * 0.02, 0, (target.group.position.z - _w.z) * 1.5 + (Math.random() - 0.5) * 0.02), col, { life: 0.5, size: 0.012, gravity: 1.6 });
      if (Math.random() < 0.15) sfx.click();
      react(target);
    }

    ctx.setSubMenu([
      { icon: '🥄', label: 'Араластыру', onPress: () => { stirT = 2.5; react(beaker); ctx.toast('Шыны таяқшамен араластырылуда…'); } },
      { icon: '🔥', label: 'Қыздыру', onPress: () => { heatOn = !heatOn; ctx.toast(heatOn ? 'Қыздырғыш қосылды — стақанды тақтаға қойыңыз' : 'Қыздырғыш сөндірілді'); } },
      { icon: '📖', label: 'Тәжірибелер', onPress: () => ctx.info('Не істеп көруге болады?', '1) H₂O₂ + KI → «піл тіс пастасы» 🐘\n2) NaOH + фенолфталеин → таңқурай түс, кейін HCl → түссіз\n3) CuSO₄ + NaOH → көк тұнба\n4) AgNO₃ + NaCl → ақ тұнба\n5) Сода + сірке қышқылы → CO₂ көпіршіктері\n6) Na металын суға салу → жалын! 🔥\n\nКолбаны шымшып ұстап, стақанның үстінде ұстап тұрсаңыз — құйылады.', null) },
      { icon: '🧹', label: 'Тазалау', onPress: () => { for (const v of [...spawned]) { stage.remove(v.group); vessels.splice(vessels.indexOf(v), 1); } spawned.length = 0; for (const v of vessels) { v.contents = {}; v.done.clear(); v.effects = {}; v.pink = false; v.lastEq = null; } beaker.add('H2O', 0.8); particles.clear(); soft.clear(); ctx.hideInfo(); ctx.toast('Зертхана тазартылды'); } },
    ]);

    // шыны таяқша
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 8), glassMat(0xffffff, 0.6)); rod.visible = false; stage.add(rod);

    // орта: жоғары көтерілетін молекулалар
    const mols = new THREE.Group(); stage.add(mols);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0015, 4, 6), holoMat(0xff9a4d, 0.5));
      m.add(ring);
      for (let j = 0; j < 6; j++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), holoMat(j % 2 ? 0xffffff : 0xff9a4d, 0.8)); a.position.set(Math.cos(j * Math.PI / 3) * 0.03, Math.sin(j * Math.PI / 3) * 0.03, 0); m.add(a); }
      m.position.set(Math.cos(i * 0.8) * 0.55, Math.random() * 0.8, Math.sin(i * 0.8) * 0.55 - 0.1); m.userData.sp = 0.03 + Math.random() * 0.03;
      m.children.forEach((c) => (c.userData.noPick = true));
      mols.add(m);
    }

    let acc = 0;
    return {
      update(dt, t) {
        acc += dt;
        for (const v of vessels) {
          pourLogic(v, dt);
          // ұсталған колбаны қисайту
          const tilt = v.held && v.target && v.pourT > 0.1 ? 1.9 : 0;
          if (v.held || v.tilt) {
            v.tilt = (v.tilt || 0) + (tilt - (v.tilt || 0)) * Math.min(1, dt * 6);
            let dir = 0;
            if (v.target) { const d = v.target.group.position.clone().sub(v.group.position); dir = Math.atan2(d.x, d.z); }
            v.group.quaternion.setFromEuler(new THREE.Euler(v.tilt * Math.cos(dir) * 0.9, 0, -v.tilt * Math.sin(dir) * 0.9));
            if (!v.held && v.tilt < 0.01) { v.tilt = 0; v.group.quaternion.identity(); }
          }
          v.updateLiquid(colorOf(v));
          const P = v.group.position; const top = P.y + v.level;
          // әсерлер
          if (v.effects.foam > 0) {
            v.effects.foam -= dt;
            for (let i = 0; i < 6; i++) soft.emit(V(P.x + (Math.random() - 0.5) * v.r, P.y + v.h, P.z + (Math.random() - 0.5) * v.r), V((Math.random() - 0.5) * 0.12, 0.35 + Math.random() * 0.35, (Math.random() - 0.5) * 0.12), new THREE.Color().setHSL(0.13, 0.9, 0.7 + Math.random() * 0.25), { life: 2.5, size: 0.04 + Math.random() * 0.03, gravity: 0.25, drag: 1.2 });
          }
          if (v.effects.na > 0) {
            v.effects.na -= dt;
            const a = t * 6, sx = P.x + Math.cos(a) * v.r * 0.5, sz = P.z + Math.sin(a * 1.3) * v.r * 0.5;
            for (let i = 0; i < 5; i++) particles.emit(V(sx, top, sz), V((Math.random() - 0.5) * 0.4, 0.2 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4), Math.random() < 0.5 ? 0xffa020 : 0xffe060, { life: 0.6, size: 0.014, gravity: 0.8 });
            if (Math.random() < 0.3) sfx.zap();
            if (v.effects.na <= 0) { v.contents.NaOH = (v.contents.NaOH || 0) + (v.contents.Na || 0) + 0.2; delete v.contents.Na; react(v); }
          }
          if (v.effects.fizz > 0) {
            v.effects.fizz -= dt;
            for (let i = 0; i < 3; i++) particles.emit(V(P.x + (Math.random() - 0.5) * v.r * 1.4, P.y + 0.005, P.z + (Math.random() - 0.5) * v.r * 1.4), V(0, 0.12 + Math.random() * 0.1, 0), 0xffffff, { life: Math.max(0.1, v.level / 0.15), size: 0.007 });
          }
          if (v.effects.precip && v.effects.precip.t > 0) {
            const pr = v.effects.precip; pr.t -= dt;
            for (let i = 0; i < 2; i++) soft.emit(V(P.x + (Math.random() - 0.5) * v.r * 1.4, top - 0.005, P.z + (Math.random() - 0.5) * v.r * 1.4), V(0, -0.02, 0), pr.c, { life: Math.max(0.2, v.level / 0.02), size: 0.012 });
            if (!v.precipMesh) { v.precipMesh = new THREE.Mesh(new THREE.CylinderGeometry(v.r * 0.9, v.r * 0.9, 0.012, 24), stdMat(pr.c.getHex(), { roughness: 0.9 })); v.precipMesh.position.y = 0.006; v.precipMesh.scale.y = 0.01; v.group.add(v.precipMesh); }
            v.precipMesh.scale.y = Math.min(1, v.precipMesh.scale.y + dt * 0.2); v.precipMesh.position.y = 0.006 * v.precipMesh.scale.y;
          }
          if (v.effects.heat > 0) { v.effects.heat -= dt; v.liqMat.emissive.setHex(0x552200); }
        }
        // қыздыру
        const onPlate = Math.hypot(beaker.group.position.x, beaker.group.position.z) < 0.06 && !beaker.held;
        coilM.emissive.setHex(heatOn ? 0xff3300 : 0x000000); coilM.emissiveIntensity = heatOn ? 0.7 + Math.sin(t * 8) * 0.2 : 0;
        if (heatOn && acc > 0.05) {
          if (onPlate && beaker.level > 0.005) {
            const P = beaker.group.position;
            for (let i = 0; i < 2; i++) particles.emit(V(P.x + (Math.random() - 0.5) * 0.08, P.y + 0.01, P.z + (Math.random() - 0.5) * 0.08), V(0, 0.15, 0), 0xffffff, { life: beaker.level / 0.15, size: 0.008 });
            soft.emit(V(P.x + (Math.random() - 0.5) * 0.05, P.y + beaker.h, P.z), V((Math.random() - 0.5) * 0.03, 0.1, 0), new THREE.Color(0xdde8f0), { life: 2.5, size: 0.05 });
          }
        }
        if (acc > 0.05) acc = 0;
        // араластыру
        if (stirT > 0) {
          stirT -= dt; rod.visible = true;
          const P = beaker.group.position;
          rod.position.set(P.x + Math.cos(t * 9) * 0.025, P.y + 0.1, P.z + Math.sin(t * 9) * 0.025); rod.rotation.set(Math.sin(t * 9) * 0.2, 0, -Math.cos(t * 9) * 0.2);
          if (Math.random() < 0.3) particles.emit(V(P.x + (Math.random() - 0.5) * 0.06, P.y + beaker.level * 0.5, P.z + (Math.random() - 0.5) * 0.06), V(-Math.sin(t * 9) * 0.1, 0.02, Math.cos(t * 9) * 0.1), 0xbfe8ff, { life: 0.5, size: 0.006 });
        } else rod.visible = false;
        mols.children.forEach((m) => { m.position.y += m.userData.sp * dt; m.rotation.y += dt * 0.6; m.rotation.x += dt * 0.3; if (m.position.y > 0.95) m.position.y = -0.3; });
        particles.update(dt); soft.update(dt);
      },
    };
  },
};
