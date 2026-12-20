import {authorProgramAsset} from '../../../lib/author-program-assets';
import {byteRange} from '../../../lib/http-range';
import {env} from 'cloudflare:workers';
import {auth,id,one,all,db,requireLesson} from '../../../lib/sabaq';
import {UPLOAD_PART_BYTES,uploadMetadata,checkFileSignature,boundedUploadBody} from '../../../lib/file-upload';
const json=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const sessionKey=(sid:string)=>'file-upload:'+sid;
async function writeSession(s:any){await db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(sessionKey(s.id),JSON.stringify(s)).run();}
const partPrefix=(sid:string)=>sessionKey(sid)+':part:';
async function dropSession(s:any){const prefix=partPrefix(s.id);await db().prepare('DELETE FROM app_settings WHERE key=? OR (key>=? AND key<?)').bind(sessionKey(s.id),prefix,prefix+'~').run();}
export async function POST(req:Request){try{
 const url=new URL(req.url);if(req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'Рұқсат жоқ'},403);
 const u=await auth(req);if(!u||!['teacher','admin'].includes(u.role))return json({error:'Рұқсат жоқ'},403);const bucket=env.BUCKET;if(!bucket)throw new Error('Файл қоймасы қолжетімсіз');
 const action=url.searchParams.get('action');
 if(action==='start'){
  const body=JSON.parse(new TextDecoder().decode(await boundedUploadBody(req,4096))),meta=uploadMetadata(body.name,body.size,body.purpose);const lesson=await requireLesson(u,body.lessonId);
  const expired=await all("SELECT value FROM app_settings WHERE key LIKE 'file-upload:%' AND json_extract(value,'$.owner')=? AND json_extract(value,'$.expires')<? LIMIT 10",u.id,Date.now());
  for(const row of expired){const s=JSON.parse(row.value);if(!s.complete)await bucket.resumeMultipartUpload(s.key,s.uploadId).abort().catch(()=>{});await dropSession(s);}
  const sid=id(),key=lesson.id+'/'+id()+'.'+meta.ext,multipart=await bucket.createMultipartUpload(key,{httpMetadata:{contentType:meta.contentType}});
  const session={...meta,id:sid,key,uploadId:multipart.uploadId,lessonId:lesson.id,owner:u.id,expires:Date.now()+3600000,complete:false};
  try{await writeSession(session);}catch(e){await multipart.abort().catch(()=>{});throw e;}return json({sessionId:sid,partSize:UPLOAD_PART_BYTES});
 }
 if(['part','complete','abort'].includes(action||'')){
  const body=action==='part'?null:JSON.parse(new TextDecoder().decode(await boundedUploadBody(req,4096))),sid=action==='part'?url.searchParams.get('session'):body.sessionId;
  if(typeof sid!=='string'||!/^[-a-zA-Z0-9_]{10,80}$/.test(sid))throw new Error('Жүктеу сессиясы қате');
  const row=await one('SELECT value FROM app_settings WHERE key=?',sessionKey(sid));if(!row)throw new Error('Жүктеуді қайта бастаңыз');const s=JSON.parse(row.value);
  if(s.owner!==u.id)return json({error:'Рұқсат жоқ'},403);await requireLesson(u,s.lessonId);
  if(s.expires<Date.now())throw new Error('Жүктеу уақыты аяқталды. Қайта жүктеңіз.');
  const multipart=bucket.resumeMultipartUpload(s.key,s.uploadId);
  if(action==='abort'){if(!s.complete)await multipart.abort().catch(()=>{});await dropSession(s);return json({ok:true});}
  if(action==='part'){
   if(s.complete)throw new Error('Файл жүктелген');const number=Number(url.searchParams.get('part'));
   if(!Number.isInteger(number)||number<1||number>s.partCount)throw new Error('Жүктеу бөлігінің нөмірі қате');
   const expected=Math.min(UPLOAD_PART_BYTES,s.size-(number-1)*UPLOAD_PART_BYTES),bytes=await boundedUploadBody(req,expected);
   if(bytes.byteLength!==expected)throw new Error('Файл бөлігі толық жүктелмеген');if(number===1)checkFileSignature(s.ext,bytes);
   const part=await multipart.uploadPart(number,bytes);
   await db().prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(sessionKey(s.id)+':part:'+number,JSON.stringify({partNumber:number,etag:part.etag,size:expected})).run();return json({ok:true,part:number});
  }
  const fileUrl='/api/files?key='+encodeURIComponent(s.key);if(s.complete)return json({url:fileUrl,name:s.name});
  // Recover completion after a lost response without assembling the file in memory.
  const existing=await bucket.head(s.key);
  if(!existing){
   const prefix=partPrefix(s.id),rows=await all('SELECT value FROM app_settings WHERE key>=? AND key<?',prefix,prefix+'~'),parts=rows.map(r=>JSON.parse(r.value)).sort((a,b)=>a.partNumber-b.partNumber);
   if(parts.length!==s.partCount||parts.some((p,i)=>p.partNumber!==i+1)||parts.reduce((sum,p)=>sum+p.size,0)!==s.size)throw new Error('Файлдың барлық бөліктері жүктелмеген');
   await multipart.complete(parts.map(({partNumber,etag})=>({partNumber,etag})));
  }
  const object=existing||await bucket.head(s.key);if(!object||object.size!==s.size)throw new Error('Файл толық сақталмады. Қайта жүктеңіз.');
  await writeSession({...s,complete:true});const prefix=partPrefix(s.id);await db().prepare('DELETE FROM app_settings WHERE key>=? AND key<?').bind(prefix,prefix+'~').run();return json({url:fileUrl,name:s.name});
 }
 if(action)throw new Error('Жүктеу әрекеті қате');
 // Small legacy requests remain compatible. Large cached-client requests stop
 // before multipart parsing can consume the Worker's memory.
 const bytes=await boundedUploadBody(req,UPLOAD_PART_BYTES+65536),form=await new Response(bytes,{headers:{'Content-Type':req.headers.get('content-type')||''}}).formData(),file=form.get('file') as File;
 if(!file||typeof file.name!=='string')throw new Error('Файлды таңдаңыз');const lesson=await requireLesson(u,String(form.get('lessonId'))),meta=uploadMetadata(file.name,file.size,form.get('purpose')||'');
 checkFileSignature(meta.ext,new Uint8Array(await file.slice(0,1024).arrayBuffer()));const key=lesson.id+'/'+id()+'.'+meta.ext;await bucket.put(key,file.stream(),{httpMetadata:{contentType:meta.contentType}});return json({url:'/api/files?key='+encodeURIComponent(key),name:file.name});
}catch(e){return json({error:e instanceof Error?e.message:'Файл жүктелмеді'},400);}}
export async function GET(req:Request){const u=await auth(req);if(!u)return new Response('Рұқсат жоқ',{status:401});const key=new URL(req.url).searchParams.get('key')||'';const l=await one('SELECT * FROM lessons WHERE id=?',key.split('/')[0]);if(!l||l.status==='deleted'||(u.guest_lesson&&(l.id!==u.guest_lesson||l.run_id!==u.guest_run))||(u.role==='student'?l.class_name!==u.class_name:u.role==='teacher'&&l.teacher_id!==u.id))return new Response('Рұқсат жоқ',{status:403});const bucket=env.BUCKET;if(!bucket)return new Response('Файл табылмады',{status:404});
 const bundledPath=authorProgramAsset(key,l);if(bundledPath)return new Response(null,{status:307,headers:{Location:new URL(bundledPath,req.url).toString(),'Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}});
 const rangeHeader=req.headers.get('range');let range:{offset:number,length:number}|null=null;
 if(rangeHeader){const meta=await bucket.head(key);if(!meta)return new Response('Файл табылмады',{status:404});const ifRange=req.headers.get('if-range');if(!ifRange||ifRange===meta.httpEtag){range=byteRange(rangeHeader,meta.size);if(!range)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`,'Cache-Control':'no-store'}});}}
 const f=await bucket.get(key,range?{range}:undefined);if(!f)return new Response('Файл табылмады',{status:404});
 const headers:Record<string,string>={'Content-Type':f.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Length':String(range?range.length:f.size),'ETag':f.httpEtag};
 if(range)headers['Content-Range']=`bytes ${range.offset}-${range.offset+range.length-1}/${f.size}`;
 return new Response(f.body,{status:range?206:200,headers});}
