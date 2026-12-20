import {teacherRegistration} from '../../../lib/teacher-registration';
import {changeLiveRoster} from '../../../lib/live-roster';
import {firstProgramId} from '../../../lib/first-program';
import {directorDashboard} from '../../../lib/director-dashboard';
import {readAttendance,markPupilAttendance} from '../../../lib/attendance';
import {readLessonScores,adjustLessonScore} from '../../../lib/lesson-scores';
import {scheduleAnswerGrading,resumeAnswerGrading} from '../../../lib/answer-grading';
import {lessonQrDisplay} from '../../../lib/lesson-qr-display';
import {feedbackOutputSchema,lessonOutputSchema} from '../../../lib/ai-output-schema';
import {finalizeGeneratedFeedback,acceptGeneratedFeedback,feedbackPrompt,feedbackSource,feedbackReady,sealFeedback,feedbackCandidates} from '../../../lib/prepared-feedback';
import {reserveFeedback} from '../../../lib/feedback-selection';
import {validateVideos,videoCommand,mediaPosition} from '../../../lib/lesson-media';
import {getRequestExecutionContext} from 'vinext/shims/request-context';
import {flatTasks,lessonTaskFormats,groupImportedTasks,taskLaunchSeconds} from '../../../lib/task-organizer';
import {formatIssues,structuredAnswer,gradeFormat,taskScoringPolicy,pythonAnswer} from '../../../lib/task-formats';
import {exactReferenceGrade,normalizeAnswer,gradingText,gradingContext} from '../../../lib/fast-grading';
import {lessonLanguagePolicy} from '../../../lib/lesson-language';
import {wordImportPrompt,reviewWordResult,acceptWordSuggestions} from '../../../lib/word-ai-review';
import {deliverAIEvents,queueAIEvent} from '../../../lib/ai-events';
import {featuredTeacher} from '../../../lib/teacher-profile';
import {ai,all,auth,bootstrap,cfg,db,hash,id,one,publicUser,requireLesson,state,markAttendance,qrSessionAge,sessionCookie,studentLiveTasks} from '../../../lib/sabaq';
import {validateLessonCover} from '../../../lib/lesson-cover';
const json=(data:any,status=200,headers:any={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});
async function slidePointer(u:any,requested:string|null){
 if(!['teacher','admin'].includes(u.role))return json({error:'Мұғалім рұқсаты қажет'},403);
 const key='teacher-active-lesson:'+u.id;
 const lesson=await one("SELECT l.id,l.slide,l.task,l.deadline,l.updated,l.status,l.run_id,l.join_token,EXISTS(SELECT 1 FROM app_settings WHERE key='lesson-media:'||l.id) AS has_media FROM lessons l WHERE l.status<>'deleted'"+(u.role==='teacher'?' AND l.teacher_id=?':'')+" AND (l.id=(SELECT value FROM app_settings WHERE key=?) OR l.id=? OR l.status='running') ORDER BY CASE WHEN l.id=(SELECT value FROM app_settings WHERE key=?) THEN 0 WHEN l.id=? THEN 1 ELSE 2 END,l.updated DESC LIMIT 1",...(u.role==='teacher'?[u.id]:[]),key,requested||'',key,requested||'');
 return json({lesson,serverTime:Date.now()});
}
function checkContent(c:any){
 if(!c||!Array.isArray(c.slides)||!c.slides.length||c.slides.length>80||!Array.isArray(c.tasks)||c.tasks.length>100)throw new Error('1–80 слайд, ең көбі 100 сұрақ қажет');
 validateLessonCover(c.cover);
 if(c.slides.some((s:any)=>s.originalMissing))throw new Error('PowerPoint презентациясының PDF көрінісін қосыңыз');
 const ids=new Set();
 const groupTimes=new Map<string,number>();for(const t of c.tasks){if(t.groupSeconds!==undefined){if(!t.group?.trim()||!Number.isInteger(t.groupSeconds)||t.groupSeconds<10||t.groupSeconds>3600)throw new Error('Топ уақыты 10–3600 секунд аралығында болуы керек');if(groupTimes.has(t.group)&&groupTimes.get(t.group)!==t.groupSeconds)throw new Error('Топтың ортақ уақытын тексеріңіз');groupTimes.set(t.group,t.groupSeconds);}}for(const t of c.tasks){if(t.group&&groupTimes.has(t.group))t.groupSeconds=groupTimes.get(t.group);}
 for(const t of flatTasks(c.tasks))if(t.context!==undefined&&(typeof t.context!=='string'||t.context.length>6000))throw new Error('Ортақ мәтін 6000 таңбадан аспауы керек');
 const normalizeTasks=(tasks:any[])=>{for(const t of tasks){if(t.items)normalizeTasks(t.items);else{const issues=formatIssues(t);if(issues.length)throw new Error(issues.join(' '));if(['multiple','matching','gaps','ordering'].includes(t.format))t.answer=structuredAnswer(t);}}};normalizeTasks(c.tasks);const leaves=flatTasks(c.tasks);if(leaves.length>100)throw new Error('Ең көбі 100 жеке сұрақ');
 for(const parent of c.tasks){if(parent.items){if(!parent.id||ids.has(parent.id)||!Array.isArray(parent.items)||parent.items.length<2||parent.items.some((t:any)=>t.items||t.type!==parent.type)||parent.maxScore!==parent.items.reduce((a:number,t:any)=>a+t.maxScore,0)||(!Number.isInteger(parent.seconds)||parent.seconds<10)||parent.maxScore>100||parent.seconds>3600)throw new Error('Біріктірілген сұрақтардың форматын, уақытын және балдарын тексеріңіз');ids.add(parent.id);}}
 for(const t of [...c.tasks.filter((t:any)=>t.items),...leaves]){if(t.group!==undefined&&(typeof t.group!=='string'||t.group.length>80))throw new Error('Топ атауы 80 таңбадан аспауы керек');}
 for(const t of leaves){if(!t.id||ids.has(t.id)||!['text','choice','short'].includes(t.type)||!t.question?.trim()||t.question.length>5000||!Number.isInteger(t.seconds)||t.seconds<10||t.seconds>3600||!Number.isInteger(t.maxScore)||t.maxScore<0||t.maxScore>100)throw new Error('Тапсырманың сұрағын, уақытын және балын тексеріңіз');ids.add(t.id);if(t.type==='choice'&&(!Array.isArray(t.options)||t.options.length<2||t.options.length>8||t.options.some((o:any)=>typeof o!=='string'||!o.trim())||new Set(t.options).size!==t.options.length||!t.options.includes(t.answer)))throw new Error('Тестің дұрыс жауабын таңдаңыз');if(t.type==='short'&&!t.answer?.trim())throw new Error('Қысқа жауаптың үлгісін жазыңыз');if(t.type==='text'&&t.maxScore>0&&(!Array.isArray(t.criteria)||!t.criteria.length||t.criteria.some((x:any)=>!x.label?.trim()||!Number.isInteger(x.max)||x.max<1)||t.criteria.reduce((a:number,x:any)=>a+x.max,0)!==t.maxScore))throw new Error('Критерийлердің балдар қосындысы жалпы балға тең болуы керек');}
 for(const t of leaves){if(t.preparedFeedback){if(t.preparedFeedback.source&&t.preparedFeedback.source!==feedbackSource(t)){delete t.preparedFeedback;}else{const reviewed=t.preparedFeedback.reviewed===true;t.preparedFeedback={...sealFeedback(t,t.preparedFeedback),reviewed};}}}validateVideos(c.videos);delete c.activeTaskIds;
 if(JSON.stringify(c).length>2000000)throw new Error('Сабақ тым үлкен');return c;
}
async function slideSync(u:any,requested:string|null){
 if(!['teacher','admin'].includes(u.role))return json({error:'Мұғалім рұқсаты қажет'},403);
 const active=await one('SELECT value FROM app_settings WHERE key=?','teacher-active-lesson:'+u.id);
 const select=async(lid:string)=>one("SELECT id,slide,task,deadline,updated,status,run_id,join_token FROM lessons WHERE id=? AND status<>'deleted'"+(u.role==='teacher'?' AND teacher_id=?':''),lid,...(u.role==='teacher'?[u.id]:[]));
 let lesson=active?.value?await select(active.value):null;
 if(!lesson&&requested)lesson=await select(requested);
 if(!lesson)lesson=await one("SELECT id,slide,task,deadline,updated,status,run_id,join_token FROM lessons WHERE status='running'"+(u.role==='teacher'?' AND teacher_id=?':'')+' ORDER BY updated DESC LIMIT 1',...(u.role==='teacher'?[u.id]:[]));
 const mediaSetting=lesson?await one('SELECT value FROM app_settings WHERE key=?','lesson-media:'+lesson.id):null;
 const displaySetting=lesson?await one('SELECT value FROM app_settings WHERE key=?','lesson-display:'+lesson.id):null;
 const qrSetting=lesson?await one('SELECT value FROM app_settings WHERE key=?','lesson-qr-display:'+lesson.id):null;
 const scores=await readLessonScores(lesson);
 const rosterSetting=lesson?await one('SELECT value FROM app_settings WHERE key=?','lesson-roster-display:'+lesson.id):null;
 return json({...scores,attendanceSummary:await readAttendance(lesson),rosterDisplay:lessonQrDisplay(rosterSetting?JSON.parse(rosterSetting.value):null,lesson),qrDisplay:lessonQrDisplay(qrSetting?JSON.parse(qrSetting.value):null,lesson),displayMode:displaySetting?JSON.parse(displaySetting.value):null,media:mediaSetting?JSON.parse(mediaSetting.value):null,lesson:lesson?{run_id:lesson.run_id,task:lesson.task,deadline:lesson.deadline,id:lesson.id,slide:lesson.slide,updated:lesson.updated,status:lesson.status}:null,serverTime:Date.now()});
}
export async function GET(req:Request){try{const u=await auth(req);if(!u)return json({user:null});const params=new URL(req.url).searchParams;if(params.get('view')==='pointer')return slidePointer(u,params.get('lesson'));if(params.get('view')==='slide')return slideSync(u,params.get('lesson'));if(u.role==='director')return json(await directorDashboard(u,params.get('lesson')||undefined));await resumeAnswerGrading(u);if(params.get('view')==='scores'){const l=await one("SELECT id,teacher_id,class_name,run_id,status FROM lessons WHERE id=? AND status<>'deleted'",params.get('lesson'));if(!l||u.role!=='student'||(u.guest_lesson?(u.guest_lesson!==l.id||u.guest_run!==l.run_id):u.class_name!==l.class_name))return json({error:'Рұқсат жоқ'},403);return json({...await readLessonScores(l,u.id),runId:l.run_id,serverTime:Date.now()});}const token=req.headers.get('cookie')?.match(/sabaq_session=([^;]+)/)?.[1];const renewQr=u.role==='student'&&u.username?.startsWith('guest_')&&u.session_expires<Date.now()+qrSessionAge*500;await db().prepare('UPDATE sessions SET seen=?,expires=CASE WHEN ? THEN ? ELSE expires END WHERE id=?').bind(Date.now(),renewQr?1:0,Date.now()+qrSessionAge*1000,token).run();if(u.role!=='student'){const work=deliverAIEvents().catch(()=>{}),ctx=getRequestExecutionContext();if(ctx)ctx.waitUntil(work);else await work;}if(['teacher','admin'].includes(u.role)){const missing=await all('SELECT id FROM lessons WHERE status=? AND join_token IS NULL'+(u.role==='teacher'?' AND teacher_id=?':''),'running',...(u.role==='teacher'?[u.id]:[]));for(const l of missing)await db().prepare('UPDATE lessons SET join_token=? WHERE id=? AND join_token IS NULL').bind(id()+id(),l.id).run();}return json(await state(u,params.get('lesson')||undefined,params.get('view')==='editor'),200,renewQr?{'Set-Cookie':sessionCookie(req,token!,qrSessionAge)}:{});}catch(e){console.error(e);return json({error:'Деректерді жүктеу мүмкін болмады. Қайта көріңіз.'},503);}}
export async function POST(req:Request){try{const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Рұқсат жоқ'},403);if(req.headers.get('sec-fetch-site')==='cross-site')return json({error:'Рұқсат жоқ'},403);const b=await req.json() as any;if(JSON.stringify(b).length>2200000)return json({error:'Деректер тым үлкен'},413);if(b.action==='login'){await bootstrap();const now=Date.now();const ip=req.headers.get('cf-connecting-ip')||'local';const prefix=(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip)));const tag=[...new Uint8Array(prefix)].slice(0,10).map(x=>x.toString(16).padStart(2,'0')).join('');await db().prepare("DELETE FROM attempts WHERE created<? AND id NOT LIKE 'reg-%'").bind(now-600000).run();const n=await one('SELECT COUNT(*) AS n FROM attempts WHERE id LIKE ? AND created>?',tag+'%',now-600000);if(n.n>=20)return json({error:'Кіру әрекеттері көп. 10 минуттан кейін көріңіз.'},429);await db().prepare('INSERT INTO attempts (id,created) VALUES (?,?)').bind(tag+id(),now).run();const u=await one('SELECT * FROM users WHERE username=?',String(b.username).trim().toLowerCase());if(!u||typeof b.password!=='string'||await hash(b.password,u.salt)!==u.hash)return json({error:'Логин немесе құпиясөз қате'},401);const token=id()+id();await db().prepare('INSERT INTO sessions (id,user_id,expires,seen) VALUES (?,?,?,?)').bind(token,u.id,now+604800000,now).run();return json({user:publicUser(u)},200,{'Set-Cookie':`sabaq_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${new URL(req.url).protocol==='https:'?'; Secure':''}`});}
if(b.action==='registerTeacher'){
 await bootstrap();const now=Date.now();let registration;try{registration=teacherRegistration(b);}catch(e){return json({error:(e as Error).message},400);}const {username,name,password}=registration;
 const ip=req.headers.get('cf-connecting-ip')||'local',digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip)),tag='reg-'+Array.from(new Uint8Array(digest)).slice(0,10).map(x=>x.toString(16).padStart(2,'0')).join('');
 const count=await one('SELECT COUNT(*) AS n FROM attempts WHERE id LIKE ? AND created>?',tag+'%',now-3600000);if(count.n>=5)return json({error:'Тіркелу әрекеттері көп. Бір сағаттан кейін көріңіз.'},429);
 await db().prepare('INSERT INTO attempts (id,created) VALUES (?,?)').bind(tag+id(),now).run();
 const uid=id(),salt=id(),encrypted=await hash(password,salt);
 const result=await db().prepare("INSERT OR IGNORE INTO users (id,username,name,role,salt,hash) VALUES (?,?,?,'teacher',?,?)").bind(uid,username,name,salt,encrypted).run();
 if(!result.meta.changes)return json({error:'Бұл логин бос емес. Басқа логин таңдаңыз.'},409);
 const token=id()+id();await db().prepare('INSERT INTO sessions (id,user_id,expires,seen) VALUES (?,?,?,?)').bind(token,uid,now+604800000,now).run();
 return json({ok:true},201,{'Set-Cookie':sessionCookie(req,token,604800)});
 }
