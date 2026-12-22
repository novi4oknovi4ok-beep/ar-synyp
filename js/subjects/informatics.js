// ИНФОРМАТИКА: қалқып тұратын терезеден тақырып таңдалады, әр тақырыптың өз моделі мен тапсырмалары бар
import { THREE, makeHoloButton, FONT, clamp } from '../lib.js';
import { makeBoard, faceCamera, fitScale } from './info/ui.js';
import { createTasks, solvedCount } from './info/tasks.js';
import logic from './info/logic.js';
import sorting from './info/sorting.js';
import network from './info/network.js';
import computer from './info/computer.js';

const TOPICS = [logic, sorting, network, computer];
const WIN_W = 0.64, WIN_H = 0.58;

function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry && !o.isSprite) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { const map = m.map || (m.uniforms && m.uniforms.map && m.uniforms.map.value); if (map) map.dispose(); m.dispose(); }
  });
}

export default {
  id: 'info', name: 'Информатика', icon: '💻', tagline: '4 тақырып', color: 0x33e1ff,
  hint: 'Қалқып тұрған терезеден тақырыпты таңдаңыз',
  create(ctx) {
    const { stage, camera } = ctx;
    let win = null, cur = null;

    function closeTopic() {
      if (!cur) return;
      cur.alive = false; stage.remove(cur.root); disposeTree(cur.root); cur = null; ctx.hideInfo();
    }
    function closeWindow() { if (win) { stage.remove(win); disposeTree(win); win = null; } }

    function openWindow() {
      closeTopic(); closeWindow();
      ctx.setTopic(null); ctx.setSubMenu([]);
      win = new THREE.Group(); stage.add(win);
      const bg = makeBoard(WIN_W, WIN_H, { color: 0x33e1ff }); bg.renderOrder = 1; win.add(bg);
      bg.userData.redraw((x, W) => {
        x.textAlign = 'center'; x.font = `700 54px ${FONT}`; x.fillText('📚 Тақырыпты таңдаңыз', W / 2, 34);
        x.font = `32px ${FONT}`; x.fillStyle = '#a9e8f8'; x.fillText('Шымшыңыз немесе экранды түртіңіз', W / 2, 104);
      });
      TOPICS.forEach((t, i) => {
        const done = solvedCount(t.id, t.taskCount);
        const b = makeHoloButton({ icon: t.icon, label: t.name, sub: `${done === t.taskCount ? '✅' : '🧠'} ${done}/${t.taskCount} тапсырма`, w: 0.29, h: 0.215, color: t.color, onPress: () => openTopic(t) });
        b.position.set((i % 2 ? 1 : -1) * 0.151, i < 2 ? 0.062 : -0.165, 0.012); b.renderOrder = 2; win.add(b);
      });
      placeWindow(0);
    }
    function placeWindow(t) {
      const s = clamp(fitScale(stage, camera, WIN_W, WIN_H, 0.9, 0.55), 0.7, 2.4);
      const eye = stage.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
      win.scale.setScalar(s); win.position.set(0, Math.max(0.3, eye.y - 0.25) + Math.sin(t * 1.3) * 0.012, 0.1);
      faceCamera(win, camera);
    }

    function openTopic(topic) {
      closeTopic(); closeWindow(); ctx.sfx.whoosh();
      stage.parent.rotation.y = 0; stage.rotation.x = 0;
      const root = new THREE.Group(); stage.add(root);
      const model = new THREE.Group(); root.add(model);
      const me = cur = { topic, root, alive: true };
      if (topic.width) model.scale.setScalar(clamp(fitScale(stage, camera, topic.width, 1, 0.86, 1), 0.9, 1.6));
      ctx.setTopic(topic);
      const run = { active: false, notify() {}, pick() { return false; } };
      const menu = (items) => ctx.setSubMenu([...items,
        { icon: '🧠', label: 'Тапсырма', color: 0xffd24d, onPress: () => me.tasks.start() },
        { icon: '📚', label: 'Тақырыптар', color: 0x9a7bff, onPress: openWindow }]);
      const tctx = {
        ...ctx, stage: model, setSubMenu: menu,
        // терезе ауысқанда ескі тақырыптың анимациялары тоқтайды
        tweens: { add: (d, fn, done) => ctx.tweens.add(d, (e, k) => me.alive && fn(e, k), () => me.alive && done && done()) },
        tasks: { get active() { return me.tasks ? me.tasks.active : run.active; }, notify: () => me.tasks && me.tasks.notify(), pick: (k) => !!me.tasks && me.tasks.pick(k) },
      };
      me.inst = topic.create(tctx);
      me.tasks = createTasks({ ...ctx, stage: root }, {
        topicId: topic.id, tasks: me.inst.tasks, color: topic.color, onTopics: openWindow, onExit: () => me.inst.reset(),
        top: () => (me.inst.top ? me.inst.top() : topic.top) * model.scale.y,
      });
      me.inst.reset();
      ctx.toast(topic.hint);
    }

    // ?topic=logic|sort|net|pc — тақырыпты бірден ашу
    const want = TOPICS.find((t) => t.id === new URLSearchParams(location.search).get('topic'));
    if (want) openTopic(want); else openWindow();

    return {
      update(dt, t) {
        if (win) placeWindow(t);
        if (cur) { cur.inst.update && cur.inst.update(dt, t); cur.tasks.update(); }
        ctx.particles.update(dt); ctx.soft.update(dt);
      },
      dispose() { closeTopic(); closeWindow(); },
      // автоматты тексеруге арналған
      openTopic: (id) => openTopic(TOPICS.find((t) => t.id === id)), openWindow, current: () => cur,
    };
  },
};
