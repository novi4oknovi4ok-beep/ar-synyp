// МАТЕМАТИКА: 3D фигуралар (жазба, диагональ, қима), ауада сызу, голограммалы калькулятор, 3D график
import { THREE, makeHoloButton, makeLabel, makeCanvasTexture, holoMat } from '../lib.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const A = 0.2;

const SHAPES = {
  cube: { n: 'Куб', icon: '🧊', geo: () => new THREE.BoxGeometry(A, A, A), info: 'Қыры a болса:\nV = a³\nS = 6a²\nКеңістік диагоналі d = a√3\nТөбесі 8, қыры 12, жағы 6.\nЭйлер формуласы: Т − Қ + Ж = 8 − 12 + 6 = 2' },
  pyr: { n: 'Пирамида', icon: '🔺', geo: () => new THREE.ConeGeometry(A * 0.7071, A * 1.1, 4, 1).rotateY(Math.PI / 4), info: 'Дұрыс төртбұрышты пирамида:\nV = ⅓ · S_табан · h\nS_толық = S_табан + S_бүйір\nТөбесі 5, қыры 8, жағы 5.\nТ − Қ + Ж = 2' },
  prism: { n: 'Призма', icon: '🔷', geo: () => new THREE.CylinderGeometry(A * 0.6, A * 0.6, A * 1.1, 3, 1), info: 'Дұрыс үшбұрышты призма:\nV = S_табан · h\nS_бүйір = P_табан · h\nТөбесі 6, қыры 9, жағы 5.' },
  cyl: { n: 'Цилиндр', icon: '🥫', geo: () => new THREE.CylinderGeometry(A * 0.5, A * 0.5, A * 1.1, 48, 1), info: 'Радиусы r, биіктігі h:\nV = πr²h\nS_бүйір = 2πrh\nS_толық = 2πr(r + h)' },
  cone: { n: 'Конус', icon: '🍦', geo: () => new THREE.ConeGeometry(A * 0.55, A * 1.1, 48, 1), info: 'Радиусы r, биіктігі h, жасаушысы l:\nV = ⅓πr²h\nS_бүйір = πrl\nl = √(r² + h²)' },
  sphere: { n: 'Шар', icon: '⚪', geo: () => new THREE.SphereGeometry(A * 0.6, 40, 28), info: 'Радиусы R:\nV = ⁴⁄₃πR³\nS = 4πR²\nШардың кез келген қимасы — дөңгелек.' },
  octa: { n: 'Октаэдр', icon: '💎', geo: () => new THREE.OctahedronGeometry(A * 0.7), info: 'Дұрыс октаэдр — 8 үшбұрыш жақ.\nТөбесі 6, қыры 12, жағы 8.\nV = (√2/3)·a³\nПлатон денелерінің бірі.' },
  dodeca: { n: 'Додекаэдр', icon: '⚽', geo: () => new THREE.DodecahedronGeometry(A * 0.65), info: 'Дұрыс додекаэдр — 12 бесбұрыш жақ.\nТөбесі 20, қыры 30, жағы 12.\nПлатонның 5 дұрыс көпжағының бірі.' },
};

function uniqueVerts(geo) {
  const p = geo.attributes.position; const map = new Map(); const out = [];
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)); const k = v.toArray().map((x) => x.toFixed(4)).join(',');
    if (!map.has(k)) { map.set(k, 1); out.push(v); }
  }
  return out;
}

