// Тақырып: логикалық операциялар. Ажыратқыштар → логикалық элемент → шам, ақиқат кестесі
import { THREE, stdMat, glassMat, holoMat, makeLabel, FONT } from '../../lib.js';
import { V, makeBoard, textBlock, setGlow, hitArea } from './ui.js';

const OPS = {
  and: { sym: '∧', name: 'ЖӘНЕ', full: 'Конъюнкция (AND)', f: (a, b) => a & b, rule: 'Екеуі де 1 болғанда ғана нәтиже 1.', ex: 'Сейф екі кілт те бұралғанда ғана ашылады.', color: 0x33e1ff },
  or: { sym: '∨', name: 'НЕМЕСЕ', full: 'Дизъюнкция (OR)', f: (a, b) => a | b, rule: 'Кемінде біреуі 1 болса, нәтиже 1.', ex: 'Есік кілтпен немесе кодпен ашылады.', color: 0x50ff90 },
  not: { sym: '¬', name: 'ЕМЕС', full: 'Инверсия (NOT)', f: (a) => 1 - a, rule: 'Мәнді керісінше ауыстырады.', ex: 'Күн жарық болмаса, көше шамы жанады.', color: 0xff7a9a },
  xor: { sym: '⊕', name: 'XOR', full: 'Қатаң дизъюнкция (XOR)', f: (a, b) => a ^ b, rule: 'Мәндері әртүрлі болса, нәтиже 1.', ex: 'Баспалдақтың екі шетіндегі ажыратқыш бір шамды басқарады.', color: 0xffd24d },
  imp: { sym: '→', name: 'ЕГЕР…ОНДА', full: 'Импликация', f: (a, b) => (a && !b ? 0 : 1), rule: 'Тек A = 1, B = 0 болғанда нәтиже 0.', ex: 'Егер жаңбыр жауса, онда қолшатыр аламын.', color: 0xc79bff },
  eqv: { sym: '↔', name: 'ТЕҢ МӘНДІ', full: 'Эквиваленция', f: (a, b) => (a === b ? 1 : 0), rule: 'Мәндері бірдей болса, нәтиже 1.', ex: 'Енгізілген құпиясөз сақталғанына сәйкес келсе, кіруге болады.', color: 0xff9d4d },
};
const CASES = [[0, 0], [0, 1], [1, 0], [1, 1]];
const YA = 0.215, YB = 0.085, YM = 0.15;
const formula = (k) => (k === 'not' ? 'F = ¬A' : `F = A ${OPS[k].sym} B`);

function gateShape(k) {
  const s = new THREE.Shape(); const h = 0.075;
  if (k === 'and') { s.moveTo(-0.07, -h); s.lineTo(0, -h); s.absarc(0, 0, h, -Math.PI / 2, Math.PI / 2); s.lineTo(-0.07, h); }
  else if (k === 'or' || k === 'xor') { s.moveTo(-0.075, -h); s.quadraticCurveTo(0.04, -h, 0.08, 0); s.quadraticCurveTo(0.04, h, -0.075, h); s.quadraticCurveTo(-0.035, 0, -0.075, -h); }
  else if (k === 'not') { s.moveTo(-0.07, -h); s.lineTo(0.05, 0); s.lineTo(-0.07, h); }
  else { s.moveTo(-0.075, -h); s.lineTo(0.075, -h); s.lineTo(0.075, h); s.lineTo(-0.075, h); }
  s.closePath(); return s;
}

