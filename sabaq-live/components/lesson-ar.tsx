'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Box,X,Send,Eye} from 'lucide-react';
import {Sheet,SheetContent,SheetTitle,SheetDescription} from './ui/sheet';
import {AR_SUBJECTS,arSubject,arUrl,guessArSubject} from '../lib/lesson-ar';
import '../app/lesson-ar.css';

type ArState={subject:string,runId:string,updated:number}|null;

/** iPhone/Android қосымшасында нативті AR (ARKit/ARCore) ашылады, браузерде — веб AR. */
export function openAR(subject:string,{demo=false}:{demo?:boolean}={}){
 const w=window as any;
 try{
  if(w.webkit?.messageHandlers?.sabaqAR){w.webkit.messageHandlers.sabaqAR.postMessage({subject});return;}
  if(w.SabaqAndroid?.openAR){w.SabaqAndroid.openAR(subject);return;}
 }catch{}
 location.href=arUrl(subject,{demo});
}

function useLessonAR(lesson:any){
 const [ar,setAr]=useState<ArState>(null);
 const active=lesson?.status==='running';
 const refresh=useCallback(async()=>{
  if(!lesson?.id||!active){setAr(null);return;}
  try{const r=await fetch('/api/ar?lesson='+encodeURIComponent(lesson.id),{cache:'no-store'});const d:any=await r.json();if(r.ok)setAr(d.ar||null);}catch{}
 },[lesson?.id,active]);
 useEffect(()=>{void refresh();if(!active)return;const t=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},3000);const v=()=>{if(document.visibilityState==='visible')void refresh();};document.addEventListener('visibilitychange',v);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',v);};},[refresh,active]);
 return {ar,setAr,refresh};
}

/** Live сабақтағы AR: мұғалімге — басқару, оқушыға — «AR-да ашу» картасы. */
export function LiveAR({lesson,teacher,phone}:{lesson:any,teacher:boolean,phone:boolean}){
 const {ar,setAr}=useLessonAR(lesson);
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const seen=useRef('');
 const [fresh,setFresh]=useState(false);
 useEffect(()=>{const key=ar?ar.subject+':'+ar.updated:'';if(key&&key!==seen.current){seen.current=key;if(!teacher){setFresh(true);navigator.vibrate?.(80);}}if(!key)setFresh(false);},[ar,teacher]);
 if(lesson?.status!=='running')return null;
 const current=arSubject(ar?.subject);
 const suggested=guessArSubject(lesson.subject);

 async function send(subject:string|null){
  setBusy(true);setError('');
  try{const r=await fetch('/api/ar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lessonId:lesson.id,subject})});const d:any=await r.json();if(!r.ok)throw new Error(d.error);setAr(d.ar||null);if(subject)setOpen(false);}
  catch(e){setError(e instanceof Error?e.message:'AR жіберілмеді');}
  finally{setBusy(false);}
 }

 if(!teacher){
  if(!current)return null;
  return <section className={`ar-student-card ${fresh?'ar-fresh':''}`} aria-live="polite">
   <div className="ar-orb" aria-hidden>{current.icon}</div>
   <div className="ar-copy"><span className="ar-eyebrow">МҰҒАЛІМ AR КЕҢІСТІГІН АШТЫ</span><b>{current.name}</b><small>{current.tagline}</small></div>
   <button className="primary ar-open" onClick={()=>{setFresh(false);openAR(current.id);}}><Box size={18}/>AR-да ашу</button>
  </section>;
 }

 return <>
  <div className={`ar-teacher-bar ${current?'on':''}`}>
   {current?<>
    <span className="ar-live"><span className="ar-dot"/>AR · {current.icon} {current.name} <small>оқушыларда ашық</small></span>
    <button className="outline" onClick={()=>openAR(current.id,{demo:!phone})}><Eye size={16}/>{phone?'Өзім ашу':'Тақтада көрсету'}</button>
    <button className="outline" onClick={()=>setOpen(true)}>Ауыстыру</button>
    <button className="outline danger" disabled={busy} onClick={()=>send(null)} aria-label="AR-ды жабу"><X size={16}/>Жабу</button>
   </>:<button className="ar-launch" onClick={()=>setOpen(true)}><Box size={18}/>AR сабақ <small>оқушыларға 3D кеңістік ашу</small></button>}
  </div>
  {error&&<p className="error ar-error">{error}</p>}
  <Sheet open={open} onOpenChange={setOpen}>
   <SheetContent side={phone?'bottom':'right'} className="ar-sheet">
    <SheetTitle>AR кеңістігін ашу</SheetTitle>
    <SheetDescription>Пәнді таңдаңыз. Оқушылардың телефонында «AR-да ашу» батырмасы бірден шығады.</SheetDescription>
    <div className="ar-grid">{AR_SUBJECTS.map(s=><button key={s.id} disabled={busy} className={`ar-tile ar-${s.id} ${s.id===suggested?'suggested':''} ${s.id===current?.id?'current':''}`} onClick={()=>send(s.id)}>
     <span className="ar-tile-icon" aria-hidden>{s.icon}</span><b>{s.name}</b><small>{s.tagline}</small>{s.id===suggested&&<em>Сабаққа сай</em>}<span className="ar-send"><Send size={14}/>Оқушыларға</span>
    </button>)}</div>
    <p className="ar-note">iPhone қосымшасында AR LiDAR арқылы еденге/үстелге бекітіледі, қолмен басқаруға болады. Браузерде камера мен гироскоп қолданылады.</p>
   </SheetContent>
  </Sheet>
 </>;
}
