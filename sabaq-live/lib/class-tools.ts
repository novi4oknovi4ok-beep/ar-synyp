export type Member={id:string;name:string};
export type Team={members:Member[];points:number;completed:number};
export type Timer={lessonId:string;duration:number;startedAt:number;remainingMs:number;status:'running'|'paused'|'finished';updatedAt:number;revision:number;visible:boolean};
export type ClassTools={revision:number;pythonOpen?:boolean;posterTeam?:number;teams:Team[];groupsVisible:boolean;draw:string;race:boolean;results:boolean;timer:Timer|null;ops:string[]};
export const blankTools=():ClassTools=>({revision:0,teams:[],groupsVisible:false,draw:'',race:false,results:false,timer:null,ops:[]});
export const remaining=(t:Timer,now:number)=>Math.max(0,t.remainingMs-(t.status==='running'?Math.max(0,now-t.startedAt):0));
export const ranks=(teams:Team[])=>teams.map((team,i)=>({...team,i,rank:1+teams.filter(t=>t.points>team.points).length})).sort((a,b)=>a.rank-b.rank||a.i-b.i);
export function addLate(s:ClassTools,pupils:Member[]){
 if(!s.teams.length)return false;
 const known=new Set(s.teams.flatMap(t=>t.members.map(p=>p.id)));let changed=false;
 for(const p of pupils){if(known.has(p.id))continue;const min=Math.min(...s.teams.map(t=>t.members.length)),choices=s.teams.filter(t=>t.members.length===min);choices[Math.floor(Math.random()*choices.length)].members.push(p);known.add(p.id);changed=true;}return changed;
}
export function command(s:ClassTools,b:any,pupils:Member[],lessonId:string,now:number){
 const fail=(m='Әрекет жарамсыз')=>{throw new Error(m)};
 const team=Number.isInteger(b.team)&&b.team>=0?s.teams[b.team]:undefined,t=s.timer;
 const duration=()=>{if(!Number.isInteger(b.seconds)||b.seconds<1||b.seconds>5999)fail('1–5999 секунд енгізіңіз');return b.seconds*1000;};
 switch(b.action){
 case 'python':if(typeof b.visible!=='boolean')return fail();s.pythonOpen=b.visible;break;
 case 'draw':{
 if(s.teams.length&&!b.replace)fail('Қайта араластыруды растаңыз');
 if(!Number.isInteger(b.count)||b.count<2||b.count>pupils.length)fail('Топ саны қосылған оқушылар санына сай болуы керек');
 const shuffled=[...pupils];for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 s.teams=Array.from({length:b.count},()=>({members:[],points:0,completed:0}));shuffled.forEach((p,i)=>s.teams[i%b.count].members.push(p));s.draw=b.op;delete s.posterTeam;s.groupsVisible=true;s.race=false;s.results=false;break;}
 case 'move':{if(!team)return fail();const from=s.teams.find(t=>t.members.some(p=>p.id===b.pupil));if(!from) return fail();if(from!==team){const p=from.members.find(p=>p.id===b.pupil)!;from.members=from.members.filter(p=>p.id!==b.pupil);team.members.push(p);}break;}
 case 'poster':if(b.team===null){delete s.posterTeam;break;}if(!team)return fail();s.posterTeam=b.team;break;
 case 'groups':s.groupsVisible=!!b.visible&&!!s.teams.length;break;
 case 'race':if(!s.teams.length)fail();s.race=true;break;
 case 'points':case 'completed':if(!team||!s.race||![1,-1].includes(b.delta))fail();if(team){const field=b.action==='points'?'points':'completed';team[field]=Math.max(0,Math.min(9999,team[field]+b.delta));};break;
 case 'results':if(!s.race)fail();s.results=!!b.visible;break;
 case 'start':case 'set':{const ms=duration();s.timer={lessonId,duration:ms,remainingMs:ms,startedAt:now,updatedAt:now,revision:s.revision+1,visible:b.action==='start'||!!t?.visible,status:b.action==='start'?'running':'paused'};break;}
 case 'pause':case 'resume':case 'restart':case 'timerVisibility':{
 if(!t)return fail('Алдымен таймерді бастаңыз');const left=remaining(t,now);
 if(b.action==='timerVisibility'){t.visible=!!b.visible;}
 else if(b.action==='pause'){t.remainingMs=left;t.status=left?'paused':'finished';}
 else if(b.action==='resume'){if(!left)fail('Уақыт аяқталды. Қайта бастаңыз');t.remainingMs=left;t.startedAt=now;t.status='running';t.visible=true;}
 else {t.remainingMs=t.duration;t.startedAt=now;t.status='running';t.visible=true;}
 t.updatedAt=now;t.revision=s.revision+1;break;}
 case 'closeTimer':s.timer=null;break;
 default:fail();
 }
}
