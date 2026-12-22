// Тапсырмалар жүргізушісі: сұрақ тақтасы, жауап түймелері, кеңес, нәтиже
// Тапсырма: { q, hint, explain, setup?(), end?(), және біреуі:
//   options: [...], answer: i   — жауапты таңдау
//   check(): bool               — модельде орындау (өзі тексеріледі; manual: true болса «Тексеру» түймесімен)
//                                 restart: true — «Қайта бастау» түймесі шығады
//   pick: кілт                  — дұрыс объектіні түрту }
import { THREE, makeHoloButton, FONT, clamp } from '../../lib.js';
import { makeBoard, textBlock, faceCamera, fitScale } from './ui.js';

const KEY = 'ar-info-tasks';
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
export function solvedCount(topicId, total) { return (load()[topicId] || []).filter((i) => i < total).length; }
function markSolved(topicId, i) {
  const d = load(); const s = new Set(d[topicId] || []); s.add(i); d[topicId] = [...s];
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
}

const W = 0.62, H = 0.215;

export function createTasks(ctx, { topicId, tasks, color, top, onExit, onTopics }) {
  const g = new THREE.Group(); g.visible = false; ctx.stage.add(g);
  const board = makeBoard(W, H, { color, front: true }); g.add(board);
  let buttons = [];
  let idx = -1, solved = false, wrong = 0, clean = 0, note = null, finished = false;
  const results = [];
  const cur = () => tasks[idx];
  const running = () => idx >= 0 && !finished;

  function setButtons(items) {
    buttons.forEach((b) => { g.remove(b); b.geometry.dispose(); b.material.uniforms.map.value.dispose(); b.material.dispose(); });
    const n = items.length, gap = 0.012, w = Math.min(0.3, (W - gap * (n - 1)) / n);
    buttons = items.map((it, i) => {
      const b = makeHoloButton({ label: it.label, w, h: 0.072, color: it.color || color, onPress: it.onPress });
      b.position.set((i - (n - 1) / 2) * (w + gap), -H / 2 - 0.046, 0.004); b.renderOrder = 998; b.material.depthTest = false;
      g.add(b); return b;
    });
  }
  function draw() {
    board.userData.redraw((x, bw, bh) => {
      const pad = 34;
      x.font = `700 32px ${FONT}`; x.fillStyle = '#8fefff';
      x.fillText(finished ? '🏁 Нәтиже' : `🧠 ${idx + 1}-тапсырма`, pad, 26);
      tasks.forEach((_, i) => {
        x.beginPath(); x.arc(bw - pad - 12 - (tasks.length - 1 - i) * 36, 42, 11, 0, 7);
        x.fillStyle = results[i] ? '#50ff90' : i === idx && !finished ? '#ffd24d' : 'rgba(255,255,255,0.25)'; x.fill();
      });
      if (finished) {
        const ok = results.filter(Boolean).length;
        textBlock(x, `${tasks.length} тапсырманың ${ok}-і орындалды`, pad, 90, bw - pad * 2, { size: 46, weight: 700, maxH: 70 });
        textBlock(x, `Бірінші әрекеттен дұрыс: ${clean}. ${ok === tasks.length ? 'Жарайсыз, тақырыпты меңгердіңіз!' : 'Қалғанын қайта орындап көріңіз.'}`, pad, 175, bw - pad * 2, { size: 38, maxH: 150, color: '#c9f3ff' });
        return;
      }
      const y = textBlock(x, cur().q, pad, 82, bw - pad * 2, { size: 44, weight: 600, maxH: note ? 125 : bh - 110 });
      if (note) textBlock(x, note.text, pad, y + 14, bw - pad * 2, { size: 36, min: 22, maxH: bh - y - 40, color: note.color });
    });
  }
  function show(i) {
    if (running() && cur().end) cur().end();
    ctx.hideInfo();
    idx = i; solved = false; wrong = 0; note = null; finished = i >= tasks.length;
    g.visible = true;
    if (finished) {
      setButtons([{ label: '🔁 Қайтадан', onPress: start }, { label: '✔ Аяқтау', onPress: exit }]);
      if (results.filter(Boolean).length === tasks.length) ctx.sfx.ok();
    } else {
      const t = cur(); if (t.setup) t.setup();
      if (t.options) setButtons(t.options.map((label, k) => ({ label, onPress: () => attempt(k === t.answer) })));
      else if (t.restart) setButtons([{ label: '↺ Қайта бастау', onPress: () => { if (!solved) t.setup(); } }]);
      else setButtons(t.manual ? [{ label: '✓ Тексеру', color: 0x50ff90, onPress: () => attempt(t.check()) }] : []);
    }
    draw();
  }
  function attempt(ok) {
    if (!running() || solved) return;
    if (ok) {
      solved = true; results[idx] = true; if (!wrong) clean++;
      markSolved(topicId, idx); ctx.sfx.ok();
      note = { text: '✅ Дұрыс! ' + cur().explain, color: '#8dffb8' };
      for (let i = 0; i < 40; i++) ctx.particles.emit(g.position, new THREE.Vector3().randomDirection().multiplyScalar(0.45), [0x50ff90, 0xffd24d, 0x33e1ff][i % 3], { life: 0.9, size: 0.016 });
      setButtons([{ label: idx + 1 < tasks.length ? 'Келесі ▶' : 'Нәтиже 🏁', color: 0x50ff90, onPress: () => show(idx + 1) }]);
    } else { wrong++; ctx.sfx.drop(); note = { text: '❌ Әзірге дұрыс емес. ' + (wrong > 1 ? cur().hint : 'Қайта ойланып көріңіз.'), color: '#ffb3a0' }; }
    draw();
  }
  function start() {
    ctx.hideToast(); results.length = 0; clean = 0; show(0);
    ctx.setSubMenu([
      { icon: '💡', label: 'Кеңес', onPress: () => { if (running() && !solved) { note = { text: '💡 ' + cur().hint, color: '#ffe08a' }; draw(); } } },
      { icon: '⏭', label: 'Өткізу', onPress: () => { if (running()) show(idx + 1); } },
      { icon: '✖️', label: 'Шығу', onPress: exit },
      { icon: '📚', label: 'Тақырыптар', onPress: onTopics },
    ]);
  }
  function exit() { if (running() && cur().end) cur().end(); idx = -1; finished = false; g.visible = false; onExit(); }

  return {
    start,
    get active() { return idx >= 0; },
    // модель өзгерген сайын шақырылады
    notify() { if (running() && !solved && cur().check && !cur().manual && cur().check()) attempt(true); },
    // объект түртілді; тапсырма соны күтіп тұрса true
    pick(key) { if (!running() || cur().pick === undefined) return false; attempt(key === cur().pick); return true; },
    update() {
      if (!g.visible) return;
      const s = clamp(fitScale(ctx.stage, ctx.camera, W, H, 0.9, 0.3), 0.8, 2.1); g.scale.setScalar(s);
      const t = typeof top === 'function' ? top() : top;
      g.position.set(0, t + (H / 2 + 0.095) * s, 0.06); faceCamera(g, ctx.camera);
    },
  };
}
