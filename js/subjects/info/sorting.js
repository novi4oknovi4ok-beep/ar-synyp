// Тақырып: сұрыптау алгоритмдері. Бағаналарды қолмен ауыстыру, көпіршік және таңдау әдістерін қадамдап көру
import { THREE, stdMat, makeLabel, clamp } from '../../lib.js';
import { makeBoard, textBlock, setGlow } from './ui.js';

const GAP = 0.108;
const C = { idle: [0x2f8fff, 0x0a2a66], sel: [0xff7ad9, 0x80206a], cmp: [0xffd24d, 0x8a5a00], swap: [0xff7a4d, 0x8a2a00], done: [0x50ff90, 0x0a6a30] };

function* bubble(a) {
  for (let end = a.length - 1; end > 0; end--) {
    let any = false;
    for (let j = 0; j < end; j++) {
      const big = a[j] > a[j + 1];
      yield { cmp: [j, j + 1], text: `${a[j]} және ${a[j + 1]}: ${big ? 'сол жақтағысы үлкен, ауыстырамыз' : 'реті дұрыс, қалдырамыз'}` };
      if (big) { any = true; yield { swap: [j, j + 1], text: `${a[j]} оңға жылжыды` }; }
    }
    yield { done: any ? [end] : [...a.keys()], text: any ? `${a[end]} өз орнына «қалқып» шықты` : 'Бірде-бір ауыстыру болмады — тізім реттелген' };
    if (!any) return;
  }
  yield { done: [...a.keys()], text: 'Тізім реттелді!' };
}
function* selection(a) {
  for (let i = 0; i < a.length - 1; i++) {
    let m = i;
    for (let j = i + 1; j < a.length; j++) {
      const less = a[j] < a[m];
      yield { cmp: [m, j], text: `Ең кішісін іздейміз: ${a[m]} мен ${a[j]}. ${less ? `Жаңа ең кішісі — ${a[j]}` : `Ең кішісі әзірге ${a[m]}`}` };
      if (less) m = j;
    }
    if (m !== i) yield { swap: [i, m], text: `Ең кішісі ${a[m]} — ${i + 1}-орынға қоямыз` };
    yield { done: [i], text: `${i + 1}-орын дайын` };
  }
  yield { done: [...a.keys()], text: 'Тізім реттелді!' };
}
// Берілген ретке келтіруге қажетті ең аз ауыстыру саны (мәндер қайталанбайды)
function minSwaps(from, to) {
  const a = [...from]; let n = 0;
  for (let i = 0; i < a.length; i++) while (a[i] !== to[i]) { const j = to.indexOf(a[i]); [a[i], a[j]] = [a[j], a[i]]; n++; }
  return n;
}