const u=await auth(req);if(!u)return json({error:'Сайтқа қайта кіріңіз'},401);
if(b.action==='createFeaturedTeacher'){
 if(u.role!=='admin')return json({error:'Әкімші рұқсаты қажет'},403);
 const t=featuredTeacher,existing=await one('SELECT * FROM users WHERE username=?',t.username);
 if(existing){if(existing.name!==t.name||existing.role!=='teacher')return json({error:'Бұл логин басқа қолданушыға тиесілі'},409);return json({user:publicUser(existing),created:false});}
 if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)return json({error:'Құпиясөз 10–128 таңбадан тұруы керек'},400);
 const uid=id(),salt=id();await db().prepare('INSERT INTO users (id,username,name,role,salt,hash) VALUES (?,?,?,?,?,?)').bind(uid,t.username,t.name,'teacher',salt,await hash(b.password,salt)).run();
 return json({user:publicUser(await one('SELECT * FROM users WHERE id=?',uid)),created:true},201);
}
if(b.action==='logout'){const t=req.headers.get('cookie')?.match(/sabaq_session=([^;]+)/)?.[1];await db().prepare('DELETE FROM sessions WHERE id=?').bind(t).run();return json({ok:true},200,{'Set-Cookie':'sabaq_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'});}
if(u.guest_lesson&&!['submit','logout'].includes(b.action))throw new Error('Оқушыға тек осы сабақ қолжетімді');
if(b.action==='submit'){
 if(u.role!=='student')throw new Error('Оқушы аккаунты қажет');const l=await one('SELECT * FROM lessons WHERE id=? AND class_name=?',b.lessonId,u.class_name);
 const c=l&&JSON.parse(l.content);if(c)c.tasks=lessonTaskFormats(l.id,c.tasks);const t=l&&l.task>=0&&(await studentLiveTasks(l,c,u.id)).find((t:any)=>t.id===b.taskId);
 if(!l||(u.guest_lesson&&(l.id!==u.guest_lesson||l.run_id!==u.guest_run))||l.status!=='running'||!t||Date.now()>l.deadline)throw new Error('Тапсырманың уақыты аяқталды');
 if(typeof b.text!=='string'||!b.text.trim()||b.text.length>(t.format==='python'?65000:10000))throw new Error('Жауапты толтырыңыз (ең көбі 10 000 таңба)');
 const python=t.format==='python',program=python?pythonAnswer(b.text):null;
 if(python&&!program)throw new Error('Код пен оның нәтижесін жіберіңіз');
 const previous=await one('SELECT id,task_id,text,score,max_score,feedback,method FROM answers WHERE run_id=? AND user_id=? AND task_id=?',l.run_id,u.id,t.id);if(previous){if(previous.score===null&&!python)await scheduleAnswerGrading(previous.id);return json({ok:true,answer:await one('SELECT id,task_id,text,score,max_score,feedback,method FROM answers WHERE id=?',previous.id)});}
 const aid=id();let score:number|null=null,method='ai-pending',feedback=gradingText(t,'pending'),reservation:any=null;
 const practice=t.maxScore===0;
 const context=t.type==='text'&&!python&&!practice?gradingContext(t):null;
 if(python){method='teacher-pending';feedback='Код сақталды. Жауапты мұғалім бағалайды.';}
 if(practice){if(t.type==='choice'&&!t.options.includes(b.text))throw new Error('Жауап нұсқасын таңдаңыз');score=0;method='practice';feedback=t.id==='first-predict'?'Дұрыс жауап: 5 және 2 + 3.':'Жауабыңыз сақталды.';}
 else if(t.type!=='text'){if(t.type==='choice'&&!t.options.includes(b.text))throw new Error('Жауап нұсқасын таңдаңыз');const structured=gradeFormat(t,b.text);score=(structured??(normalizeAnswer(b.text)===normalizeAnswer(t.answer)))?t.maxScore:0;method='auto';feedback=gradingText(t,score?'correct':'wrong',t.answer);}
 else if(!python){const exact=exactReferenceGrade(t,b.text),match=feedbackCandidates(t,b.text,!!exact);score=exact?.score??match.score;if(score!==null){reservation=await reserveFeedback(l.run_id,t.id,aid,match.candidates,t.preparedFeedback?.examples||[]);feedback=reservation?.feedback||exact?.feedback||gradingText(t,'correct');method=exact?'auto':'prepared';}}
 await db().prepare('INSERT OR IGNORE INTO answers (id,lesson_id,run_id,user_id,task_id,text,score,max_score,feedback,method,created,grading_context) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind(aid,l.id,l.run_id,u.id,t.id,program?JSON.stringify(program):b.text.trim(),score,t.maxScore,feedback,method,Date.now(),context).run();
 const row=await one('SELECT * FROM answers WHERE run_id=? AND user_id=? AND task_id=?',l.run_id,u.id,t.id);
 if(row.id!==aid&&reservation?.key)await db().prepare('DELETE FROM app_settings WHERE key=? AND value=?').bind(reservation.key,aid).run();
 if(row.score===null&&!python)await scheduleAnswerGrading(row.id);const result=await one('SELECT id,task_id,text,score,max_score,feedback,method FROM answers WHERE id=?',row.id);return json({ok:true,answer:result});
}
if(b.action==='password'){if(u.role!=='admin'&&b.userId!==u.id)throw new Error('Рұқсат жоқ');if(typeof b.password!=='string'||b.password.length<10)throw new Error('Құпиясөз кемінде 10 таңбадан тұруы керек');const uid=u.role==='admin'?b.userId:u.id,salt=id();await db().prepare('UPDATE users SET salt=?,hash=? WHERE id=?').bind(salt,await hash(b.password,salt),uid).run();await db().prepare('DELETE FROM sessions WHERE user_id=?').bind(uid).run();return json({ok:true});}
if(b.action==='schedule'){if(u.role!=='admin')throw new Error('Әкімші рұқсаты қажет');if(!Array.isArray(b.rows)||b.rows.length>100)throw new Error('Кесте қате');const stmts=[db().prepare('DELETE FROM schedules')];for(const s of b.rows){if(!Number.isInteger(s.weekday)||s.weekday<0||s.weekday>6||!Number.isInteger(s.period)||s.period<1||s.period>12||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.end)||s.start>=s.end||!await one('SELECT id FROM lessons WHERE id=? AND status<>\'deleted\'',s.lesson_id))throw new Error('Кестедегі күн, уақыт немесе сабақ қате');stmts.push(db().prepare('INSERT INTO schedules (id,lesson_id,weekday,period,start,end) VALUES (?,?,?,?,?,?)').bind(s.id||id(),s.lesson_id,s.weekday,s.period,s.start,s.end));}for(let i=0;i<b.rows.length;i++)for(let j=i+1;j<b.rows.length;j++){const a=b.rows[i],c=b.rows[j];if(a.weekday===c.weekday&&a.start<c.end&&c.start<a.end){const la=await one('SELECT * FROM lessons WHERE id=?',a.lesson_id),lc=await one('SELECT * FROM lessons WHERE id=?',c.lesson_id);if(la.teacher_id===lc.teacher_id||la.class_name===lc.class_name)throw new Error('Кестеде мұғалімнің немесе сыныптың сабақ уақыты қабаттасып тұр');}}await db().batch(stmts);return json({ok:true});}
if(!['teacher','admin'].includes(u.role))throw new Error('Мұғалім рұқсаты қажет');
if(b.action==='slide'){
 const l=await one("SELECT id,json_array_length(content,'$.slides') AS slide_count,json_extract(content,'$.cover.enabled') AS has_cover FROM lessons WHERE id=? AND status<>'deleted'"+(u.role==='teacher'?' AND teacher_id=?':''),b.lessonId,...(u.role==='teacher'?[u.id]:[]));
 if(!l)throw new Error('Бұл сабақты басқаруға рұқсат жоқ');if(!Number.isInteger(b.index)||b.index<(l.has_cover?-1:0)||b.index>=l.slide_count)throw new Error('Слайд табылмады');
 const results=await db().batch([db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-media:'+l.id),db().prepare('UPDATE lessons SET slide=?,updated=MAX(updated+1,?) WHERE id=? RETURNING id,slide,task,deadline,updated,status,run_id,join_token').bind(b.index,Date.now(),l.id),db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('teacher-active-lesson:'+u.id,l.id)]);
 return json({ok:true,lesson:results[1].results[0]});
}
if(b.action==='prepareFeedback'){
 if(b.lessonId&&(await requireLesson(u,b.lessonId)).status==='running')throw new Error('Дайындау алдында Live сабақты аяқтаңыз');
 const t=b.task;if(t?.type!=='text'||!t.question?.trim()||!t.reference?.trim()||!Array.isArray(t.criteria)||!t.criteria.length||t.criteria.some((c:any)=>!c.label?.trim()||!Number.isInteger(c.max)||c.max<1)||t.criteria.reduce((n:number,c:any)=>n+c.max,0)!==t.maxScore)throw new Error('Алдымен сұрақты, жауап үлгісін және дескриптор балдарын тексеріңіз');
 const task={id:t.id,type:t.type,question:t.question,reference:t.reference,options:t.options,answer:t.answer,criteria:t.criteria,maxScore:t.maxScore,seconds:t.seconds};
 if(JSON.stringify(task).length>30000)throw new Error('Тапсырма тым ұзын');
 if(!cfg('OPENAI_API_KEY')&&!cfg('AI_ENDPOINT')&&cfg('CHAT_ASSISTANT_ENABLED')==='true'){
 const existing=await all('SELECT * FROM assistant_requests WHERE user_id=? AND status=?',u.id,'pending');const hit=existing.find(r=>{try{const c=JSON.parse(r.context);return c.kind==='feedback-bank'&&c.source===feedbackSource(task)&&(r.lesson_id||'')===(b.lessonId||'');}catch{return false;}});if(hit)return json({requestId:hit.id});if(existing.length>=5)throw new Error('Алдыңғы AI сұраныстарының аяқталуын күтіңіз');
 const rid=id(),context={kind:'feedback-bank',task,source:feedbackSource(task)};
 const prompt=feedbackPrompt+' Тек context.task үшін банк жаса. sabaq_save_lesson арқылы content={slides:[],tasks:[{...context.task,preparedFeedback:{groups:{g1:[0–10],g2:[0–10],g3:[0–10],g4:[0–10],g5:[0–10],g6:[0–10],g7:[0–10],g8:[0–10],g9:[0–10],g10:[0–10]}}}],assistantRequestId:<request id>} қайтар. topic/subject/className кез келген қысқа мән: сервер банк нәтижесін ғана сақтайды, сабақты өзгертпейді.';
 await db().prepare('INSERT INTO assistant_requests (id,user_id,lesson_id,prompt,context,status,created) VALUES (?,?,?,?,?,?,?)').bind(rid,u.id,b.lessonId||null,prompt,JSON.stringify(context),'pending',Date.now()).run();await queueAIEvent('lesson',rid,b.lessonId||null).catch(()=>{});return json({requestId:rid});
 }
 const result=await ai([{role:'system',content:feedbackPrompt},{role:'user',content:JSON.stringify(task)}],16000,feedbackOutputSchema(task));return json({bank:finalizeGeneratedFeedback(task,result)});
}
if(b.action==='feedbackStatus'){
 const r=await one('SELECT * FROM assistant_requests WHERE id=?',b.requestId);if(!r||(u.role!=='admin'&&r.user_id!==u.id))throw new Error('Сұранысқа рұқсат жоқ');const c=JSON.parse(r.context);if(c.kind!=='feedback-bank')throw new Error('Кері байланыс сұранысы қажет');return json({status:r.status,bank:c.bank||null});
}
if(b.action==='save'&&b.content?.assistantRequestId){
 const r=await one('SELECT * FROM assistant_requests WHERE id=?',b.content.assistantRequestId);if(r){const c=JSON.parse(r.context);if(c.kind==='feedback-bank'){
 if(u.role!=='admin'&&r.user_id!==u.id)throw new Error('Сұранысқа рұқсат жоқ');if(r.status==='completed')return json({ok:true,reviewOnly:true,skipped:true});if(r.status!=='pending'||(r.lesson_id||'')!==(b.lessonId||''))throw new Error('Сұраныс сәйкес емес');
 const returned=b.content.tasks?.[0];if(b.content.tasks?.length!==1||feedbackSource(returned)!==c.source)throw new Error('AI тапсырманың түпнұсқа мәтінін, нұсқаларын немесе дескрипторларын өзгертті');
 const bank=sealFeedback(c.task,returned.preparedFeedback);await db().prepare('UPDATE assistant_requests SET context=?,status=? WHERE id=? AND status=?').bind(JSON.stringify({...c,bank}),'completed',r.id,'pending').run();return json({ok:true,reviewOnly:true});
 }}
}
if(b.action==='requestWordImport'){
 if(!cfg('OPENAI_API_KEY')&&!cfg('AI_ENDPOINT')&&cfg('CHAT_ASSISTANT_ENABLED')!=='true')throw new Error('AI өңдеуі қосылмаған');
 if(typeof b.text!=='string'||!b.text.trim()||b.text.length>150000)throw new Error('Word мәтіні 1–150 000 таңба болуы керек');
 if(b.lessonId&&(await requireLesson(u,b.lessonId)).status==='running')throw new Error('Импорт алдында Live сабақты аяқтаңыз');
 const pending=await one('SELECT COUNT(*) AS n FROM assistant_requests WHERE user_id=? AND status=?',u.id,'pending');if(pending.n>=5)throw new Error('Алдыңғы AI сұраныстарының аяқталуын күтіңіз');
 const rid=id(),context={kind:'word-import',text:b.text,fileName:String(b.fileName||'Word құжаты').slice(0,200),topic:String(b.topic||'Word тапсырмалары').slice(0,200),subject:String(b.subject||'Пән').slice(0,100),className:String(b.className||'Сынып').slice(0,40)};
 if(cfg('OPENAI_API_KEY')||cfg('AI_ENDPOINT')){
  const raw=await ai([{role:'system',content:wordImportPrompt+' Нәтижені құрал шақырмай, тек content JSON объектісі ретінде қайтар.'},{role:'user',content:JSON.stringify(context)}],32768,lessonOutputSchema(true));
  const result=reviewWordResult(raw,context.text);

  await db().prepare('INSERT INTO assistant_requests (id,user_id,lesson_id,prompt,context,status,created) VALUES (?,?,?,?,?,?,?)').bind(rid,u.id,b.lessonId||null,wordImportPrompt,JSON.stringify({...context,result}),'completed',Date.now()).run();
  return json({ok:true,requestId:rid,result});
 }
 await db().prepare('INSERT INTO assistant_requests (id,user_id,lesson_id,prompt,context,status,created) VALUES (?,?,?,?,?,?,?)').bind(rid,u.id,b.lessonId||null,wordImportPrompt,JSON.stringify(context),'pending',Date.now()).run();
 await queueAIEvent('lesson',rid,b.lessonId||null).catch(()=>{});return json({ok:true,requestId:rid});
}
if(b.action==='ackWordImport'){
 const r=await one('SELECT * FROM assistant_requests WHERE id=?',String(b.requestId));if(!r||(u.role!=='admin'&&r.user_id!==u.id))throw new Error('Сұранысқа рұқсат жоқ');const c=JSON.parse(r.context);if(c.kind!=='word-import'||r.status!=='completed')throw new Error('AI нәтижесін күтіңіз');if(c.result?.tasks.some((t:any)=>t.gradingProposed)&&b.acceptSuggestions!==true)throw new Error('AI ұсынған жауаптар мен балдарды тексеріп қабылдаңыз');const result=c.result?{...c.result,tasks:acceptWordSuggestions(c.result.tasks)}:null;await db().prepare('UPDATE assistant_requests SET context=? WHERE id=?').bind(JSON.stringify({...c,result,reviewedAt:Date.now()}),r.id).run();return json({ok:true});
}
if(b.action==='wordImportStatus'){
 const r=await one('SELECT * FROM assistant_requests WHERE id=?',String(b.requestId));if(!r||(u.role!=='admin'&&r.user_id!==u.id))return json({error:'Сұраныс табылмады'},404);const c=JSON.parse(r.context);if(c.kind!=='word-import')throw new Error('Word сұранысы қажет');return json({status:r.status,result:c.result||null,fileName:c.fileName,text:c.text});
}
if(b.action==='save'&&b.content?.assistantRequestId){
 const r=await one('SELECT * FROM assistant_requests WHERE id=?',b.content.assistantRequestId);
 if(r){const c=JSON.parse(r.context);if(c.kind==='word-import'){
  if(u.role!=='admin'&&r.user_id!==u.id)throw new Error('Сұранысқа рұқсат жоқ');
  if(r.status==='completed')return json({ok:true,requestId:r.id,reviewOnly:true,skipped:true});
  if(r.status!=='pending'||(r.lesson_id&&r.lesson_id!==b.lessonId))throw new Error('Word сұранысы сәйкес емес');
  const result=reviewWordResult(b.content,c.text);await db().prepare('UPDATE assistant_requests SET context=?,status=? WHERE id=? AND status=?').bind(JSON.stringify({...c,result}),'completed',r.id,'pending').run();return json({ok:true,requestId:r.id,reviewOnly:true,taskCount:result.tasks.length});
 }}
}
if(b.action==='requestAssistant'){if(cfg('CHAT_ASSISTANT_ENABLED')!=='true')throw new Error('Чаттағы көмекші қосылмаған');if(typeof b.prompt!=='string'||!b.prompt.trim()||b.prompt.length>6000)throw new Error('AI сұранысын жазыңыз (ең көбі 6000 таңба)');if(b.lessonId&&(await requireLesson(u,b.lessonId)).status==='running')throw new Error('AI арқылы өңдеу алдында Live сабақты аяқтаңыз');const pending=await one('SELECT COUNT(*) AS n FROM assistant_requests WHERE user_id=? AND status=?',u.id,'pending');if(pending.n>=5)throw new Error('Алдыңғы сұраныстарды осы чатта орындаңыз. Бір мезетте ең көбі 5 сұраныс.');const context=JSON.stringify(b.context||{});if(context.length>2000000)throw new Error('Сабақ материалы тым үлкен');const rid=id();await db().prepare('INSERT INTO assistant_requests (id,user_id,lesson_id,prompt,context,status,created) VALUES (?,?,?,?,?,?,?)').bind(rid,u.id,b.lessonId||null,b.prompt.trim()+' '+feedbackPrompt+' Әр жаңа text тапсырмаға preparedFeedback:{groups:{g1:[0–10],g2:[0–10],g3:[0–10],g4:[0–10],g5:[0–10],g6:[0–10],g7:[0–10],g8:[0–10],g9:[0–10],g10:[0–10]}} қос.',context,'pending',Date.now()).run();await queueAIEvent('lesson',rid,b.lessonId||null).catch(()=>{});return json({ok:true,requestId:rid});}
if(b.action==='save'){const content=checkContent(b.content);validateLessonCover(content.cover,b.lessonId);if(!b.lessonId&&content.cover?.image)throw new Error('Мұқаба суретін жүктеу алдында сабақты сақтаңыз');if(!b.lessonId&&content.videos?.length)throw new Error('Видео жүктеу алдында сабақты сақтаңыз');validateVideos(content.videos,b.lessonId);const requestId=content.assistantRequestId;if(requestId){const completed=await one('SELECT * FROM assistant_requests WHERE id=? AND status=?',requestId,'completed');if(completed&&(u.role==='admin'||completed.user_id===u.id))return json({ok:true,lessonId:completed.lesson_id,skipped:true});const request=await one('SELECT * FROM assistant_requests WHERE id=? AND status=?',requestId,'pending');if(!request||(u.role!=='admin'&&request.user_id!==u.id)||(request.lesson_id&&request.lesson_id!==b.lessonId))throw new Error('AI сұранысы осы сабаққа сәйкес емес');delete content.assistantRequestId;}if(!b.topic?.trim()||!b.subject?.trim()||!b.className?.trim())throw new Error('Тақырып, пән және сынып қажет');const lid=b.lessonId||(requestId?'ai_'+requestId:id());if(b.lessonId){const l=await requireLesson(u,lid);if(l.status==='running')throw new Error('Өңдеу алдында Live сабақты аяқтаңыз');await db().prepare('UPDATE lessons SET topic=?,subject=?,class_name=?,content=?,slide=0,task=-1,deadline=NULL,updated=MAX(updated+1,?) WHERE id=?').bind(b.topic.slice(0,200),b.subject.slice(0,100),b.className.slice(0,40),JSON.stringify(content),Date.now(),lid).run();}else{await db().prepare('INSERT INTO lessons (id,teacher_id,topic,subject,class_name,content,status,slide,task,updated) VALUES (?,?,?,?,?,?,?,0,-1,?)').bind(lid,u.role==='admin'?'teacher':u.id,b.topic.slice(0,200),b.subject.slice(0,100),b.className.slice(0,40),JSON.stringify(content),'ready',Date.now()).run();}await db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-media:'+lid).run();if(requestId)await db().prepare('UPDATE assistant_requests SET status=?,lesson_id=? WHERE id=?').bind('completed',lid,requestId).run();return json({ok:true,lessonId:lid});}
if(b.action==='generate'){const result=await ai([{role:'system',content:lessonLanguagePolicy+feedbackPrompt+taskScoringPolicy+' Бір ғана сұраныста сабақ пен әр text тапсырмаға мүмкіндігінше әртүрлі ықтимал жауап және кері байланысты бірге дайында. Әр text тапсырмаға reference және preparedFeedback:{groups:{g1:[0–10],g2:[0–10],g3:[0–10],g4:[0–10],g5:[0–10],g6:[0–10],g7:[0–10],g8:[0–10],g9:[0–10],g10:[0–10]}} қос. Мектеп сабағын жаса. JSON: {slides:[{title,body,code?}],tasks:[{id,type:"text"|"choice"|"short",question,seconds:180,maxScore:1,criteria:[{label,max}],reference?,options?,answer?}]}. 5 слайд, 3 тапсырма. text критерийлерінің қосындысы maxScore-ға тең. choice үшін options 4 нұсқа және answer дәл нұсқаға тең. Тек JSON.'},{role:'user',content:JSON.stringify({prompt:String(b.prompt).slice(0,6000),context:b.context||{}})}],32768,lessonOutputSchema());return json({content:checkContent(acceptGeneratedFeedback(result))});}
if(b.action==='generateTasks'){
 if(typeof b.prompt!=='string'||!b.prompt.trim()||b.prompt.length>6000)throw new Error('Тапсырмаға арналған промпт жазыңыз');
 const result=await ai([{role:'system',content:lessonLanguagePolicy+feedbackPrompt+taskScoringPolicy+' Тек тапсырмаларды жаса. slides:[] қайтар; жүктелген слайдтарды өзгертпе. Мұғалім сұраған санын, тілін, түрлерін және бөлімдерін сақта. Әр text сұраққа мүмкіндігінше әртүрлі кері байланыс дайында. group: бөлімнің атауы немесе бос жол. Қатар тесттерге бір топ атауын бер. Тек JSON.'},{role:'user',content:JSON.stringify({prompt:b.prompt,context:{topic:b.context?.topic,subject:b.context?.subject,className:b.context?.className}})}],32768,lessonOutputSchema(false,true));
 const content=checkContent({...acceptGeneratedFeedback(result),slides:[{title:'Тексеру',body:''}]});return json({tasks:groupImportedTasks(content.tasks)});
}
const l=await requireLesson(u,b.lessonId);
if(['rosterRemove','rosterClear','rosterRestore'].includes(b.action))return json(await changeLiveRoster(l,b));
if(b.action==='attendanceMark')return json(await markPupilAttendance(u,l,b));
if(b.action==='scoreAdjust')return json(await adjustLessonScore(u,l,b));
if(b.action==='rosterDisplay'){
 if(typeof b.visible!=='boolean'||b.visible&&l.status!=='running')throw new Error('Оқушыларды көрсету үшін Live сабақты бастаңыз');
 const saved=await one('SELECT value FROM app_settings WHERE key=?','lesson-roster-display:'+l.id),previous=saved?JSON.parse(saved.value):null;
 const rosterDisplay:any={visible:b.visible,runId:l.run_id,updated:Date.now()};
 const mediaRow=await one('SELECT value FROM app_settings WHERE key=?','lesson-media:'+l.id),media=mediaRow?JSON.parse(mediaRow.value):null;
 const statements=[];
 if(b.visible){
  statements.push(db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-qr-display:'+l.id));
  if(previous?.visible&&previous.runId===l.run_id)rosterDisplay.resumeMedia=previous.resumeMedia;
  else if(media?.playing){const paused={...media,position:mediaPosition(media),playing:false,changedAt:Date.now()};rosterDisplay.resumeMedia=paused;statements.push(db().prepare('UPDATE app_settings SET value=? WHERE key=?').bind(JSON.stringify(paused),'lesson-media:'+l.id));}
 }else if(l.status==='running'&&l.task<0&&previous?.runId===l.run_id&&previous?.resumeMedia&&media?.videoId===previous.resumeMedia.videoId&&media?.changedAt===previous.resumeMedia.changedAt&&!media.playing){
  statements.push(db().prepare('UPDATE app_settings SET value=? WHERE key=?').bind(JSON.stringify({...media,playing:true,changedAt:Date.now()}),'lesson-media:'+l.id));
 }
 statements.push(db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('lesson-roster-display:'+l.id,JSON.stringify(rosterDisplay)),db().prepare('UPDATE lessons SET updated=MAX(updated+1,?) WHERE id=?').bind(rosterDisplay.updated,l.id));
 await db().batch(statements);return json({ok:true,rosterDisplay:{visible:rosterDisplay.visible,runId:rosterDisplay.runId,updated:rosterDisplay.updated}});
}
if(b.action==='qrDisplay'){
 if(typeof b.visible!=='boolean')throw new Error('QR экран күйі қате');
 if(b.visible&&(l.status!=='running'||!l.join_token))throw new Error('QR көрсету үшін Live сабақты бастаңыз');
 const qrDisplay={visible:b.visible,runId:l.run_id,updated:Date.now()};
 await db().batch([db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('lesson-qr-display:'+l.id,JSON.stringify(qrDisplay)),db().prepare('UPDATE lessons SET updated=MAX(updated+1,?) WHERE id=?').bind(qrDisplay.updated,l.id)]);
 return json({ok:true,qrDisplay});
}
if(b.action==='displayMode'){
 if(!['slides','controls'].includes(b.mode))throw new Error('Экран режимі қате');
 if(l.status==='running'&&l.task>=0)throw new Error('Тапсырма кезінде орындау барысы көрсетіледі');
 const displayMode={mode:b.mode,updated:Date.now()};
 await db().batch([db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('lesson-display:'+l.id,JSON.stringify(displayMode)),db().prepare('UPDATE lessons SET updated=MAX(updated+1,?) WHERE id=?').bind(displayMode.updated,l.id)]);return json({ok:true,displayMode});
}
if(b.action==='video'){
 if(l.task>=0&&l.status==='running')throw new Error('Алдымен тапсырманы жабыңыз');
 const row=await one('SELECT value FROM app_settings WHERE key=?','lesson-media:'+l.id),previous=row?JSON.parse(row.value):null;
 const media=videoCommand(l.content.videos||[],previous,b);
 await db().batch([db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('lesson-media:'+l.id,JSON.stringify(media)),db().prepare('UPDATE lessons SET updated=MAX(updated+1,?) WHERE id=?').bind(Date.now(),l.id)]);return json({ok:true,media});
}
if(b.action==='selectLesson'){await db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('teacher-active-lesson:'+u.id,l.id).run();return json({ok:true});}
if(b.action==='deleteLesson'){
 if(l.status==='running')throw new Error('Өшіру алдында Live сабақты аяқтаңыз');
 await db().batch([db().prepare('UPDATE lessons SET status=?,join_token=NULL,task=-1,deadline=NULL,updated=MAX(updated+1,?) WHERE id=?').bind('deleted',Date.now(),l.id),db().prepare('DELETE FROM schedules WHERE lesson_id=?').bind(l.id),db().prepare('UPDATE assistant_requests SET status=? WHERE lesson_id=? AND status=?').bind('cancelled',l.id,'pending')]);return json({ok:true});
}
if(b.action==='start'){if(l.status==='running')return json({ok:true});await db().batch([...(l.content.cover?.enabled?[db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('lesson-display:'+l.id,JSON.stringify({mode:'slides',updated:Date.now()}))]:[]),db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-roster-display:'+l.id),db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-qr-display:'+l.id),db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-media:'+l.id),db().prepare('UPDATE lessons SET status=?,task=-1,deadline=NULL,updated=MAX(updated+1,?) WHERE id<>? AND status=? AND (teacher_id=? OR class_name=?)').bind('finished',Date.now(),l.id,'running',l.teacher_id,l.class_name),db().prepare('UPDATE lessons SET status=?,task=-1,slide=?,deadline=NULL,run_id=?,join_token=?,updated=MAX(updated+1,?) WHERE id=? AND status<>?').bind('running',l.content.cover?.enabled?-1:0,id(),id()+id(),Date.now(),l.id,'running'),db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('teacher-active-lesson:'+u.id,l.id)]);}
else if(b.action==='finish'){await db().batch([db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-roster-display:'+l.id),db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-qr-display:'+l.id),db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-media:'+l.id),db().prepare('UPDATE lessons SET status=?,task=-1,deadline=NULL,updated=MAX(updated+1,?) WHERE id=?').bind('finished',Date.now(),l.id)]);}
else if(b.action==='task'||b.action==='taskGroup'||b.action==='taskAll'){
 if(l.status!=='running')throw new Error('Алдымен Live сабақты бастаңыз');
 let indices:number[]=[];
 if(b.action==='taskAll')indices=l.content.tasks.map((_:any,i:number)=>i);
 else if(b.action==='taskGroup'){if(typeof b.group!=='string'||!b.group.trim())throw new Error('Топты таңдаңыз');indices=l.content.tasks.map((t:any,i:number)=>t.group===b.group?i:-1).filter((i:number)=>i>=0);}
 else{if(!Number.isInteger(b.index)||b.index<0||b.index>=l.content.tasks.length)throw new Error('Тапсырма табылмады');indices=[b.index];}
 if(!indices.length)throw new Error('Топта тапсырма жоқ');
 const items=flatTasks(indices.map(i=>l.content.tasks[i]));if(l.id===firstProgramId&&items.some(t=>t.teamSlot!==undefined)){const row=await one('SELECT value FROM app_settings WHERE key=?','class-tools:'+l.id+':'+l.run_id);if((row?JSON.parse(row.value).teams?.length:0)!==3)throw new Error('Python Challenge үшін алдымен оқушыларды үш топқа бөліңіз: 1 — Python, 2 — Debug, 3 — Logic.');}if(items.some(t=>t.gradingProposed&&!t.gradingReviewed))throw new Error('AI ұсынған жауаптар мен бағалау үлгісін қабылдаңыз');const used=await all('SELECT DISTINCT task_id FROM answers WHERE run_id=?',l.run_id);if(items.some(t=>used.some(a=>a.task_id===t.id)))throw new Error('Топтағы немесе жинақтағы сұрақ бұрын орындалды. Жаңа Live сабақта қайта беруге болады.');
 const selectedTasks=indices.map(i=>l.content.tasks[i]);const totalSeconds=b.action==='taskGroup'?taskLaunchSeconds(selectedTasks,b.group):b.action==='taskAll'?taskLaunchSeconds(selectedTasks):selectedTasks[0].seconds;if(b.action!=='taskAll'&&totalSeconds>3600)throw new Error('Топтың жалпы уақыты 3600 секундтан аспауы керек');const seconds=Math.min(3600,totalSeconds),now=Date.now();
 const statements=[db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-media:'+l.id),db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-roster-display:'+l.id),db().prepare('DELETE FROM app_settings WHERE key=?').bind('lesson-qr-display:'+l.id),db().prepare('UPDATE lessons SET task=?,content=?,deadline=?,updated=MAX(updated+1,?) WHERE id=?').bind(indices[0],JSON.stringify({...l.content,activeTaskIds:items.map(t=>t.id)}),now+seconds*1000,now,l.id)];
 await db().batch(statements);
}
else if(b.action==='close'){await db().prepare('UPDATE lessons SET task=-1,deadline=NULL,updated=MAX(updated+1,?) WHERE id=?').bind(Date.now(),l.id).run();}
else if(b.action==='grade'){if(b.gradeSource==='chatgpt')throw new Error('Бұл әрекет тек мұғалімнің қолмен түзетуіне арналған');const a=await one('SELECT * FROM answers WHERE id=? AND lesson_id=?',b.answerId,l.id);if(!a||!Number.isInteger(b.score)||b.score<0||b.score>a.max_score||typeof b.feedback!=='string')throw new Error('Баллды тексеріңіз');const updated=await db().prepare('UPDATE answers SET score=?,feedback=?,method=? WHERE id=?'+(b.onlyIfPending?' AND method=?':'')).bind(b.score,b.feedback.slice(0,1000),new URL(req.url).hostname==='sabaq.internal'&&b.gradeSource==='chatgpt'?'chatgpt':'teacher',a.id,...(b.onlyIfPending?['pending']:[])).run();if(!updated.meta.changes)return json({ok:true,skipped:true});}
else throw new Error('Әрекет табылмады');return json({ok:true});
}catch(e){console.error(e);return json({error:e instanceof Error?e.message:'Әрекет орындалмады'},400);}}
