import {db,state,publicUser,nowKz} from './sabaq';
import {attendanceFor} from './attendance-values';
export async function directorDashboard(user:any,requested?:string){
 if(user.role!=='director')throw new Error('Директор рұқсаты қажет');
 const result=await db().batch([
 db().prepare("SELECT l.id,l.class_name,l.topic,l.subject,l.teacher_id,l.status,l.run_id,l.updated,u.name AS teacher FROM lessons l JOIN users u ON u.id=l.teacher_id WHERE l.status<>'deleted' ORDER BY l.updated DESC"),
 db().prepare("SELECT id,name,class_name FROM users WHERE role='student' AND class_name IS NOT NULL"),
 db().prepare("SELECT a.user_id,a.run_id,a.joined,a.seen FROM attendance a JOIN lessons l ON l.run_id=a.run_id WHERE l.status='running'"),
 db().prepare("SELECT c.rowid AS sequence,c.* FROM attendance_changes c WHERE c.rowid IN (SELECT MAX(m.rowid) FROM attendance_changes m JOIN lessons l ON l.run_id=m.run_id WHERE l.status='running' GROUP BY m.run_id,m.user_id)"),
 db().prepare("SELECT a.run_id,a.user_id,SUM(a.score) AS earned,COUNT(a.score) AS graded,COUNT(*) AS responses,SUM(CASE WHEN a.score IS NULL THEN 1 ELSE 0 END) AS pending FROM answers a JOIN lessons l ON l.run_id=a.run_id WHERE l.status='running' GROUP BY a.run_id,a.user_id"),
 db().prepare("SELECT a.run_id,a.user_id,SUM(a.adjustment) AS bonus FROM score_adjustments a JOIN lessons l ON l.run_id=a.run_id WHERE l.status='running' GROUP BY a.run_id,a.user_id"),
 db().prepare("SELECT c.rowid AS sequence,c.*,u.name,l.class_name,l.topic FROM attendance_changes c JOIN users u ON u.id=c.user_id JOIN lessons l ON l.id=c.lesson_id WHERE c.created>=? ORDER BY c.rowid DESC LIMIT 100").bind(Date.now()-86400000),
 db().prepare("SELECT s.* FROM schedules s JOIN lessons l ON l.id=s.lesson_id WHERE l.status<>'deleted'")]);
 const [lessons,pupils,attendance,marks,earned,bonuses,events,schedules]=result.map(r=>r.results as any[]),clock=nowKz();
 const classes=[...new Set([...pupils.map(p=>p.class_name),...lessons.map(l=>l.class_name)])].sort((a,b)=>a.localeCompare(b,'kk')).map(name=>{
  const running=lessons.find(l=>l.class_name===name&&l.status==='running'),slot=schedules.find(s=>s.weekday===clock.weekday&&s.start<=clock.time&&s.end>clock.time&&lessons.some(l=>l.id===s.lesson_id&&l.class_name===name)),scheduled=lessons.find(l=>l.id===slot?.lesson_id),lesson=running||scheduled;
  const roster=pupils.filter(p=>p.class_name===name),counts:any={present:0,excused:0,unexcused:0,sick:0,unknown:0},summary={byUser:Object.fromEntries(marks.filter(m=>m.run_id===running?.run_id).map(m=>[m.user_id,m]))};
  let online=0,totalScore=0,assessed=0,responses=0,pending=0;
  for(const p of roster){const a=attendance.find(a=>a.run_id===running?.run_id&&a.user_id===p.id);if(running)counts[attendanceFor({...p,joined:a?.joined},summary)]++;if(a?.seen>Date.now()-15000)online++;const e=earned.find(e=>e.run_id===running?.run_id&&e.user_id===p.id),b=bonuses.find(b=>b.run_id===running?.run_id&&b.user_id===p.id);if(Number(e?.graded)>0||b){assessed++;totalScore+=Math.min(10,Math.max(0,Math.min(10,Number(e?.earned)||0)+(Number(b?.bonus)||0)));}responses+=Number(e?.responses)||0;pending+=Number(e?.pending)||0;}
  return {name,total:roster.length,counts,online,assessed,responses,pending,average:assessed?Math.round(totalScore/assessed*10)/10:null,attendanceRate:running&&roster.length?Math.round(counts.present/roster.length*100):null,live:!!running,notStarted:!!scheduled&&!running&&scheduled.status==='ready',lessonId:lesson?.id||lessons.find(l=>l.class_name===name)?.id,runId:running?.run_id||null,topic:lesson?.topic,subject:lesson?.subject,teacher:lesson?.teacher,period:slot?.period};
 });
 const active=classes.filter(c=>c.live),totals=active.reduce((s:any,c)=>{for(const key of Object.keys(s.counts))s.counts[key]+=c.counts[key];s.expected+=c.total;s.online+=c.online;s.assessed+=c.assessed;s.scoreTotal+=(c.average||0)*c.assessed;s.responses+=c.responses;s.pending+=c.pending;return s;},{counts:{present:0,excused:0,unexcused:0,sick:0,unknown:0},expected:0,online:0,assessed:0,scoreTotal:0,responses:0,pending:0});
 const alerts=marks.filter(m=>m.status==='unexcused').map(m=>{const lesson=lessons.find(l=>l.run_id===m.run_id),p=pupils.find(p=>p.id===m.user_id);return {id:m.id,sequence:m.sequence,created:m.created,lessonId:m.lesson_id,className:lesson?.class_name,name:p?.name||'Оқушы',topic:lesson?.topic};}).sort((a,b)=>b.sequence-a.sequence);
 const timeline=events.map(e=>{const latest=marks.find(m=>m.run_id===e.run_id&&m.user_id===e.user_id);return {...e,current:latest?.id===e.id,active:latest?.id===e.id&&e.status==='unexcused'};});
 const base=requested?await state(user,requested):{user:publicUser(user),lesson:null,lessons:lessons.map(l=>({id:l.id,topic:l.topic,className:l.class_name,status:l.status})),pupils:[],answers:[],schedules};
 return {...base,school:{classes,alerts,timeline,totals,liveLessons:active.length,totalClasses:classes.length,totalPupils:pupils.length,notStarted:classes.filter(c=>c.notStarted).length},serverTime:Date.now()};
}
