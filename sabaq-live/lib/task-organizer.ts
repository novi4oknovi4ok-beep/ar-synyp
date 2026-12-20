export function flatTasks(tasks:any[]):any[]{return tasks.flatMap(t=>Array.isArray(t.items)?flatTasks(t.items).map(item=>({...item,group:t.group??item.group??''})):[t]);}
export function assignTaskGroup(tasks:any[],ids:string[],group:string,seconds:number){
 if(!group.trim()||!Number.isInteger(seconds)||seconds<10||seconds>3600)throw new Error('Топ атауын және 10–3600 секунд аралығындағы уақытты енгізіңіз');
 return tasks.map(t=>ids.includes(t.id)||t.group===group.trim()?{...t,group:group.trim(),groupSeconds:seconds}:t);
}
export function taskLaunchSeconds(tasks:any[],group?:string){
 if(group){const members=tasks.filter(t=>t.group===group);return members[0]?.groupSeconds??members.reduce((s,t)=>s+t.seconds,0);}
 const seen=new Set<string>();return tasks.reduce((sum,t)=>{if(t.group&&t.groupSeconds!==undefined){if(seen.has(t.group))return sum;seen.add(t.group);return sum+t.groupSeconds;}return sum+t.seconds;},0);
}
import {publicFormat} from './task-formats';
export function publicTask(t:any):any{return {id:t.id,type:t.type,question:t.question,context:t.context,seconds:t.seconds,maxScore:t.maxScore,group:t.group,options:t.options,...publicFormat(t),criteria:(t.criteria||[]).map((c:any)=>({label:c.label,max:c.max})),...(t.items?{items:t.items.map(publicTask)}:{})};}
export function liveTasks(content:any,index:number):any[]{
 const leaves=flatTasks(content.tasks||[]);if(Array.isArray(content.activeTaskIds))return leaves.filter(t=>content.activeTaskIds.includes(t.id));
 return content.tasks[index]?flatTasks([content.tasks[index]]):[];
}
export function moveTask(tasks:any[],from:number,to:number){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=tasks.length||to>=tasks.length)return tasks;
 const next=[...tasks], [item]=next.splice(from,1);next.splice(to,0,item);return next;
}
export function mergeTasks(tasks:any[],ids:string[],newId:string,duration?:number){
 const selected=tasks.filter(t=>ids.includes(t.id)),items=flatTasks(selected);if(selected.length<2)throw new Error('Кемінде екі тапсырманы таңдаңыз');
 if(new Set(items.map(t=>t.type)).size!==1)throw new Error('Тек бірдей форматтағы сұрақтарды біріктіріңіз');
 if(items.some(t=>!t.question?.trim()||!Number.isInteger(t.maxScore)||t.maxScore<1||!Number.isInteger(t.seconds)||t.seconds<10))throw new Error('Алдымен сұрақтарды, уақытын және балдарын толтырыңыз');
 const maxScore=items.reduce((s,t)=>s+t.maxScore,0),seconds=duration??selected.reduce((s,t)=>s+t.seconds,0);
 if(maxScore>100||!Number.isInteger(seconds)||seconds<10||seconds>3600)throw new Error('Біріктірілген тапсырма: ең көбі 100 балл, 10–3600 секунд');
 const merged={id:newId,type:items[0].type,question:items[0].question,seconds,maxScore,criteria:[],group:selected[0].group||'',items:structuredClone(items)};
 const first=tasks.findIndex(t=>ids.includes(t.id));return [...tasks.slice(0,first),merged,...tasks.slice(first).filter(t=>!ids.includes(t.id))];
}

export function restoreLegacyCollections(tasks:any[]):any[]{return tasks.map(t=>{
 if(t.items||!Array.isArray(t.mergedFrom)||t.mergedFrom.length<2||new Set(t.mergedFrom.map((x:any)=>x.type)).size!==1)return t;
 const source=t.mergedFrom.map((x:any,n:number)=>`${n+1}. ${x.question}${x.type==='choice'?'\n'+x.options.map((o:string,i:number)=>`${String.fromCharCode(65+i)}) ${o}`).join('\n'):''}`).join('\n\n');
 if(t.question!==source)return t;
 return {...t,type:t.mergedFrom[0].type,question:t.mergedFrom[0].question,criteria:[],reference:undefined,mergedFrom:undefined,items:structuredClone(t.mergedFrom)};
});}

// Adjacent tests in the same section are one launchable collection. A change
// of section or format ends it. Leaf questions and their original IDs survive.
export function groupImportedTasks(tasks:any[]):any[]{
 const output:any[]=[];let pending:any[]=[];
 const flush=()=>{if(!pending.length)return;if(pending.length===1)output.push(pending[0]);else output.push({id:crypto.randomUUID(),type:'choice',question:pending[0].group||'Тест тапсырмалары',group:pending[0].group||'',seconds:pending.reduce((s,t)=>s+t.seconds,0),maxScore:pending.reduce((s,t)=>s+t.maxScore,0),criteria:[],items:pending});pending=[];};
 for(const t of tasks){if(t.items||t.type!=='choice'){flush();output.push(t);continue;}if(pending.length&&(pending[0].group!==t.group||pending.reduce((s,x)=>s+x.seconds,0)+t.seconds>3600||pending.reduce((s,x)=>s+x.maxScore,0)+t.maxScore>100))flush();pending.push(t);}flush();return output;
}
export function replaceEditedTask(tasks:any[],task:any):any[]{return tasks.flatMap(t=>{
 if(!t.items)return [t.id===task.id?task:t];
 const children=t.items.map((x:any)=>x.id===task.id?task:{...x,group:t.group||x.group||''}),seconds=children.reduce((s:number,x:any)=>s+x.seconds,0),maxScore=children.reduce((s:number,x:any)=>s+x.maxScore,0);
 if(t.items.some((x:any)=>x.id===task.id)&&((t.group||'')!==(task.group||'')||task.type!==t.type||maxScore>100))return groupImportedTasks(children);
 return [{...t,items:children,seconds:t.seconds,maxScore}];
});}

import {firstProgramId,syncFirstProgram} from './first-program';
export function lessonTaskFormats(lessonId:string,tasks:any[]):any[]{
 const normalized=restoreLegacyCollections(tasks);
 return lessonId===firstProgramId?syncFirstProgram(normalized):normalized;
}
