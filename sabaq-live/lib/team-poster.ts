import {all} from './sabaq';
export type Poster={status:'working'|'ready'|'failed';text?:string;photoExt?:string;at:number;token:string};
export const posterPrefix=(lessonId:string,runId:string,draw:string)=>'team-poster:'+lessonId+':'+runId+':'+draw+':';
export const posterPhotoKey=(token:string,ext:string)=>'team-posters/'+token+'.'+ext;
export async function readPosters(lessonId:string,runId:string,draw:string){
 if(!draw)return {};
 const prefix=posterPrefix(lessonId,runId,draw);
 const rows=await all('SELECT key,value FROM app_settings WHERE key>=? AND key<?',prefix,prefix+'~');
 return Object.fromEntries(rows.map(r=>{const p:Poster=JSON.parse(r.value);return [r.key.slice(prefix.length),{status:p.status==='working'&&Date.now()-p.at>90000?'failed':p.status,text:p.text,hasPhoto:!!p.photoExt}];}));
}
