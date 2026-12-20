'use client';

import {UIText} from "./ui-language";
import {useEffect,useRef,useState} from 'react';

const blockId='R-A-20406286-1';
const containerId='yandex_rtb_'+blockId;
type Manager={render:(options:Record<string,unknown>)=>void;destroy?:(options:{blockId:string})=>void};
type AdWindow=Window&{yaContextCb?:Array<()=>void>;Ya?:{Context?:{AdvManager?:Manager}}};
export function YandexAd({disabled=false}:{disabled?:boolean}){
 const container=useRef<HTMLDivElement>(null);
 const [blocked,setBlocked]=useState(true);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const sync=()=>setBlocked(disabled||new URLSearchParams(location.search).get('board')==='1'||!!document.fullscreenElement);
  sync();document.addEventListener('fullscreenchange',sync);
  return()=>document.removeEventListener('fullscreenchange',sync);
 },[disabled]);
 useEffect(()=>{
  if(blocked||disabled||!container.current)return;
  let cancelled=false,rendered=false;
  setFailed(false);
  const w=window as AdWindow;
  w.yaContextCb=w.yaContextCb||[];
  const render=()=>{
   if(cancelled||rendered||document.fullscreenElement||!container.current?.isConnected)return;
   const manager=w.Ya?.Context?.AdvManager;
   if(!manager)return;
   try{
    rendered=true;
    manager.render({blockId,renderTo:containerId,disableGrab:true,
     onError:()=>{if(!cancelled)setFailed(true);}});
   }catch{if(!cancelled)setFailed(true);}
  };
  w.yaContextCb.push(render);
  let script=document.getElementById('sabaq-yandex-loader') as HTMLScriptElement|null;
  if(!script){
   script=document.createElement('script');script.id='sabaq-yandex-loader';
   script.src='https://yandex.ru/ads/system/context.js';script.async=true;
   document.head.appendChild(script);
  }
  const onError=()=>{if(!cancelled)setFailed(true);};
  script.addEventListener('error',onError);
  return()=>{
   cancelled=true;script?.removeEventListener('error',onError);
   // Remove our pending callback, so a delayed SDK cannot render on the board.
   const queue=w.yaContextCb;
   if(Array.isArray(queue)){const i=queue.indexOf(render);if(i>=0)queue.splice(i,1);}
   if(rendered)try{w.Ya?.Context?.AdvManager?.destroy?.({blockId});}catch{}
  };
 },[blocked,disabled]);
 if(blocked||disabled||failed)return null;
 return <aside className="sabaq-ad" aria-label="Жарнама"><small><UIText text="Жарнама"/></small><div id={containerId} ref={container}/></aside>;
}