export default {
  id: 'math', name: 'Математика', icon: '📐', tagline: '3D геометрия · Сызу', color: 0xffd24d,
  hint: 'Фигураны шымшып айналдырыңыз; «Жазба» — фигураны ашады',
  create(ctx) {
    const { stage, tweens, particles, soft, sfx } = ctx;
    ctx.setMode('rotate');
    const color = 0xffd24d;
    const clip = new THREE.Plane(V(0, -1, 0), 10);

    // ===== Фигура =====
    const holder = new THREE.Group(); holder.position.y = 0.28; stage.add(holder);
    let shapeKey = 'cube'; let shape = null; let lines = null; let net = null; let showLines = false; let cutOn = false; let cutT = 0;
    const cutQuad = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), holoMat(0xff5ad7, 0.25)); cutQuad.rotation.x = -Math.PI / 2; cutQuad.visible = false; cutQuad.userData.noPick = true; holder.add(cutQuad);

    function buildShape(key) {
      shapeKey = key; const def = SHAPES[key];
      if (shape) holder.remove(shape); if (net) { holder.remove(net); net = null; }
      const geo = def.geo();
      shape = new THREE.Group();
      const faces = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, emissive: 0x332200, clippingPlanes: [clip], metalness: 0.1, roughness: 0.4 }));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: 0xfff2b0, clippingPlanes: [clip] }));
      shape.add(faces, edges);
      faces.userData.interactive = true; faces.userData.grab = true; faces.userData.grabTarget = shape;
      faces.userData.info = [def.n, def.info];
      shape.userData.info = [def.n, def.info];
      // төбелер мен белгілер
      const verts = ['sphere', 'cyl', 'cone'].includes(key) ? [] : uniqueVerts(geo);
      const dotG = new THREE.SphereGeometry(0.006, 10, 8); const dotM = new THREE.MeshBasicMaterial({ color: 0xffffff });
      verts.forEach((v, i) => {
        const d = new THREE.Mesh(dotG, dotM); d.position.copy(v); d.userData.noPick = true; shape.add(d);
        if (verts.length <= 8) { const l = makeLabel(String.fromCharCode(65 + i), { size: 0.024, bg: null, color: '#fff6c0' }); l.position.copy(v).multiplyScalar(1.18); shape.add(l); }
      });
      // ішкі сызықтар (диагональдар, биіктік, радиус)
      lines = new THREE.Group(); lines.visible = showLines; shape.add(lines);
      const dm = new THREE.LineDashedMaterial({ color: 0xff5ad7, dashSize: 0.01, gapSize: 0.006 });
      const seg = (a, b, m = dm) => { const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, m); l.computeLineDistances(); lines.add(l); };
      if (verts.length && verts.length <= 8) {
        const eg = new THREE.EdgesGeometry(geo, 25).attributes.position; const ek = new Set();
        const key2 = (v) => v.toArray().map((x) => x.toFixed(3)).join(',');
        for (let i = 0; i < eg.count; i += 2) { const a = key2(V(eg.getX(i), eg.getY(i), eg.getZ(i))), b = key2(V(eg.getX(i + 1), eg.getY(i + 1), eg.getZ(i + 1))); ek.add(a + '|' + b); ek.add(b + '|' + a); }
        for (let i = 0; i < verts.length; i++) for (let j = i + 1; j < verts.length; j++) if (!ek.has(key2(verts[i]) + '|' + key2(verts[j]))) seg(verts[i], verts[j]);
      }
      const hm = new THREE.LineDashedMaterial({ color: 0x5ff0ff, dashSize: 0.01, gapSize: 0.005 });
      if (['pyr', 'cone', 'cyl', 'prism'].includes(key)) seg(V(0, -A * 0.55, 0), V(0, A * 0.55, 0), hm);
      if (['cone', 'cyl'].includes(key)) seg(V(0, -A * 0.55, 0), V(A * (key === 'cone' ? 0.55 : 0.5), -A * 0.55, 0), hm);
      if (key === 'sphere') { seg(V(0, 0, 0), V(A * 0.6, 0, 0), hm); seg(V(-A * 0.6, 0, 0), V(A * 0.6, 0, 0), dm); const eq = new THREE.Mesh(new THREE.TorusGeometry(A * 0.6, 0.0015, 4, 80), new THREE.MeshBasicMaterial({ color: 0x5ff0ff })); eq.rotation.x = Math.PI / 2; lines.add(eq); }
      if (key === 'pyr') { const ap = V(0, A * 0.55, 0), m = V(0, -A * 0.55, A * 0.5); seg(ap, m, hm); }
      const nameL = makeLabel(def.n, { size: 0.03 }); nameL.position.set(0, A * 0.85, 0); shape.add(nameL);
      holder.add(shape);
      shape.scale.setScalar(0.01); tweens.add(0.5, (e) => shape && shape.scale.setScalar(Math.max(0.01, e)));
      ctx.info(def.n, def.info, holder);
    }

    // ===== Жазба (развертка) =====
    function faceMesh(pts2) { // pts2: [x,z] локальды координаталар
      const s = new THREE.Shape(pts2.map(([x, z]) => new THREE.Vector2(x, z)));
      const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); // xy → xz (z «сыртқа»)
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, emissive: 0x332200 }));
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xfff2b0 }));
      const grp = new THREE.Group(); grp.add(m, e); return grp;
    }
    function buildNet() {
      if (!['cube', 'pyr'].includes(shapeKey)) { ctx.toast('Жазба куб пен пирамида үшін көрсетіледі'); return; }
      if (net) { // қайта жинау
        const n = net; tweens.add(1.4, (e) => n.userData.set(1 - e), () => { holder.remove(n); shape.visible = true; net = null; });
        return;
      }
      shape.visible = false; net = new THREE.Group(); net.position.y = -A / 2; holder.add(net);
      const h = A / 2; const hinges = [];
      net.add(faceMesh([[-h, -h], [h, -h], [h, h], [-h, h]]));
      if (shapeKey === 'cube') {
        const side = () => faceMesh([[-h, 0], [h, 0], [h, A], [-h, A]]);
        const mk = (pos, rotY) => { const p = new THREE.Group(); p.position.copy(pos); p.rotation.y = rotY; const q = new THREE.Group(); p.add(q); q.add(side()); net.add(p); return q; };
        const front = mk(V(0, 0, h), 0), back = mk(V(0, 0, -h), Math.PI), right = mk(V(h, 0, 0), Math.PI / 2), left = mk(V(-h, 0, 0), -Math.PI / 2);
        const topP = new THREE.Group(); topP.position.z = A; const topQ = new THREE.Group(); topP.add(topQ); topQ.add(faceMesh([[-h, 0], [h, 0], [h, A], [-h, A]])); back.add(topP);
        hinges.push(front, back, right, left, topQ);
        net.userData.set = (k) => { const a = (Math.PI / 2) * k; hinges.forEach((q) => (q.rotation.x = -a)); };
      } else {
        const hgt = A * 1.1, slant = Math.hypot(hgt, h); const beta = Math.atan2(hgt, h);
        for (let i = 0; i < 4; i++) {
          const p = new THREE.Group(); const ang = (i * Math.PI) / 2; p.position.set(Math.sin(ang) * h, 0, Math.cos(ang) * h); p.rotation.y = ang;
          const q = new THREE.Group(); p.add(q); q.add(faceMesh([[-h, 0], [h, 0], [0, slant]])); net.add(p); hinges.push(q);
        }
        net.userData.set = (k) => hinges.forEach((q) => (q.rotation.x = -(Math.PI - beta) * k));
      }
      net.userData.set(1);
      const n = net; tweens.add(1.6, (e) => n.userData.set(1 - e));
      ctx.toast('📦 Фигура жазбаға ашылды — қайта басып, жинаңыз'); sfx.whoosh();
      ctx.info('Фигураның жазбасы', shapeKey === 'cube' ? 'Кубтың жазбасы 6 бірдей шаршыдан тұрады. Толық бетінің ауданы S = 6a². Кубтың 11 түрлі жазбасы бар!' : 'Пирамиданың жазбасы: табаны (шаршы) + 4 бүйір үшбұрыш. S_толық = a² + 4·(½·a·l), мұнда l — апофема.', holder);
    }

    // ===== Фигура таңдау бағанасы =====
    const picker = new THREE.Group(); picker.position.set(-0.42, 0.05, 0); picker.rotation.y = 0.5; stage.add(picker);
    Object.entries(SHAPES).forEach(([k, d], i) => {
      const b = makeHoloButton({ icon: d.icon, label: d.n, w: 0.11, h: 0.075, color, onPress: () => buildShape(k) });
      b.position.set((i % 2) * 0.118 - 0.059, 0.5 - Math.floor(i / 2) * 0.085, 0); picker.add(b);
    });

    // ===== Ауада сызу =====
    const draw = new THREE.Group(); stage.add(draw);
    let drawOn = false; let stroke = null; let strokeCol = 0x5ff0ff; let frame = 0; let drawDist = 1;
    const palette = new THREE.Group(); palette.position.set(0.42, 0.1, 0); palette.rotation.y = -0.5; palette.visible = false; stage.add(palette);
    [0x5ff0ff, 0xff5ad7, 0xffd24d, 0x50ff90, 0xffffff].forEach((c, i) => {
      const b = makeHoloButton({ label: '●', w: 0.07, h: 0.06, color: c, onPress: () => { strokeCol = c; ctx.toast('Түс таңдалды'); } });
      b.position.set(0, 0.45 - i * 0.07, 0); palette.add(b);
    });
    const undo = makeHoloButton({ icon: '↩️', label: 'Кері', w: 0.07, h: 0.07, color, onPress: () => { const c = draw.children[draw.children.length - 1]; if (c) draw.remove(c); } });
    undo.position.set(0, 0.07, 0); palette.add(undo);
    const clr = makeHoloButton({ icon: '🧽', label: 'Өшіру', w: 0.07, h: 0.07, color, onPress: () => draw.clear() });
    clr.position.set(0, -0.01, 0); palette.add(clr);

    function rebuildStroke(s) {
      if (s.pts.length < 2) return;
      if (s.mesh) { s.mesh.geometry.dispose(); draw.remove(s.mesh); }
      const curve = new THREE.CatmullRomCurve3(s.pts);
      s.mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(400, s.pts.length * 3), 0.004, 5), new THREE.MeshBasicMaterial({ color: s.col }));
      s.mesh.userData.noPick = true; draw.add(s.mesh);
    }
    const _p = new THREE.Vector3();
    function rayPoint(ray) {
      _p.copy(ray.origin).addScaledVector(ray.direction, drawDist);
      return stage.worldToLocal(_p.clone());
    }

    // ===== Калькулятор =====
    const calc = new THREE.Group(); calc.position.set(0.0, 0.06, 0.25); calc.rotation.x = -0.35; calc.visible = false; stage.add(calc);
    let expr = '';
    const dispTex = makeCanvasTexture(() => {}, 640, 128);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.072), new THREE.MeshBasicMaterial({ map: dispTex, transparent: true, depthWrite: false }));
    disp.position.set(0, 0.36, 0); calc.add(disp);
    function drawDisp(res) {
      const { ctx: x, canvas: c } = dispTex.userData; x.clearRect(0, 0, c.width, c.height);
      x.fillStyle = 'rgba(30,22,0,0.85)'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#ffd24d'; x.lineWidth = 4; x.strokeRect(2, 2, c.width - 4, c.height - 4);
      x.fillStyle = '#fff'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.font = 'bold 52px monospace';
      x.fillText((res ?? expr) || '0', c.width - 24, 66); dispTex.needsUpdate = true;
    }
    drawDisp();
    const keys = [['C', '⌫', '√', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+'], ['0', '.', 'x²', '=']];
    keys.forEach((row, r) => row.forEach((k, c) => {
      const op = '÷×−+='.includes(k) || ['C', '⌫', '√', 'x²'].includes(k);
      const b = makeHoloButton({ label: k, w: 0.082, h: 0.062, color: k === '=' ? 0x50ff90 : op ? 0xff9a4d : color, onPress: () => press(k) });
      b.position.set((c - 1.5) * 0.09, 0.28 - r * 0.068, 0); calc.add(b);
    }));
    function evaluate(s) {
      const js = s.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√\(?([0-9.]+)\)?/g, 'Math.sqrt($1)').replace(/([0-9.]+)²/g, '($1**2)');
      if (!/^[0-9+\-*/().\sMathsqrt]*$/.test(js)) throw new Error('bad');
      const v = Function('"use strict";return (' + js + ')')();
      if (!isFinite(v)) throw new Error('inf');
      return +v.toFixed(8);
    }
    function press(k) {
      if (k === 'C') expr = ''; else if (k === '⌫') expr = expr.slice(0, -1);
      else if (k === 'x²') expr += '²'; else if (k === '=') {
        try { const r = evaluate(expr); drawDisp(`${expr} = ${r}`); expr = String(r); for (let i = 0; i < 20; i++) particles.emit(disp.getWorldPosition(new THREE.Vector3()).applyMatrix4(new THREE.Matrix4().copy(stage.matrixWorld).invert()), V().randomDirection().multiplyScalar(0.2), 0x50ff90, { life: 0.6, size: 0.01 }); return; }
        catch (e) { drawDisp('Қате'); expr = ''; return; }
      } else expr += k;
      drawDisp();
    }

    // ===== 3D график =====
    const graph = new THREE.Group(); graph.position.y = 0.25; graph.visible = false; stage.add(graph);
    const FN = [
      { n: 'z = sin(x)·cos(y)', f: (x, y, t) => Math.sin(x * 2 + t) * Math.cos(y * 2) },
      { n: 'z = x² − y² (ер беті)', f: (x, y) => (x * x - y * y) * 0.6 },
      { n: 'z = e^(−(x²+y²)) (Гаусс)', f: (x, y) => Math.exp(-(x * x + y * y) * 1.2) * 1.4 - 0.4 },
      { n: 'z = sin(√(x²+y²) − t)', f: (x, y, t) => Math.sin(Math.hypot(x, y) * 4 - t * 2) * 0.45 },
    ];
    let fi = 0; const N = 40, S = 0.4;
    const gg = new THREE.PlaneGeometry(S, S, N, N); gg.rotateX(-Math.PI / 2);
    gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gg.attributes.position.count * 3), 3));
    const surf = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, transparent: true, opacity: 0.9 }));
    const wire = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.12 })); wire.userData.noPick = true;
    graph.add(surf, wire);
    const axM = (c) => new THREE.LineBasicMaterial({ color: c });
    [[V(-0.25, 0, 0), V(0.25, 0, 0), 0xff5a5a, 'x'], [V(0, -0.15, 0), V(0, 0.2, 0), 0x5aff8a, 'z'], [V(0, 0, 0.25), V(0, 0, -0.25), 0x5a9dff, 'y']].forEach(([a, b, c, n]) => {
      graph.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), axM(c))); const l = makeLabel(n, { size: 0.025, bg: null, color: '#' + c.toString(16).padStart(6, '0') }); l.position.copy(b).multiplyScalar(1.1); graph.add(l);
    });
    const gLabel = makeLabel(FN[0].n, { size: 0.026 }); gLabel.position.y = 0.26; graph.add(gLabel);
    surf.userData.interactive = true; surf.userData.grab = true; surf.userData.grabTarget = graph;
    surf.userData.onTap = () => { fi = (fi + 1) % FN.length; graph.remove(graph.children.find((c) => c === graph.userData.lbl) || gLabel); const l = makeLabel(FN[fi].n, { size: 0.026 }); l.position.y = 0.26; graph.add(l); graph.userData.lbl = l; gLabel.visible = false; ctx.toast('Функция: ' + FN[fi].n + ' (келесісі — түртіңіз)'); };
    function updGraph(t) {
      const p = gg.attributes.position, c = gg.attributes.color; const col = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) / (S / 2) * 1.6, y = p.getZ(i) / (S / 2) * 1.6;
        const z = FN[fi].f(x, y, t) * 0.12; p.setY(i, z);
        col.setHSL(0.66 - (z / 0.12 + 1) * 0.33, 0.9, 0.55); c.setXYZ(i, col.r, col.g, col.b);
      }
      p.needsUpdate = true; c.needsUpdate = true; gg.computeVertexNormals();
    }

    function setView(v) {
      holder.visible = v === 'shapes'; picker.visible = v === 'shapes'; graph.visible = v === 'graph';
      if (v === 'graph') ctx.info('3D функция графигі', 'z = f(x, y) екі айнымалы функциясының графигі — кеңістіктегі бет. Түсі биіктікті көрсетеді: көк — төмен, қызыл — жоғары. Бетті түртсеңіз, келесі функцияға ауысады; шымшып айналдырыңыз.', graph);
    }

    ctx.setSubMenu([
      { icon: '🧊', label: 'Фигуралар', onPress: () => setView('shapes') },
      { icon: '📦', label: 'Жазба', onPress: () => { setView('shapes'); buildNet(); } },
      { icon: '📏', label: 'Сызықтар', onPress: () => { showLines = !showLines; if (lines) lines.visible = showLines; ctx.toast(showLines ? 'Диагональдар, биіктік және радиус көрсетілді' : 'Ішкі сызықтар жасырылды'); } },
      { icon: '✂️', label: 'Қима', onPress: () => { cutOn = !cutOn; cutT = 0; cutQuad.visible = cutOn; if (!cutOn) clip.constant = 10; ctx.toast(cutOn ? 'Жазықтық фигураны қиып өтуде' : 'Қима өшірілді'); } },
      { icon: '✏️', label: 'Сызу', onPress: () => { drawOn = !drawOn; palette.visible = drawOn; ctx.toast(drawOn ? '✏️ Бос жерде шымшып, ауада сызыңыз немесе жазыңыз' : 'Сызу режимі өшірілді'); } },
      { icon: '🧮', label: 'Калькулятор', onPress: () => { calc.visible = !calc.visible; } },
      { icon: '📈', label: '3D график', onPress: () => setView(graph.visible ? 'shapes' : 'graph') },
    ]);
    buildShape('cube');

    // орта: қалқып жүрген формулалар
    const syms = ['π', '∑', '√x', '∞', 'x²', 'sin α', 'a²+b²=c²', '∫', 'Δ', 'e^iπ', 'n!', 'log', '∠', '⅓πr²h'];
    const floaters = syms.map((s, i) => { const l = makeLabel(s, { size: 0.035, bg: null, color: 'rgba(255,230,140,0.75)' }); const a = (i / syms.length) * Math.PI * 2; l.position.set(Math.cos(a) * 0.6, 0.1 + (i % 5) * 0.15, Math.sin(a) * 0.6); l.userData.a = a; l.userData.y = l.position.y; stage.add(l); return l; });

    return {
      onEmptyPress(ray) {
        if (!drawOn) return false;
        const c = stage.getWorldPosition(new THREE.Vector3()); drawDist = c.distanceTo(ray.origin) * 0.85;
        stroke = { pts: [rayPoint(ray)], col: strokeCol, mesh: null }; return true;
      },
      onEmptyDrag(ray) {
        if (!stroke) return; const p = rayPoint(ray);
        if (p.distanceTo(stroke.pts[stroke.pts.length - 1]) > 0.006) { stroke.pts.push(p); if (++frame % 2 === 0) rebuildStroke(stroke); }
      },
      onEmptyRelease() { if (stroke) { if (stroke.pts.length > 1) rebuildStroke(stroke); stroke = null; } },
      update(dt, t) {
        if (cutOn && shape) { cutT += dt; const y = Math.cos(cutT * 0.8) * A * 0.6; const wy = holder.position.y + y; clip.constant = 0; clip.normal.set(0, -1, 0); const m = new THREE.Vector3(0, wy, 0); stage.localToWorld(m); clip.constant = m.y; cutQuad.position.y = y; }
        if (graph.visible) updGraph(t);
        floaters.forEach((l, i) => { l.userData.a += dt * 0.08; l.position.set(Math.cos(l.userData.a) * 0.6, l.userData.y + Math.sin(t + i) * 0.03, Math.sin(l.userData.a) * 0.6); });
        if (Math.random() < 0.1) soft.emit(V((Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2), V(0, 0.05, 0), new THREE.Color(0xffd24d), { life: 4, size: 0.01 });
        particles.update(dt); soft.update(dt);
      },
    };
  },
};
