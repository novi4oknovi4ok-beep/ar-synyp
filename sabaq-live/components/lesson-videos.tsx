'use client';
import {UIText} from "./ui-language";
import {useEffect,useRef,useState} from 'react';
import {Play,Pause,Square,Upload,Trash2} from 'lucide-react';
import {mediaPosition} from '../lib/lesson-media';
export function VideoEditor({videos=[],onChange,upload,lessonId}:any){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(0);
 async function add(file?:File){if(!file)return;setError('');if(!lessonId){setError('Видео жүктеу алдында сабақты сақтаңыз');return;}if(videos.length>=20){setError('Ең көбі 20 видео');return;}setBusy(true);setProgress(0);try{const url=await upload(file,lessonId,'video',setProgress);onChange([...videos,{id:crypto.randomUUID(),name:file.name.replace(/\.[^.]+$/,'').slice(0,120),url}]);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <section className="panel video-editor"><div className="section-heading"><div><h2><UIText text="Видеоматериалдар"/></h2><p className="muted small">MP4 / WebM · 40 МБ дейін · атауын өзгертіп, сабақты сақтаңыз</p></div><label className="outline file-button"><Upload size={18}/>{busy?`Жүктелуде… ${progress}%`:'Видео қосу'}<input type="file" accept=".mp4,.webm,video/mp4,video/webm" disabled={busy||videos.length>=20} onChange={e=>{void add(e.target.files?.[0]);e.target.value='';}}/></label></div>{busy&&<progress aria-label="Видео жүктеу барысы" max={100} value={progress} style={{width:'100%'}}/>}{error&&<p role="alert" className="error">{<UIText text={error}/>}</p>}{videos.map((video:any,i:number)=><div className="video-edit-row" key={video.id}><label><UIText text="Видео атауы"/><input maxLength={120} value={video.name} onChange={e=>onChange(videos.map((v:any,n:number)=>n===i?{...v,name:e.target.value}:v))}/></label><a href={video.url} target="_blank" rel="noreferrer" className="outline"><UIText text="Қарау"/></a><button className="icon" aria-label={`${video.name} видеосын сабақтан алып тастау`} onClick={()=>onChange(videos.filter((v:any)=>v.id!==video.id))}><Trash2 size={20}/></button></div>)}</section>;
}
export function VideoControls({lesson,media,onAction,busy}:any){const videos=lesson.content.videos||[];if(!videos.length)return null;return <div className="lesson-video-controls"><h3><UIText text="Видеоматериалдар"/></h3>{videos.map((v:any)=><button key={v.id} className={media?.videoId===v.id?'primary':'outline'} disabled={busy||lesson.task>=0} onClick={()=>onAction('video',{command:'play',videoId:v.id,position:0})}><Play size={18}/>{v.name}</button>)}{media&&<div className="video-playback-controls"><button className="outline" disabled={busy} onClick={()=>onAction('video',{command:media.playing?'pause':'play',videoId:media.videoId})}>{media.playing?<Pause size={20}/>:<Play size={20}/>} {<UIText text={media.playing?'Кідірту':'Жалғастыру'}/>}</button><button className="outline" disabled={busy} onClick={()=>onAction('video',{command:'seek',videoId:media.videoId,position:Math.max(0,mediaPosition(media)-15)})}>−15 сек</button><button className="outline" disabled={busy} onClick={()=>onAction('video',{command:'seek',videoId:media.videoId,position:Math.min(86400,mediaPosition(media)+15)})}>+15 сек</button><button className="outline" disabled={busy} onClick={()=>onAction('video',{command:'stop'})}><Square size={18}/><UIText text="Слайдқа қайту"/></button></div>}</div>;}
export function prepareBoardVideo(){window.dispatchEvent(new Event('sabaq-prepare-video'));}
export function BoardVideoReady(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{const done=()=>setReady(true);window.addEventListener('sabaq-video-ready',done);return()=>window.removeEventListener('sabaq-video-ready',done);},[]);
 return <button className="outline" onClick={()=>{prepareBoardVideo();document.documentElement.requestFullscreen?.().catch(()=>{});}}>{ready?'Тақта дайын ✓':'Тақтаны дайындау'}</button>;
}
export function LessonVideo({lesson,media,onAction,busy,board=false}:any){
 const videos=lesson.content.videos||[],video=videos.find((v:any)=>v.id===media?.videoId),source=video||(board?videos[0]:null);
 const ref=useRef<HTMLVideoElement>(null),current=useRef(media),[blocked,setBlocked]=useState(false),[muted,setMuted]=useState(false),[error,setError]=useState('');current.current=media;
 // Keep this same media element mounted between videos: the initial local gesture
 // authorizes it for later remote playback without asking at every video.
 useEffect(()=>{if(!board)return;const prepare=()=>{const el=ref.current;if(!el?.src)return;el.muted=false;void el.play().then(()=>{setMuted(false);setBlocked(false);window.dispatchEvent(new Event('sabaq-video-ready'));if(!current.current?.playing){el.pause();if(!current.current)el.currentTime=0;}}).catch(()=>setError('Дыбысты қосуға браузер рұқсат бермеді. Тақтаның сайт рұқсаттарын тексеріңіз.'));};window.addEventListener('sabaq-prepare-video',prepare);return()=>window.removeEventListener('sabaq-prepare-video',prepare);},[board]);
 useEffect(()=>{
  const el=ref.current;if(!el)return;let stopped=false;setError('');
  const apply=()=>{
   if(!video){el.pause();return;}const target=mediaPosition(media);
   if(Number.isFinite(el.duration)&&Math.abs(el.currentTime-Math.min(target,el.duration))>1.5)el.currentTime=Math.min(target,el.duration);
   if(!media.playing){el.pause();setBlocked(false);return;}
   void el.play().then(()=>{if(!stopped)setBlocked(false);}).catch(async(e)=>{
    if(stopped)return;
    if(e?.name==='NotAllowedError'){el.muted=true;try{await el.play();if(!stopped){setMuted(true);setBlocked(false);}return;}catch{}}
    if(!stopped)setBlocked(true);
   });
  };el.addEventListener('loadedmetadata',apply);apply();return()=>{stopped=true;el.removeEventListener('loadedmetadata',apply);};
 },[source?.url,video?.id,media?.changedAt,media?.playing]);
 if(!source)return null;
 return <div className={`lesson-video-stage ${board?'board-video-stage':''}`} hidden={!video}><video ref={ref} src={source.url} playsInline preload="auto" onError={()=>video&&setError('Видео ашылмады. MP4 (H.264) немесе WebM файлын тексеріңіз.')} onEnded={()=>video&&onAction('video',{command:'pause',videoId:video.id,position:ref.current?.duration||0})}/>{video&&!board&&<><div className="video-stage-caption"><b>{video.name}</b>{muted&&<button className="outline" onClick={()=>prepareBoardVideo()}><UIText text="Дыбысты қосу"/></button>}<button className="outline" disabled={busy} onClick={()=>onAction('video',{command:media.playing?'pause':'play',videoId:video.id})}>{media.playing?<Pause size={18}/>:<Play size={18}/>}</button><button className="outline" disabled={busy} onClick={()=>onAction('video',{command:'stop'})}><UIText text="Слайдқа қайту"/></button></div>{blocked&&<button className="video-unlock" onClick={()=>prepareBoardVideo()}><Play size={40}/><UIText text="Видеоны ойнату"/></button>}{error&&<div className="original-status" role="alert">{<UIText text={error}/>}</div>}</>}</div>;
}
