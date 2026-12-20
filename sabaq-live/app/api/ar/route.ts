import {auth,one,db} from '../../../lib/sabaq';
import {arKey,arSubject} from '../../../lib/lesson-ar';
const json=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

async function readLesson(u:any,lessonId:string){
 const l=await one("SELECT id,teacher_id,class_name,run_id,status FROM lessons WHERE id=? AND status<>'deleted'",lessonId);
 if(!l)return null;
 if(u.role==='admin'||u.role==='director')return l;
 if(u.role==='teacher')return l.teacher_id===u.id?l:null;
 if(u.guest_lesson)return u.guest_lesson===l.id&&u.guest_run===l.run_id?l:null;
 return u.class_name===l.class_name?l:null;
}

export async function GET(req:Request){try{
 const u=await auth(req);if(!u)return json({error:'Кіру қажет'},401);
 const lessonId=new URL(req.url).searchParams.get('lesson')||'';
 const l=await readLesson(u,lessonId);if(!l)return json({error:'Рұқсат жоқ'},403);
 const row=l.status==='running'?await one('SELECT value FROM app_settings WHERE key=?',arKey(l.id)):null;
 const ar=row?JSON.parse(row.value):null;
 return json({ar:ar&&ar.runId===l.run_id?ar:null,runId:l.run_id,serverTime:Date.now()});
}catch(e){return json({error:e instanceof Error?e.message:'Қате'},500);}}

export async function POST(req:Request){try{
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Рұқсат жоқ'},403);
 const u=await auth(req);if(!u||!['teacher','admin'].includes(u.role))return json({error:'Мұғалім рұқсаты қажет'},403);
 const b=await req.json() as any;
 const l=await readLesson(u,String(b.lessonId||''));if(!l)return json({error:'Бұл сабақты басқаруға рұқсат жоқ'},403);
 if(l.status!=='running')return json({error:'Алдымен Live сабақты бастаңыз'},400);
 if(b.subject===null){await db().prepare('DELETE FROM app_settings WHERE key=?').bind(arKey(l.id)).run();return json({ok:true,ar:null});}
 const s=arSubject(b.subject);if(!s)return json({error:'AR пәні табылмады'},400);
 const ar={subject:s.id,runId:l.run_id,updated:Date.now()};
 await db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(arKey(l.id),JSON.stringify(ar)).run();
 return json({ok:true,ar});
}catch(e){return json({error:e instanceof Error?e.message:'Қате'},500);}}
