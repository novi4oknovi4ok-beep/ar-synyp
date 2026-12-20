import { auth, one, db } from '../../../lib/sabaq';
import { rosterPrefix } from '../../../lib/live-roster';
import { blankHelp, finishHelp, helpCommand, type HelpState } from '../../../lib/slide-help';

const json = (data: any, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
async function handle(req: Request, write: boolean) {
  try {
    const user = await auth(req);
    if (!user) return json({ error: 'Сайтқа қайта кіріңіз.' }, 401);
    const url = new URL(req.url), teacher = ['teacher', 'admin'].includes(user.role);
    if (write && (req.headers.get('origin') !== url.origin || req.headers.get('sec-fetch-site') === 'cross-site')) return json({ error: 'Рұқсат жоқ.' }, 403);
    if (write && Number(req.headers.get('content-length') || 0) > 4000) return json({ error: 'Сұрау тым үлкен.' }, 413);
    const body: any = write ? await req.json() : null;
    if (write && JSON.stringify(body).length > 4000) return json({ error: 'Сұрау тым үлкен.' }, 413);
    if (write && !teacher && !['ask', 'respond'].includes(body.action)) return json({ error: 'Мұғалім рұқсаты қажет.' }, 403);
    const lesson = await one("SELECT id,teacher_id,class_name,content,slide,task,status,run_id,updated,EXISTS(SELECT 1 FROM app_settings WHERE key='lesson-media:'||lessons.id) AS hasMedia FROM lessons WHERE id=? AND status<>'deleted'", url.searchParams.get('lesson'));
    if (!lesson) return json({ error: 'Сабақ табылмады.' }, 404);
    const allowed = teacher ? user.role === 'admin' || lesson.teacher_id === user.id : user.role === 'student' && user.class_name === lesson.class_name && (!user.guest_run || user.guest_run === lesson.run_id);
    if (!allowed) return json({ error: 'Рұқсат жоқ.' }, 403);
    if (lesson.status !== 'running' || !lesson.run_id || url.searchParams.get('run') !== lesson.run_id) return json({ ended: true, runId: lesson.run_id, serverTime: Date.now() }, write ? 409 : 200);
    if (!teacher && await one('SELECT 1 FROM app_settings WHERE key=?', rosterPrefix(lesson.run_id) + user.id)) return json({ error: 'Сабаққа QR арқылы қайта қосылыңыз.' }, 403);
    if (write && (body.runId !== lesson.run_id || typeof body.op !== 'string' || !/^[a-z0-9-]{20,80}$/i.test(body.op))) return json({ error: 'Сабақ немесе әрекет жаңарды.' }, 409);
    lesson.content = JSON.parse(lesson.content);
    let actor = { id: user.id, name: user.name, teacher };
    if (write && body.action === 'ask' && teacher) {
      const pupil = await one("SELECT u.id,u.name FROM users u JOIN attendance a ON a.user_id=u.id WHERE u.id=? AND u.role='student' AND u.class_name=? AND a.lesson_id=? AND a.run_id=? AND NOT EXISTS(SELECT 1 FROM app_settings h WHERE h.key=?||u.id)", body.pupilId, lesson.class_name, lesson.id, lesson.run_id, rosterPrefix(lesson.run_id));
      if (!pupil) return json({ error: 'Сабаққа қосылған оқушыны таңдаңыз.' }, 400);
      actor = { id: pupil.id, name: pupil.name, teacher: true };
    }
    if (write && body.action === 'ask' && !teacher) {
      const present = await one('SELECT 1 FROM attendance WHERE lesson_id=? AND run_id=? AND user_id=?', lesson.id, lesson.run_id, user.id);
      if (!present) return json({ error: 'Алдымен сабаққа қосылыңыз.' }, 403);
    }
    const key = 'slide-help:' + lesson.id + ':' + lesson.run_id;
    for (let attempt = 0; attempt < 10; attempt++) {
      const row = await one('SELECT value FROM app_settings WHERE key=?', key);
      const state: HelpState = row ? JSON.parse(row.value) : blankHelp();
      const now = Date.now();
      // A new teaching action restores the normal board and leaves replies pending.
      let changed = !!state.focus && (state.focus.teacherSlide !== lesson.slide || lesson.task >= 0 || !!lesson.hasMedia) && finishHelp(state, now);
      if (write && !state.ops.includes(body.op)) {
        if (body.action === 'respond' && !teacher) {
          const r = state.requests.find(r => r.id === body.requestId);
          if (r && r.userId !== user.id) return json({ error: 'Рұқсат жоқ.' }, 403);
        }
        helpCommand(state, body, actor, lesson, now);
        state.ops = [...state.ops.slice(-127), body.op];
        changed = true;
      }
      if (changed) {
        state.revision++;
        const value = JSON.stringify(state), guard = " EXISTS(SELECT 1 FROM lessons WHERE id=? AND run_id=? AND status='running' AND updated=?)";
        const result = row
          ? await db().prepare('UPDATE app_settings SET value=? WHERE key=? AND value=? AND' + guard).bind(value, key, row.value, lesson.id, lesson.run_id, lesson.updated).run()
          : await db().prepare('INSERT OR IGNORE INTO app_settings(key,value) SELECT ?,? WHERE' + guard).bind(key, value, lesson.id, lesson.run_id, lesson.updated).run();
        if (!result.meta.changes) {
          const current = await one('SELECT updated FROM lessons WHERE id=? AND run_id=? AND status=?', lesson.id, lesson.run_id, 'running');
          if (!current || current.updated !== lesson.updated) return json({ error: 'Сабақ жаңарды. Қайта көріңіз.' }, 409);
          continue;
        }
      }
      const requests = teacher ? state.requests : state.requests.filter(r => r.userId === user.id).map(({ name, userId, ...r }) => r);
      const focus = state.focus ? { ...state.focus, requestIds: teacher ? state.focus.requestIds : state.focus.requestIds.filter(id => state.requests.some(r => r.id === id && r.userId === user.id)) } : null;
      return json({ runId: lesson.run_id, revision: state.revision, requests, focus, pointer: { id: lesson.id, run_id: lesson.run_id, slide: lesson.slide, task: lesson.task, status: lesson.status, updated: lesson.updated }, serverTime: Date.now() });
    }
    return json({ error: 'Кезек жаңарды. Қайта көріңіз.' }, 409);
  } catch (error) { return json({ error: error instanceof Error ? error.message : 'Әрекет орындалмады.' }, 400); }
}
export const GET = (req: Request) => handle(req, false);
export const POST = (req: Request) => handle(req, true);
