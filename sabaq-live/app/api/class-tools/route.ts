import {rosterPrefix} from '../../../lib/live-roster';
import {readPosters} from '../../../lib/team-poster';
import {auth,db,all,one} from '../../../lib/sabaq';
import {blankTools,addLate,command,remaining,type ClassTools} from '../../../lib/class-tools';
const json=(value:any,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
async function handle(req:Request,write:boolean){
 try{
 const u=await auth(req);if(!u)return json({error:'Кіру қажет'},401);
 const url=new URL(req.url),teacher=['teacher','admin'].includes(u.role);
 if(write&&(!teacher||req.headers.get('origin')!==url.origin))return json({error:'Рұқсат жоқ'},403);
 const b=write?await req.json() as any:null;
 const l=await one("SELECT id,run_id,teacher_id,class_name,task FROM lessons WHERE id=? AND status='running'",url.searchParams.get('lesson'));
 if(!l||!l.run_id)return json({state:null,serverTime:Date.now()},write?409:200);
 if(!(teacher?(u.role==='admin'||u.id===l.teacher_id):(u.role==='student'&&u.class_name===l.class_name&&(!u.guest_run||u.guest_run===l.run_id))))return json({error:'Рұқсат жоқ'},403);
 if(write&&(b.runId!==l.run_id||typeof b.op!=='string'||!/^[a-z0-9-]{20,80}$/i.test(b.op)))return json({error:'Сабақ немесе әрекет жаңарды'},409);
 const key='class-tools:'+l.id+':'+l.run_id;
 for(let i=0;i<10;i++){
 const row=await one('SELECT value FROM app_settings WHERE key=?',key),s:ClassTools=row?JSON.parse(row.value):blankTools();
 const pupils=(teacher||s.teams.length)?await all("SELECT DISTINCT u.id,u.name FROM attendance a JOIN users u ON u.id=a.user_id WHERE a.lesson_id=? AND a.run_id=? AND u.role='student' AND u.class_name=? AND NOT EXISTS (SELECT 1 FROM app_settings h WHERE h.key=?||u.id) ORDER BY u.id",l.id,l.run_id,l.class_name,rosterPrefix(l.run_id)):[];
 const now=Date.now();let changed=addLate(s,pupils);
 if(s.timer?.status==='running'&&!remaining(s.timer,now)){s.timer.status='finished';s.timer.remainingMs=0;s.timer.updatedAt=now;s.timer.revision=s.revision+1;changed=true;}
 if(write&&!s.ops.includes(b.op)){
 if(b.action==='draw'&&b.revision!==s.revision)return json({error:'Құрам жаңарды. Қайта көріңіз.'},409);
 if(b.action==='python'&&b.visible&&l.task>=0)return json({error:'Алдымен ағымдағы тапсырманы жабыңыз'},409);command(s,b,pupils,l.id,now);s.ops=[...s.ops.slice(-127),b.op];changed=true;}
 if(changed){s.revision++;const value=JSON.stringify(s);const check=" EXISTS (SELECT 1 FROM lessons WHERE id=? AND run_id=? AND status='running')";
 const result=row?await db().prepare('UPDATE app_settings SET value=? WHERE key=? AND value=? AND'+check).bind(value,key,row.value,l.id,l.run_id).run():await db().prepare('INSERT OR IGNORE INTO app_settings(key,value) SELECT ?,? WHERE'+check).bind(key,value,l.id,l.run_id).run();
 if(!result.meta.changes)continue;}
 const {ops,...visible}=s;
 const posters=await readPosters(l.id,l.run_id,s.draw);
 if(!teacher){const group=s.teams.findIndex(t=>t.members.some(p=>p.id===u.id));return json({runId:l.run_id,serverTime:Date.now(),group,pythonOpen:!!s.pythonOpen,draw:s.draw,leader:group>=0&&s.teams[group].members[0]?.id===u.id,poster:posters[group],members:group<0?[]:s.teams[group].members.map(p=>p.name)});}
 return json({runId:l.run_id,serverTime:Date.now(),state:visible,pupils,posters});
 }
 return json({error:'Күй жаңарды. Қайта көріңіз.'},409);
 }catch(e){return json({error:e instanceof Error?e.message:'Әрекет орындалмады'},400);}
}
export const GET=(req:Request)=>handle(req,false);
export const POST=(req:Request)=>handle(req,true);