export default {
  id: 'sort', name: 'Сұрыптау алгоритмі', icon: '📊', color: 0x50ff90, taskCount: 5, width: 0.68, top: 0.47,
  hint: 'Екі бағананы кезекпен түртсеңіз, орындары ауысады. Бағананы сүйреуге де болады',
  create(ctx) {
    const { stage, sfx } = ctx;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.012, 0.14), stdMat(0x18283a, { metalness: 0.5 })); base.position.y = 0.006; stage.add(base);
    const board = makeBoard(0.66, 0.11, { color: 0x50ff90 }); board.position.set(0, 0.405, -0.03); stage.add(board);
    let bars = [], sel = null, swaps = 0, cmps = 0, algo = null, algoName = '', auto = false, wait = 0;
    let rule = null; // тапсырма шектеуі: (i, j) => қате мәтіні | null
    const vals = () => bars.map((b) => b.v);
    const slotX = (i) => (i - (bars.length - 1) / 2) * GAP;

    function status(text) {
      board.userData.redraw((x, W) => {
        textBlock(x, text, 26, 24, W - 52, { size: 54, min: 34, weight: 600, maxH: 90 });
        textBlock(x, `Салыстыру: ${cmps}    Ауыстыру: ${swaps}`, 26, 122, W - 52, { size: 42, color: '#9dffc4' });
      });
    }
    const paint = (b, c) => { b.state = c; setGlow(b.box, ...C[c]); };
    const clearPaint = () => bars.forEach((b) => b.state !== 'done' && paint(b, 'idle'));

    function setBars(list) {
      bars.forEach((b) => { stage.remove(b.g); b.g.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); });
      sel = null; swaps = 0; cmps = 0; algo = null; auto = false;
      bars = list.map((v) => {
        const h = 0.035 + v * 0.026, g = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.078, h, 0.07), stdMat(C.idle[0], { emissive: C.idle[1], roughness: 0.3 })); box.position.y = h / 2;
        const l = makeLabel(String(v), { size: 0.05 }); l.position.set(0, h + 0.032, 0); g.add(box, l); stage.add(g);
        const b = { v, g, box, state: 'idle', held: false };
        Object.assign(g.userData, {
          interactive: true, grab: true, noRoll: true,
          constrain: (p) => { stage.worldToLocal(p); p.x = clamp(p.x, -0.33, 0.33); p.y = clamp(p.y, 0.012, 0.1); p.z = 0.09; stage.localToWorld(p); },
          onGrab: () => { b.held = true; },
          onRelease: () => { b.held = false; dropBar(b); },
          onTap: () => tapBar(b),
        });
        return b;
      });
      bars.forEach((b, i) => b.g.position.set(slotX(i), 0.012, 0));
    }
    function doSwap(i, j) { [bars[i], bars[j]] = [bars[j], bars[i]]; swaps++; sfx.whoosh(); }
    function userSwap(i, j) {
      if (i === j) return;
      const err = rule && rule(i, j); if (err) { ctx.toast(err); sfx.drop(); return; }
      algo = null; auto = false; bars.forEach((b) => paint(b, 'idle'));
      const [a, b] = [bars[i].v, bars[j].v]; doSwap(i, j); status(`${a} мен ${b} орын ауыстырды`);
      const v = vals(); if (!ctx.tasks.active && v.every((x, k) => !k || v[k - 1] <= x)) { bars.forEach((x) => paint(x, 'done')); status('Өсу ретімен реттелді!'); sfx.ok(); }
      ctx.tasks.notify();
    }
    function tapBar(b) {
      if (ctx.tasks.pick(b.v)) return;
      if (auto) return;
      if (!sel) { sel = b; paint(b, 'sel'); sfx.click(); return; }
      const a = sel; sel = null; paint(a, 'idle');
      if (a !== b) userSwap(bars.indexOf(a), bars.indexOf(b));
    }
    function dropBar(b) {
      const i = bars.indexOf(b), j = clamp(Math.round(b.g.position.x / GAP + (bars.length - 1) / 2), 0, bars.length - 1);
      if (i === j || auto) return;
      if (sel) { paint(sel, 'idle'); sel = null; }
      userSwap(i, j);
    }
    function begin(kind) {
      if (sel) sel = null;
      bars.forEach((b) => paint(b, 'idle')); swaps = 0; cmps = 0;
      algoName = kind; algo = (kind === 'bubble' ? bubble : selection)(arr = vals());
    }
    let arr = [];
    function step() {
      if (!algo) begin(algoName || 'bubble');
      const { value: s, done } = algo.next();
      if (done) { algo = null; auto = false; return; }
      clearPaint();
      if (s.cmp) { cmps++; s.cmp.forEach((i) => paint(bars[i], 'cmp')); sfx.click(); }
      if (s.swap) { const [i, j] = s.swap; [arr[i], arr[j]] = [arr[j], arr[i]]; s.swap.forEach((k) => paint(bars[k], 'swap')); doSwap(i, j); }
      if (s.done) { s.done.forEach((i) => paint(bars[i], 'done')); if (s.done.length === bars.length) { algo = null; auto = false; sfx.ok(); } }
      status(s.text);
    }
    function shuffle() {
      const l = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5).slice(0, 6);
      if (l.every((v, i) => !i || l[i - 1] < v)) l.reverse();
      setBars(l); status('Бағаналарды өсу ретімен қойыңыз немесе алгоритм таңдаңыз');
    }
    const play = (kind) => { begin(kind); auto = true; wait = 0.2; };

    const load = (list, text, r = null) => { setBars(list); rule = r; status(text); };
    const same = (t) => () => vals().join() === t.join();
    const up = (l) => [...l].sort((a, b) => a - b), down = (l) => up(l).reverse();
    const L1 = [5, 2, 8, 3, 6], L2 = [2, 7, 1, 9, 4], L3 = [4, 1, 6, 3], L4 = [4, 2, 7, 1], L5 = [6, 3, 8, 2, 5];
    const lim = minSwaps(L2, down(L2));
    const tasks = [
      { q: 'Бағаналарды өсу ретімен қойыңыз: ең кішісі сол жақта.', setup: () => load(L1, 'Екі бағананы түртсеңіз, орындары ауысады'), check: same(up(L1)), hint: 'Ең кіші 2 санын бірінші орынға қойыңыз, сосын қалғандарын реттеңіз.', explain: '2, 3, 5, 6, 8 — өсу реті.' },
      { q: `Кему ретімен қойыңыз, ауыстыру саны ${lim}-тен аспасын.`, setup: () => load(L2, `Ең көбі ${lim} ауыстыру`, () => (swaps >= lim ? 'Ауыстыру саны бітті — «Қайта бастау» түймесін басыңыз' : null)), check: same(down(L2)), restart: true, hint: 'Әр ауыстыруда кемінде бір бағананы бірден өз орнына қойыңыз: алдымен 9-ды бірінші орынға.', explain: `9, 7, 4, 2, 1 — небәрі ${lim} ауыстыру. Таңдау әдісі осылай жұмыс істейді.` },
      { q: 'Көпіршік әдісі: тек көрші бағаналарды ауыстырып, өсу ретімен қойыңыз.', setup: () => load(L3, 'Тек көршілерді ауыстыруға болады', (i, j) => (Math.abs(i - j) > 1 ? 'Тек көрші бағаналарды ауыстыруға болады' : null)), check: same(up(L3)), hint: 'Көршілес жұпта сол жағы үлкен болса, ауыстырыңыз. Басынан аяғына дейін қайталаңыз.', explain: 'Үлкен сандар көпіршік сияқты біртіндеп шетке шығады.' },
      { q: 'Көпіршік әдісінің бірінші өтуінен кейін 4, 2, 7, 1 тізімі қандай болады?', setup: () => load(L4, 'Бағаналарда өзіңіз орындап көріңіз'), options: ['1, 2, 4, 7', '2, 4, 1, 7', '4, 2, 1, 7'], answer: 1, hint: 'Солдан оңға қарай әр көрші жұпты бір-бір реттен салыстырыңыз.', explain: '4↔2, 4 пен 7 қалады, 7↔1. Ең үлкені 7 соңына жетті.' },
      { q: 'Таңдау әдісі (өсу ретімен): бірінші орынға қойылатын бағананы түртіңіз.', setup: () => load(L5, 'Дұрыс бағананы түртіңіз'), pick: 2, hint: 'Таңдау әдісі алдымен бүкіл тізімнен ең кіші элементті іздейді.', explain: 'Ең кішісі 2 табылып, бірінші тұрған 6-мен орын ауыстырады.' },
    ];

    const menu = () => ctx.setSubMenu([
      { icon: '🫧', label: 'Көпіршік', onPress: () => play('bubble') },
      { icon: '🎯', label: 'Таңдау', onPress: () => play('selection') },
      { icon: '👣', label: 'Қадам', onPress: () => { auto = false; step(); } },
      { icon: '🎲', label: 'Араластыру', onPress: shuffle },
    ]);
    return {
      tasks,
      reset() { rule = null; algoName = ''; shuffle(); menu(); },
      update(dt) {
        if (auto && (wait -= dt) <= 0) { step(); wait = 0.95; }
        const k = 1 - Math.exp(-dt * 7);
        bars.forEach((b, i) => {
          if (b.held) return;
          const p = b.g.position, dx = slotX(i) - p.x; p.x += dx * k;
          p.z += (clamp(dx * 0.9, -0.1, 0.1) - p.z) * Math.min(1, k * 2); p.y += (0.012 - p.y) * k;
        });
      },
    };
  },
};
