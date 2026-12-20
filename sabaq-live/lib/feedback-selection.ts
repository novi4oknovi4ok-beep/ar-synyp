import {all,db} from './sabaq';
import {normalizeAnswer} from './fast-grading';
export async function reserveFeedback(run:string,task:string,answer:string,candidates:any[],available=candidates){
 if(!candidates.length)return null;
 const prefix='feedback-use:'+encodeURIComponent(run)+':'+encodeURIComponent(task)+':';
 const used=new Set((await all('SELECT key FROM app_settings WHERE substr(key,1,?)=?',prefix.length,prefix)).map(r=>r.key));
 const usedTexts=new Set(available.filter(v=>used.has(prefix+v.id)).map(v=>normalizeAnswer(v.feedback)));
 for(const allowRepeat of [false,true])for(const v of candidates){const key=prefix+v.id;if(used.has(key)||!allowRepeat&&usedTexts.has(normalizeAnswer(v.feedback)))continue;const result=await db().prepare('INSERT OR IGNORE INTO app_settings (key,value) VALUES (?,?)').bind(key,answer).run();if(result.meta.changes)return {feedback:v.feedback,key};}
 // Reuse only a semantically suitable variant when this finite profile is exhausted.
 let hash=0;for(const c of answer)hash=(hash*31+c.charCodeAt(0))>>>0;return {feedback:candidates[hash%candidates.length].feedback,key:null};
}
