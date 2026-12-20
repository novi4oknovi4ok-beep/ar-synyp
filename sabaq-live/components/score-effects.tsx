'use client';
import {UIText} from "./ui-language";
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {collectScoreNotifications} from '../lib/score-notifications';
import {enableScoreSound,playScoreSound,scoreSoundReady,subscribeScoreSound} from '../lib/score-audio';
export function StudentScoreSound(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{const sync=()=>setReady(scoreSoundReady());sync();return subscribeScoreSound(sync);},[]);
 return <button className={`student-score-sound ${ready?'ready':''}`} onClick={async()=>{if(await enableScoreSound())playScoreSound(true);}} aria-label={ready?'Балл дыбысын тексеру':'Балл дыбысын қосу'}>{ready?'♫ Дыбыс қосулы':'♫ Дыбысты қосу'}</button>;
}
export function useScoreEffects(user:any,runId:string|undefined,events:any[],serverTime:number){
 const [celebration,setCelebration]=useState<any>(null),[flashes,setFlashes]=useState<Record<string,any>>({});
 const seen=useRef(new Set<string>()),queue=useRef<any[]>([]),active=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null),flashTimer=useRef<ReturnType<typeof setTimeout>|null>(null),key=useRef(''),pumpRef=useRef<()=>void>(()=>{});
 useEffect(()=>{if(user?.role!=='student')return;const unlock=()=>{if(!scoreSoundReady())void enableScoreSound();};const gestures=['pointerdown','touchend','click','keydown'];for(const type of gestures)document.addEventListener(type,unlock);return()=>{for(const type of gestures)document.removeEventListener(type,unlock);};},[user?.role]);
 useEffect(()=>{const nextKey=`sabaq-score-seen:${user?.id||''}:${runId||''}`;if(key.current!==nextKey){key.current=nextKey;seen.current=new Set();try{const old=JSON.parse(sessionStorage.getItem(nextKey)||'[]');if(Array.isArray(old))for(const id of old)seen.current.add(id);}catch{}queue.current=[];active.current=false;setCelebration(null);setFlashes({});}else{if(active.current)timer.current=setTimeout(()=>{setCelebration(null);active.current=false;pumpRef.current();},1400);flashTimer.current=setTimeout(()=>setFlashes({}),1800);}return()=>{if(timer.current)clearTimeout(timer.current);if(flashTimer.current)clearTimeout(flashTimer.current);};},[user?.id,runId]);
 useEffect(()=>{
  if(!user?.id||!runId)return;const recent=collectScoreNotifications(events,runId,seen.current,serverTime||Date.now());try{sessionStorage.setItem(key.current,JSON.stringify([...seen.current].slice(-200)));}catch{}if(!recent.length)return;
  setFlashes(old=>({...Object.fromEntries(Object.entries(old).filter(([,e])=>Date.now()-(e._shownAt||0)<1800)),...Object.fromEntries(recent.map(e=>[e.user_id,{...e,_shownAt:Date.now()}]))}));if(flashTimer.current)clearTimeout(flashTimer.current);flashTimer.current=setTimeout(()=>setFlashes({}),1800);
  if(user.role==='student')queue.current.push(...recent.filter(e=>e.user_id===user.id));
  const pump=()=>{if(active.current||!queue.current.length)return;const event=queue.current.shift();active.current=true;setCelebration(event);playScoreSound(event.delta>0);timer.current=setTimeout(()=>{setCelebration(null);active.current=false;timer.current=setTimeout(pump,60);},1400);};pumpRef.current=pump;pump();
 },[events,runId,user?.id,user?.role,serverTime]);
 return {celebration,flashes};
}
export function ScoreCelebration(props:any){return <><StudentScoreSound/><ScoreOverlay {...props}/></>;}
function ScoreOverlay({event,total}:any){
 if(!event||typeof document==='undefined')return null;const positive=event.delta>0;
 return createPortal(<div key={event.id} className={`score-celebration ${positive?'positive':'negative'}`} role="status" aria-live="polite" aria-atomic="true"><div className="score-aura"/>{positive&&<div className="score-confetti" aria-hidden="true">{Array.from({length:30},(_,i)=><i key={i} style={{'--x':`${(i*37+11)%100}%`,'--delay':`${(i%6)*.04}s`,'--turn':`${i*47}deg`,'--color':['#ffe29b','#00cee9','#8c6dff','#fff'][i%4]} as any}/>)}</div>}<div className="score-celebration-card"><span className="score-spark" aria-hidden="true">{positive?'✦':'◇'}</span><p>{positive?'Керемет!':'Балл жаңартылды'}</p><strong>{positive?'+':''}{event.delta}<small><UIText text="балл"/></small></strong><span>Жалпы балл: <b>{event.score_after??total} / 10</b></span></div></div>,document.body);
}
export function ScoreFlash({event}:any){return event?<span key={event.id} className={`score-flash ${event.delta>0?'positive':'negative'}`} aria-hidden="true">{event.delta>0?'+':''}{event.delta}</span>:null;}
