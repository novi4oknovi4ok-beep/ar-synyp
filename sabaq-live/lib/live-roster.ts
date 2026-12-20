import {db} from './sabaq';

// Hide roster entries for this live run without modifying grades or enrollment.
export const rosterPrefix=(run:string)=>'roster-hidden:'+run+':';
export async function changeLiveRoster(lesson:any,body:any){
 if(lesson.status!=='running'||!lesson.run_id||body.runId!==lesson.run_id)throw new Error('Live сабақ жаңарды. Қайта ашыңыз.');
 const prefix=rosterPrefix(lesson.run_id);
 const current="EXISTS (SELECT 1 FROM lessons WHERE id=? AND run_id=? AND status='running')";
 if(body.action==='rosterRestore'){
  await db().prepare('DELETE FROM app_settings WHERE key>=? AND key<? AND '+current).bind(prefix,prefix+'~',lesson.id,lesson.run_id).run();
  return {ok:true};
 }
 const single=body.action==='rosterRemove';
 if(single&&(typeof body.userId!=='string'||!body.userId||body.userId.length>100))throw new Error('Оқушы табылмады');
 await db().prepare("INSERT OR IGNORE INTO app_settings (key,value) SELECT ?||u.id,'1' FROM users u WHERE u.role='student' AND (u.class_name=? OR EXISTS (SELECT 1 FROM attendance a WHERE a.run_id=? AND a.user_id=u.id)) AND "+current+(single?' AND u.id=?':''))
 .bind(prefix,lesson.class_name,lesson.run_id,lesson.id,lesson.run_id,...(single?[body.userId]:[])).run();
 return {ok:true};
}
export async function rejoinLiveRoster(lesson:any,userId:string){
 await db().prepare('DELETE FROM app_settings WHERE key=? AND EXISTS (SELECT 1 FROM lessons WHERE id=? AND run_id=? AND status=\'running\')').bind(rosterPrefix(lesson.run_id)+userId,lesson.id,lesson.run_id).run();
}
