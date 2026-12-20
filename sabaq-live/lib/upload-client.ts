'use client';
import {uploadMetadata} from './file-upload';
export async function uploadLessonFile(file:File,lessonId:string,purpose='',onProgress?:(value:number)=>void){
 if(!lessonId)throw new Error('Алдымен сабақты сақтаңыз');uploadMetadata(file.name,file.size,purpose);
 async function request(url:string,body:BodyInit,type:string){const response=await fetch(url,{method:'POST',headers:{'Content-Type':type},body});let result:any;try{result=await response.json();}catch{throw new Error('Жүктеу жауабы алынбады. Қайта жүктеп көріңіз.');}if(!response.ok)throw new Error(result.error||'Файл жүктелмеді');return result;}
 const json=(action:string,body:any)=>request('/api/files?action='+action,JSON.stringify(body),'application/json');
 const session=await json('start',{lessonId,name:file.name,size:file.size,purpose});onProgress?.(0);
 try{
  for(let part=1,offset=0;offset<file.size;part++,offset+=session.partSize){const piece=file.slice(offset,Math.min(file.size,offset+session.partSize));let last:unknown;
   // Retrying the same part replaces only that part; it never creates another file.
   for(let attempt=0;attempt<2;attempt++){try{await request('/api/files?action=part&session='+encodeURIComponent(session.sessionId)+'&part='+part,piece,'application/octet-stream');last=null;break;}catch(e){last=e;}}
   if(last)throw last;onProgress?.(Math.min(99,Math.floor(Math.min(file.size,offset+session.partSize)/file.size*100)));
  }
  let completed:any,last:unknown;for(let attempt=0;attempt<2;attempt++){try{completed=await json('complete',{sessionId:session.sessionId});last=null;break;}catch(e){last=e;}}if(last)throw last;onProgress?.(100);return completed.url as string;
 }catch(error){try{await json('abort',{sessionId:session.sessionId});}catch{}throw error;}
}
