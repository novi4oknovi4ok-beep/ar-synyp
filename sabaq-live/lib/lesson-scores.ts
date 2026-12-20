import {one,db,id} from './sabaq';
import {clampScore,SCORE_LIMIT} from './score-values';
export async function readLessonScores(lesson:any,userId?:string){
 const empty={scoreSummary:{runId:lesson?.run_id||null,max:SCORE_LIMIT,bonusByUser:{},totalsByUser:{},revisionsByUser:{}},scoreEvents:[] as any[]};if(!lesson?.run_id)return empty;
 const filter=userId?' AND user_id=?':'',args=[lesson.run_id,...(userId?[userId]:[])];
 const results=await db().batch([
  db().prepare('SELECT user_id,SUM(score) AS amount FROM answers WHERE run_id=?'+filter+' GROUP BY user_id').bind(...args),
  db().prepare('SELECT user_id,SUM(adjustment) AS amount,COUNT(*) AS revision FROM score_adjustments WHERE run_id=?'+filter+' GROUP BY user_id').bind(...args),
  db().prepare('SELECT rowid AS sequence,id,run_id,user_id,delta,score_before,score_after,created FROM score_adjustments WHERE run_id=?'+filter+' ORDER BY created DESC,rowid DESC LIMIT '+(userId?'12':'60')).bind(...args)
 ]);
 const [earned,manual,events]=results.map(r=>r.results as any[]);
 const base=Object.fromEntries(earned.map(r=>[r.user_id,clampScore(r.amount)])),bonusByUser=Object.fromEntries(manual.map(r=>[r.user_id,Number(r.amount)||0]));
 const revisionsByUser=Object.fromEntries(manual.map(r=>[r.user_id,Number(r.revision)||0]));
 const totalsByUser=Object.fromEntries([...new Set([...Object.keys(base),...Object.keys(bonusByUser)])].map(uid=>[uid,clampScore((base[uid]||0)+(bonusByUser[uid]||0))]));
 return {scoreSummary:{runId:lesson.run_id,max:SCORE_LIMIT,bonusByUser,totalsByUser,revisionsByUser},scoreEvents:events};
}
export async function adjustLessonScore(teacher:any,lesson:any,body:any){
 if(lesson.status!=='running'||!lesson.run_id)throw new Error('Баллды өзгерту үшін Live сабақты бастаңыз');
 if(body.runId!==lesson.run_id)throw new Error('Сабақ жаңарды. Оқушылар панелін қайта ашыңыз');
 if(![1,-1].includes(body.delta)||typeof body.userId!=='string'||typeof body.operationId!=='string'||!/^[a-zA-Z0-9_-]{10,80}$/.test(body.operationId))throw new Error('Балл өзгерту сұранысы қате');
 const target=await one("SELECT u.id FROM users u WHERE u.id=? AND u.role='student' AND ((u.class_name=?) OR EXISTS(SELECT 1 FROM attendance a WHERE a.user_id=u.id AND a.run_id=?))",body.userId,lesson.class_name,lesson.run_id);
 if(!target)throw new Error('Оқушы осы сыныпқа немесе Live сабаққа тиесілі емес');
 const sql=`INSERT OR IGNORE INTO score_adjustments (id,operation_id,lesson_id,run_id,user_id,teacher_id,delta,adjustment,score_before,score_after,created)
 SELECT ?,?,?,?,?,?,?, MIN(10,MAX(0,raw))+?-raw, MIN(10,MAX(0,raw)),MIN(10,MAX(0,raw))+?,?
 FROM (SELECT MIN(10,MAX(0,COALESCE((SELECT SUM(score) FROM answers WHERE run_id=? AND user_id=?),0)))+COALESCE((SELECT SUM(adjustment) FROM score_adjustments WHERE run_id=? AND user_id=?),0) AS raw)
 WHERE MIN(10,MAX(0,raw))+? BETWEEN 0 AND 10 AND EXISTS(SELECT 1 FROM lessons WHERE id=? AND run_id=? AND status='running')`;
 const result=await db().prepare(sql).bind(id(),body.operationId,lesson.id,lesson.run_id,target.id,teacher.id,body.delta,body.delta,body.delta,Date.now(),lesson.run_id,target.id,lesson.run_id,target.id,body.delta,lesson.id,lesson.run_id).run();
 const event=await one('SELECT * FROM score_adjustments WHERE run_id=? AND operation_id=?',lesson.run_id,body.operationId);
 if(!event)throw new Error('Жалпы балл 0–10 аралығында болуы керек немесе сабақ аяқталды');
 if(event.user_id!==target.id||event.teacher_id!==teacher.id||event.delta!==body.delta)throw new Error('Бұл сұраныс басқа балл өзгерту әрекетіне тиесілі');
 return {ok:true,skipped:!result.meta.changes,event,...await readLessonScores(lesson)};
}