export default {
  id: 'logic', name: 'Логикалық операциялар', icon: '🔀', color: 0xc79bff, taskCount: 6, width: 0.72, top: 0.57,
  hint: 'A мен B ажыратқыштарын түртіп, шамның қашан жанатынын бақылаңыз',
  create(ctx) {
    const { stage, particles, sfx } = ctx;
    const inp = { A: 0, B: 0 };
    let op = 'and', hidden = false; // hidden — «белгісіз элемент» тапсырмасы
    let table = { mode: 'full', fill: [0, 0, 0, 0], seen: [false, false, false, false] };

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.01), glassMat(0x2a5a88, 0.35)); panel.position.set(0, YM, -0.03); panel.userData.noPick = true;
    const rim = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry), new THREE.LineBasicMaterial({ color: 0xc79bff, transparent: true, opacity: 0.8 })); rim.position.copy(panel.position);
    stage.add(panel, rim);

    // Ажыратқыштар
    function makeSwitch(key, y) {
      const g = new THREE.Group(); g.position.set(-0.27, y, 0);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.02), stdMat(0x232a36, { metalness: 0.5 }));
      const lever = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.04, 10), stdMat(0xd0d6de, { metalness: 0.8 })); stick.rotation.x = Math.PI / 2; stick.position.z = 0.025;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 20, 14), stdMat(0x59626e)); knob.position.z = 0.05;
      lever.add(stick, knob);
      const hit = hitArea(new THREE.BoxGeometry(0.17, 0.115, 0.08)); hit.position.set(-0.01, 0, 0.02);
      const tags = [0, 1].map((v) => { const l = makeLabel(`${key} = ${v}`, { size: 0.034, color: v ? '#ffe066' : '#c8d4e0' }); l.position.set(0, 0.05, 0.03); g.add(l); return l; });
      g.add(base, lever, hit); stage.add(g);
      Object.assign(g.userData, { interactive: true, isButton: true, onPress: () => { inp[key] ^= 1; refresh(); ctx.tasks.notify(); } });
      return { g, lever, knob, tags };
    }
    const sw = { A: makeSwitch('A', YA), B: makeSwitch('B', YB) };

    // Шам
    const lamp = new THREE.Group(); lamp.position.set(0.27, YM, 0.01); stage.add(lamp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 28, 20), stdMat(0x3a434e, { transparent: true, opacity: 0.92, roughness: 0.15 })); bulb.position.y = 0.012;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.034, 18), stdMat(0xaab2bc, { metalness: 0.9, roughness: 0.3 })); cap.position.y = -0.042;
    const halos = [0.06, 0.085].map((r, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), holoMat(0xffc840, i ? 0.1 : 0.22)); m.position.y = 0.012; m.userData.noPick = true; lamp.add(m); return m; });
    const outTags = [0, 1].map((v) => { const l = makeLabel(`F = ${v}`, { size: 0.034, color: v ? '#ffe066' : '#c8d4e0' }); l.position.set(0, -0.09, 0.03); lamp.add(l); return l; });
    lamp.add(bulb, cap);
    Object.assign(lamp.userData, { interactive: true, info: ['Нәтиже F', 'Шам жанса — нәтиже 1 (ақиқат), сөнсе — 0 (жалған).'] });

    // Элемент пен сымдар (операция ауысқанда қайта құрылады)
    const gate = new THREE.Group(); gate.position.set(0, YM, 0); stage.add(gate);
    const wireG = new THREE.Group(); stage.add(wireG);
    let wires = [];
    const drop = (g) => { g.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); g.clear(); };
    function addWire(key, pts) {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.0055, 8), stdMat(0x3d4754));
      const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.01, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
      wireG.add(mesh, pulse); wires.push({ key, curve, mesh, pulse });
    }
    function buildGate() {
      drop(gate); drop(wireG); wires = [];
      const k = hidden ? 'box' : op, o = OPS[op], color = hidden ? 0x8892a0 : o.color;
      const geo = new THREE.ExtrudeGeometry(gateShape(k), { depth: 0.035, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 24 });
      const body = new THREE.Mesh(geo, stdMat(color, { metalness: 0.3, roughness: 0.35, emissive: color, emissiveIntensity: 0.18 })); body.position.z = -0.012; gate.add(body);
      if (k === 'xor') { const c = new THREE.QuadraticBezierCurve3(V(-0.092, -0.075), V(-0.052, 0), V(-0.092, 0.075)); const arc = new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.005, 8), stdMat(color)); arc.position.z = 0.008; gate.add(arc); }
      if (k === 'not') { const d = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), stdMat(color)); d.position.set(0.066, 0, 0.006); gate.add(d); }
      const l = makeLabel(hidden ? '?' : o.sym, { size: 0.085, bg: null }); l.position.set(k === 'not' ? -0.035 : 0, 0.006, 0.045); gate.add(l);
      const n = makeLabel(hidden ? 'Белгісіз' : o.name, { size: 0.026 }); n.position.set(0, -0.098, 0.04); gate.add(n);
      Object.assign(gate.userData, { interactive: true, onTap: () => { if (!hidden) ctx.info(`${o.full}: ${formula(op)}`, `${o.rule}\nМысал: ${o.ex}`, gate); } });
      const single = !hidden && op === 'not';
      if (single) addWire('A', [V(-0.22, YA), V(-0.15, YA), V(-0.13, YM), V(-0.065, YM)]);
      else { addWire('A', [V(-0.22, YA), V(-0.15, YA), V(-0.13, 0.185), V(-0.055, 0.185)]); addWire('B', [V(-0.22, YB), V(-0.15, YB), V(-0.13, 0.115), V(-0.055, 0.115)]); }
      addWire('F', [V(0.075, YM), V(0.14, YM), V(0.23, YM)]);
      sw.B.g.visible = !single;
    }

    // Ақиқат кестесі мен ереже тақтасы
    const T = { w: 0.35, h: 0.255 };
    const tb = makeBoard(T.w, T.h, { color: 0xc79bff }); tb.position.set(-0.18, 0.44, -0.02); stage.add(tb);
    const rule = makeBoard(T.w, T.h, { color: 0xc79bff }); rule.position.set(0.18, 0.44, -0.02); stage.add(rule);
    const rowH = T.h / 5;
    const cases = () => (op === 'not' && !hidden ? [[0], [1]] : CASES);
    const rowHits = CASES.map((_, i) => {
      const m = hitArea(new THREE.PlaneGeometry(T.w, rowH)); m.position.set(0, T.h / 2 - rowH * (i + 1.5), 0.004); tb.add(m);
      Object.assign(m.userData, { interactive: true, isButton: true, onPress: () => {
        if (table.mode === 'fill') { table.fill[i] ^= 1; drawTable(); }
        else if (table.mode === 'full' && cases()[i]) { [inp.A, inp.B = inp.B] = cases()[i]; refresh(); ctx.tasks.notify(); }
      } });
      return m;
    });
    function drawTable() {
      const cs = cases(), cols = cs[0].length + 1, o = OPS[op];
      rowHits.forEach((m, i) => (m.visible = i < cs.length));
      tb.userData.redraw((x, W, H) => {
        const rh = H / 5, cw = W / cols;
        x.textAlign = 'center'; x.textBaseline = 'middle';
        const cell = (s, c, r, color, weight = 600) => { x.fillStyle = color; x.font = `${weight} 46px ${FONT}`; x.fillText(s, cw * (c + 0.5), rh * (r + 0.5) + 3); };
        ['A', 'B'].slice(0, cols - 1).concat('F').forEach((h, c) => cell(h, c, 0, '#d9b8ff', 800));
        cs.forEach((row, i) => {
          if (row[0] === inp.A && (row.length < 2 || row[1] === inp.B)) { x.fillStyle = 'rgba(255,210,77,0.22)'; x.fillRect(8, rh * (i + 1), W - 16, rh - (i === 3 ? 8 : 0)); }
          x.strokeStyle = 'rgba(199,155,255,0.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(12, rh * (i + 1)); x.lineTo(W - 12, rh * (i + 1)); x.stroke();
          row.forEach((v, c) => cell(String(v), c, i + 1, '#fff'));
          const f = table.mode === 'fill' ? table.fill[i] : table.mode === 'seen' && !table.seen[i] ? '?' : o.f(...row);
          if (table.mode === 'fill') { x.strokeStyle = '#ffd24d'; x.lineWidth = 3; x.strokeRect(cw * (cols - 1) + 22, rh * (i + 1) + 9, cw - 44, rh - 20); }
          cell(String(f), cols - 1, i + 1, f === 1 ? '#ffe066' : '#9fb4c8', 800);
        });
      });
    }
    function drawRule() {
      const o = OPS[op];
      rule.userData.redraw((x, W) => {
        let y = textBlock(x, formula(op), 28, 26, W - 56, { size: 58, weight: 800, color: '#ffe066' });
        y = textBlock(x, o.full, 28, y + 4, W - 56, { size: 42, weight: 700, min: 32, maxH: 56, color: '#d9b8ff' });
        textBlock(x, o.rule, 28, y + 12, W - 56, { size: 48, min: 36, maxH: 185 });
        textBlock(x, '👆 Элементті түртсеңіз — мысал', 28, 372, W - 56, { size: 34, maxH: 45, color: '#a9e8f8' });
      });
    }
    const out = () => OPS[op].f(inp.A, inp.B);
    function refresh() {
      const F = out(), val = { A: inp.A, B: inp.B, F };
      for (const k of ['A', 'B']) {
        const s = sw[k], on = !!inp[k];
        s.lever.rotation.x = on ? -0.55 : 0.55; setGlow(s.knob, on ? 0xffd24d : 0x59626e, on ? 0xffa800 : 0);
        s.tags[0].visible = !on; s.tags[1].visible = on;
      }
      for (const w of wires) { const on = !!val[w.key]; setGlow(w.mesh, on ? 0xffd24d : 0x3d4754, on ? 0xffa000 : 0, 0.9); w.pulse.visible = on; }
      setGlow(bulb, F ? 0xfff0a0 : 0x3a434e, F ? 0xffb400 : 0, 1.1);
      halos.forEach((h) => (h.visible = !!F)); outTags[0].visible = !F; outTags[1].visible = !!F;
      table.seen[inp.A * 2 + inp.B] = true;
      drawTable();
    }
    function setOp(k, { a = 0, b = 0, mystery = false, mode = 'full', showTable = true } = {}) {
      op = k; hidden = mystery; inp.A = a; inp.B = b;
      table = { mode, fill: [0, 0, 0, 0], seen: [false, false, false, false] };
      tb.visible = showTable; tb.position.x = ctx.tasks.active ? 0 : -0.18; rule.visible = !ctx.tasks.active;
      buildGate(); drawRule(); refresh();
    }

    const filled = (k) => () => CASES.every((c, i) => table.fill[i] === OPS[k].f(...c));
    const NAMES = ['and', 'or', 'xor', 'eqv'];
    const mystery = { q: 'Белгісіз элемент! A мен B-ні ауыстырып, кестені ашыңыз. Бұл қай операция?', options: NAMES.map((k) => OPS[k].name), answer: 0, hint: 'Төрт жағдайдың бәрін тексеріңіз: 0-0, 0-1, 1-0, 1-1. Шам қайсысында жанады?', explain: '',
      setup() { const i = Math.floor(Math.random() * NAMES.length), o = OPS[NAMES[i]]; mystery.answer = i; mystery.explain = `${o.full}. ${o.rule}`; setOp(NAMES[i], { mystery: true, mode: 'seen' }); } };
    const tasks = [
      { q: 'A ЖӘНЕ B: шамды жағыңыз.', setup: () => setOp('and', { showTable: false }), check: () => out() === 1, hint: 'ЖӘНЕ операциясына екі шарттың да орындалуы керек.', explain: 'A = 1 және B = 1 болғанда ғана F = 1.' },
      { q: 'ЕМЕС элементі: шамды жағыңыз.', setup: () => setOp('not', { a: 1, showTable: false }), check: () => out() === 1, hint: 'ЕМЕС мәнді керісінше ауыстырады.', explain: 'A = 0 болса, ¬A = 1.' },
      { q: 'Дабыл есік ашылса да, терезе ашылса да қосылады. Қай операция керек?', setup: () => setOp('or', { mystery: true, showTable: false }), options: ['ЖӘНЕ', 'НЕМЕСЕ', 'ЕМЕС'], answer: 1, hint: 'Бір оқиғаның өзі жеткілікті ме, әлде екеуі де керек пе?', explain: 'Кемінде біреуі жеткілікті, сондықтан НЕМЕСЕ (A ∨ B).' },
      { q: 'НЕМЕСЕ үшін F бағанын толтырыңыз: жолды түртсеңіз, 0 мен 1 ауысады.', manual: true, setup: () => setOp('or', { mode: 'fill' }), check: filled('or'), hint: 'Нәтиже тек екеуі де 0 болғанда 0. Ажыратқыштармен тексеріп көріңіз.', explain: 'F бағаны: 0, 1, 1, 1.' },
      mystery,
      { q: 'A = 1, B = 0 болса, (¬A) ∨ B өрнегінің мәні неге тең?', setup: () => setOp('or', { showTable: false }), options: ['0', '1'], answer: 0, hint: 'Алдымен ¬A-ны табыңыз, сосын НЕМЕСЕ орындаңыз: схемада A орнына ¬A мәнін қойып көріңіз.', explain: '¬1 = 0, ал 0 ∨ 0 = 0.' },
    ];

    const menu = () => ctx.setSubMenu(Object.keys(OPS).map((k) => ({ icon: OPS[k].sym, label: OPS[k].name, color: OPS[k].color, active: k === op, onPress: () => { sfx.whoosh(); setOp(k, { a: inp.A, b: inp.B }); } })));
    return {
      tasks,
      top: () => (tb.visible ? 0.57 : 0.3),
      reset() { setOp('and'); menu(); },
      update(dt, t) {
        for (const w of wires) if (w.pulse.visible) w.pulse.position.copy(w.curve.getPointAt((t * 0.8) % 1));
        if (out() && Math.random() < dt * 10) { const p = lamp.position.clone().multiplyScalar(stage.scale.x); particles.emit(p, new THREE.Vector3().randomDirection().multiplyScalar(0.12), 0xffd24d, { life: 0.8, size: 0.012 }); }
        halos.forEach((h, i) => h.scale.setScalar(1 + 0.05 * Math.sin(t * 4 + i)));
      },
    };
  },
};
