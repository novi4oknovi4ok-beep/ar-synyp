// Тақырып: компьютерлік желілер. Топологиялар, хабар жіберу, кабель үзу, өз желісін құру
import { THREE, stdMat, makeLabel, holoMat } from '../../lib.js';
import { V, makeBoard, textBlock, setGlow, hitArea } from './ui.js';

const N = 5;
const TOPO = {
  star: { icon: '⭐', name: 'Жұлдызша', text: 'Барлық компьютер ортадағы коммутаторға жалғанады. Бір кабель үзілсе, бір ғана компьютер ажырайды, ал коммутатор істен шықса, бүкіл желі тоқтайды.' },
  ring: { icon: '⭕', name: 'Сақина', text: 'Әр компьютер екі көршісімен жалғанады. Бұл модельде хабар екі бағытта да жүре алады, сондықтан бір кабель үзілсе де байланыс сақталады.' },
  bus: { icon: '➖', name: 'Шина', text: 'Барлық компьютер бір ортақ магистраль кабельге жалғанады. Кабель аз кетеді, бірақ магистраль үзілсе, бүкіл желі жұмысын тоқтатады.' },
  mesh: { icon: '🕸️', name: 'Толық', text: 'Әр компьютер қалғандарының бәрімен тікелей жалғанады. Ең сенімдісі, бірақ кабель көп кетеді: n·(n−1)/2.' },
};

