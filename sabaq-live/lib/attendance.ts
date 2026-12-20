import {all,one,db,id} from './sabaq';
export async function readAttendance(lesson:any){
 if(!lesson?.run_id)return {runId:lesson?.run_id||null,byUser:{}};
 const marks=await all('SELECT rowid AS sequence,id,user_id,status,created,teacher_id FROM attendance_changes WHERE rowid IN (SELECT MAX(rowid) FROM attendance_changes WHERE run_id=? GROUP BY user_id)',lesson.run_id);
 return {runId:lesson.run_id,byUser:Object.fromEntries(marks.map(m=>[m.user_id,m]))};
}
export async function markPupilAttendance(teacher:any,lesson:any,body:any){
 if(lesson.status!=='running'||!lesson.run_id)throw new Error('Қатысуды белгілеу үшін Live сабақты бастаңыз');
 if(body.runId!==lesson.run_id)throw new Error('Сабақ жаңарды. Оқушылар тізімін қайта ашыңыз');
 if(!['present','excused','unexcused','sick','clear'].includes(body.status)||typeof body.operationId!=='string'||!/^[a-zA-Z0-9_-]{10,80}$/.test(body.operationId)||typeof body.userId!=='string')throw new Error('Қатысу белгісі қате');
 const pupil=await one("SELECT id FROM users WHERE id=? AND role='student' AND (class_name=? OR EXISTS(SELECT 1 FROM attendance WHERE user_id=users.id AND run_id=?))",body.userId,lesson.class_name,lesson.run_id);if(!pupil)throw new Error('Оқушы осы сыныпқа тиесілі емес');
 await db().prepare("INSERT OR IGNORE INTO attendance_changes (id,operation_id,lesson_id,run_id,user_id,teacher_id,status,created) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM lessons WHERE id=? AND run_id=? AND status='running')").bind(id(),body.operationId,lesson.id,lesson.run_id,pupil.id,teacher.id,body.status,Date.now(),lesson.id,lesson.run_id).run();
 const event=await one('SELECT * FROM attendance_changes WHERE run_id=? AND operation_id=?',lesson.run_id,body.operationId);if(!event)throw new Error('Сабақ аяқталды');if(event.user_id!==pupil.id||event.teacher_id!==teacher.id||event.status!==body.status)throw new Error('Сұраныс басқа белгіге тиесілі');
 return {ok:true,attendanceSummary:await readAttendance(lesson)};
}