export default {
  id: 'net', name: 'Компьютерлік желі', icon: '🌐', color: 0xffd24d, taskCount: 5, width: 0.7, top: 0.64,
  hint: 'Екі компьютерді кезекпен түртіп хабар жіберіңіз. Кабельді түртсеңіз, үзіледі',
  create(ctx) {
    const { stage, sfx, particles } = ctx;
    let topo = 'star', edges = [], sel = null, build = false, packet = null, hubOn = true, delivered = null;
    const points = {}; // түйіндер: 0..4 — компьютер, 'hub', 'j0'.. — шина тармақтары
    const cables = new THREE.Group(); stage.add(cables);
    const board = makeBoard(0.68, 0.11, { color: 0xffd24d }); board.position.set(0, 0.575, -0.05); stage.add(board);
    const status = (title, text) => board.userData.redraw((x, W) => {
      const y = textBlock(x, title, 26, 20, W - 52, { size: 50, weight: 700, color: '#ffe08a' });
      textBlock(x, text, 26, y + 2, W - 52, { size: 46, min: 32, maxH: 88 });
    });

    // Компьютерлер
    const pcs = Array.from({ length: N }, (_, i) => {
      const g = new THREE.Group();
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.006, 0.055), stdMat(0xb8c0ca, { metalness: 0.7, roughness: 0.3 }));
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.058, 0.005), stdMat(0x2a323d, { metalness: 0.5 })); lid.position.set(0, 0.03, -0.028);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.048), stdMat(0x1c6fa8, { emissive: 0x124a78 })); scr.position.set(0, 0.031, -0.0245);
      const l = makeLabel(String(i + 1), { size: 0.034, bg: null }); l.position.set(0, 0.032, -0.02);
      const hit = hitArea(new THREE.BoxGeometry(0.12, 0.09, 0.08)); hit.position.y = 0.025;
      g.add(kb, lid, scr, l, hit); stage.add(g);
      Object.assign(g.userData, { interactive: true, isButton: true, onPress: () => tapPc(i) });
      return { g, scr };
    });
    // Коммутатор
    const hub = new THREE.Group(); stage.add(hub);
    const hubBox = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.032, 0.07), stdMat(0x2f5f9a, { metalness: 0.4 }));
    const leds = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.004), stdMat(0x50ff90, { emissive: 0x20c060 })); m.position.set((i - 2) * 0.022, 0, 0.036); hub.add(m); return m; });
    const hubLbl = makeLabel('Коммутатор', { size: 0.026 }); hubLbl.position.set(0, -0.035, 0.04); hub.add(hubBox, hubLbl);
    Object.assign(hub.userData, { interactive: true, isButton: true, onPress: () => { hubOn = !hubOn; recolor(); report(hubOn ? 'Коммутатор қосылды' : 'Коммутатор өшірілді'); ctx.tasks.notify(); } });
    const ball = new THREE.Group(); ball.visible = false; stage.add(ball);
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })), new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), holoMat(0xffd24d, 0.5)));

    // Кабель: ортасынан үзілетін екі жарты
    function addEdge(a, b, trunk = false) {
      const A = points[a], B = points[b], d = B.clone().sub(A), len = d.length();
      const g = new THREE.Group(); g.position.copy(A).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(V(0, 1), d.normalize());
      const r = trunk ? 0.007 : 0.004;
      const halves = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len / 2, 8), stdMat(0x6fd6ff, { emissive: 0x1a6a90 })); m.userData.s = s; g.add(m); return m; });
      g.add(hitArea(new THREE.CylinderGeometry(0.02, 0.02, len * 0.62, 6)));
      const e = { a, b, g, halves, len, trunk, cut: false };
      Object.assign(g.userData, { interactive: true, onTap: () => {
        if (build) { cables.remove(g); edges = edges.filter((x) => x !== e); reportBuild(); return; }
        e.cut = !e.cut; e.cut ? sfx.zap() : sfx.ok(); drawEdge(e); report(e.cut ? 'Кабель үзілді' : 'Кабель жөнделді'); ctx.tasks.notify();
      } });
      drawEdge(e); cables.add(g); edges.push(e);
    }
    function drawEdge(e) {
      e.halves.forEach((m) => { m.scale.y = e.cut ? 0.72 : 1; m.position.y = m.userData.s * e.len * (e.cut ? 0.32 : 0.25); setGlow(m, e.cut ? 0xff5a4d : 0x6fd6ff, e.cut ? 0x90180a : 0x1a6a90); });
    }

    // Байланыс
    const alive = (e) => !e.cut && (hubOn || (e.a !== 'hub' && e.b !== 'hub'));
    // шинаның магистралі үзілсе, сигнал шеттерінен шағылып, бүкіл сегмент істемейді
    const busDown = () => topo === 'bus' && edges.some((e) => e.trunk && e.cut);
    function route(from, to) {
      if (busDown()) return null;
      const prev = new Map([[from, null]]), q = [from];
      while (q.length) {
        const c = q.shift();
        if (c === to) { const path = []; for (let x = c; x !== null; x = prev.get(x)) path.unshift(x); return path; }
        for (const e of edges) if (alive(e)) { const n = e.a === c ? e.b : e.b === c ? e.a : null; if (n !== null && !prev.has(n)) { prev.set(n, c); q.push(n); } }
      }
      return null;
    }
    const reach = (i) => pcs.reduce((s, _, j) => s + (j !== i && route(i, j) ? 1 : 0), 0);
    function recolor() {
      pcs.forEach((p, i) => { const ok = reach(i) > 0; setGlow(p.scr, i === sel ? 0xff7ad9 : ok ? 0x1c6fa8 : 0x5a2020, i === sel ? 0xb03088 : ok ? 0x124a78 : 0x3a0808); });
      leds.forEach((l) => setGlow(l, hubOn ? 0x50ff90 : 0x333333, hubOn ? 0x20c060 : 0));
    }
    function report(title) {
      recolor();
      const off = pcs.map((_, i) => i).filter((i) => !reach(i)).map((i) => i + 1);
      const whole = pcs.every((_, i) => reach(i) === N - 1);
      status(title, whole ? 'Барлық компьютер байланыста.' : off.length === N ? 'Бүкіл желі жұмыс істемейді!' : off.length ? `Желіден ажырады: ${off.join(', ')}` : 'Желі бөліктерге бөлінді.');
    }
    function reportBuild() { recolor(); status(`Кабель саны: ${edges.length}`, pcs.every((_, i) => reach(i) === N - 1) ? 'Барлық компьютер байланысты.' : 'Барлық компьютер әлі байланыспаған.'); ctx.tasks.notify(); }

    function tapPc(i) {
      if (sel === null) { sel = i; recolor(); return; }
      const a = sel; sel = null; recolor();
      if (a === i) return;
      if (build) {
        const same = (e) => (e.a === a && e.b === i) || (e.a === i && e.b === a);
        if (edges.some(same)) ctx.toast('Бұл екеуі жалғанған. Кабельді алып тастау үшін өзін түртіңіз'); else { addEdge(a, i); sfx.ok(); reportBuild(); }
        return;
      }
      const path = route(a, i);
      if (!path) { sfx.zap(); status(`${a + 1} → ${i + 1}: хабар жетпеді`, 'Арасында жұмыс істейтін жол жоқ.'); return; }
      packet = { a, b: i, pts: path.map((k) => points[k]), seg: 0, t: 0, hops: path.filter((k) => typeof k === 'number').length - 2, viaHub: path.includes('hub') };
      ball.visible = true; sfx.whoosh(); status(`${a + 1} → ${i + 1}`, 'Хабар жолда…');
    }

    function layout(kind) {
      topo = kind; hubOn = true; sel = null; packet = null; ball.visible = false; delivered = null; build = kind === 'build';
      cables.clear(); edges = [];
      hub.visible = kind === 'star'; points.hub = V(0, 0.25, 0); hub.position.copy(points.hub);
      for (let i = 0; i < N; i++) {
        if (kind === 'bus') { const x = (i - 2) * 0.145; points['j' + i] = V(x, 0.24, 0); points[i] = V(x, i % 2 ? 0.1 : 0.37, 0.02); }
        else { const a = Math.PI / 2 - (i / N) * Math.PI * 2; points[i] = V(Math.cos(a) * 0.27, 0.25 + Math.sin(a) * 0.19, -Math.sin(a) * 0.08); }
        pcs[i].g.position.copy(points[i]).add(V(0, -0.02, 0.03));
      }
      for (let i = 0; i < N; i++) {
        if (kind === 'star') addEdge('hub', i);
        if (kind === 'ring') addEdge(i, (i + 1) % N);
        if (kind === 'bus') { addEdge('j' + i, i); if (i) addEdge('j' + (i - 1), 'j' + i, true); }
        if (kind === 'mesh') for (let j = i + 1; j < N; j++) addEdge(i, j);
      }
      if (build) reportBuild(); else { recolor(); status(`${TOPO[kind].name} топологиясы`, `${kind === 'bus' ? 'Ортақ магистраль, 5 тармақ' : `Кабель саны: ${edges.length}`}. Екеуін түртіп, хабар жіберіңіз.`); }
    }

    const cuts = () => edges.filter((e) => e.cut).length;
    const tasks = [
      { q: '1-компьютерден 4-компьютерге хабар жіберіңіз.', setup: () => layout('star'), check: () => delivered === '0-3', hint: 'Алдымен 1-компьютерді, сосын 4-компьютерді түртіңіз.', explain: 'Жұлдызшада кез келген хабар коммутатор арқылы өтеді.' },
      { q: 'Бір ғана әрекетпен барлық компьютерді желіден ажыратыңыз.', setup: () => layout('star'), check: () => !hubOn && cuts() === 0, hint: 'Жұлдызшаның ең осал жері қайда? Барлық кабель қайда түйіседі?', explain: 'Коммутатор өшсе, бүкіл желі тоқтайды. Бұл жұлдызшаның басты кемшілігі.' },
      { q: 'Сақинада тек 3-компьютерді желіден ажыратыңыз. Артық кабель үзбеңіз.', setup: () => layout('ring'), check: () => reach(2) === 0 && cuts() === 2, hint: '3-компьютерге екі жақтан кабель келеді. Қате үзсеңіз, қайта түртіп жөндеңіз.', explain: 'Сақинада бір үзіліс байланысты бұзбайды, сондықтан екі кабельді де үзу керек болды.' },
      { q: '6 компьютерді толық топологиямен жалғауға неше кабель керек?', setup: () => layout('mesh'), options: ['6', '12', '15', '30'], answer: 2, hint: 'Формула: n·(n−1)/2. Модельдегі 5 компьютерге 10 кабель кетті.', explain: '6 · 5 / 2 = 15 кабель.' },
      { q: 'Желі құрыңыз: 5 компьютерді ең аз кабельмен байланыстырыңыз.', setup: () => layout('build'), check: () => edges.length === N - 1 && reach(0) === N - 1, hint: 'Екі компьютерді түртсеңіз, арасына кабель тартылады. Артық кабельді түртіп алып тастаңыз. n компьютерге n − 1 кабель жетеді.', explain: '5 компьютерге 4 кабель жеткілікті, бірақ біреуі үзілсе, желі бөлінеді.' },
    ];
    const menu = () => ctx.setSubMenu([
      ...Object.keys(TOPO).map((k) => ({ icon: TOPO[k].icon, label: TOPO[k].name, active: k === topo, onPress: () => { layout(k); ctx.info(`${TOPO[k].icon} ${TOPO[k].name} топологиясы`, TOPO[k].text, board); } })),
      { icon: '🔧', label: 'Жөндеу', onPress: () => { hubOn = true; edges.forEach((e) => { e.cut = false; drawEdge(e); }); report('Желі жөнделді'); } },
    ]);
    return {
      tasks,
      reset() { layout('star'); menu(); },
      update(dt, t) {
        leds.forEach((l, i) => { l.material.emissiveIntensity = hubOn ? 0.6 + 0.6 * Math.sin(t * 9 + i * 1.7) : 0; });
        if (!packet) return;
        const p = packet, A = p.pts[p.seg], B = p.pts[p.seg + 1];
        p.t += dt * 0.3 / A.distanceTo(B);
        ball.position.lerpVectors(A, B, Math.min(1, p.t)); ball.position.z += 0.02;
        particles.emit(ball.position.clone().multiplyScalar(stage.scale.x), V(0, 0, 0), 0xffd24d, { life: 0.5, size: 0.014 });
        if (p.t >= 1 && ++p.seg && (p.t = 0, p.seg >= p.pts.length - 1)) {
          packet = null; ball.visible = false; sfx.ok(); delivered = `${p.a}-${p.b}`;
          status(`${p.a + 1} → ${p.b + 1}: хабар жетті`, p.viaHub ? 'Хабар коммутатор арқылы өтті.' : p.hops ? `Жолда ${p.hops} компьютер арқылы өтті.` : topo === 'bus' ? 'Хабар ортақ магистраль арқылы өтті.' : 'Хабар тікелей жетті.');
          ctx.tasks.notify();
        }
      },
    };
  },
};
