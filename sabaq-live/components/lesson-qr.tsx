'use client';
import {UIText} from "./ui-language";
import {Brand} from './brand';
import {useEffect,useMemo,useState} from 'react';
import qrcode from 'qrcode-generator';
import {Copy,Check} from 'lucide-react';
export function LessonQR({token,displayOnly=false}:{token:string,displayOnly?:boolean}){
 const [url,setUrl]=useState(''),[copied,setCopied]=useState(false);
 useEffect(()=>{setUrl(location.origin+'/join?token='+encodeURIComponent(token));setCopied(false);},[token]);
 const image=useMemo(()=>{if(!url)return null;const qr=qrcode(0,'M');qr.addData(url);qr.make();const n=qr.getModuleCount();let path='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))path+=`M${x+4},${y+4}h1v1h-1z`;
 return <svg role="img" aria-label="Сабаққа қосылу QR-коды" viewBox={`0 0 ${n+8} ${n+8}`} shapeRendering="crispEdges"><rect width={n+8} height={n+8} fill="white"/><path d={path} fill="#14233b"/></svg>;
 },[url]);
 if(!url)return null;
 return <aside className={`lesson-qr ${displayOnly?'lesson-qr--display':''}`}><div className="qr-brand"><Brand/></div>{displayOnly?<div className="qr-image">{image}</div>:<a href={url} target="_blank" rel="noreferrer" aria-label="Сабаққа қосылу бетін ашу">{image}</a>}{!displayOnly&&<><strong><UIText text="Сабаққа қосыл"/></strong><small><UIText text="Камерамен сканерлеңіз"/></small><button className="qr-copy" onClick={async()=>{try{await navigator.clipboard.writeText(url);setCopied(true);}catch{window.prompt('Сілтемені көшіріңіз',url);}}}>{copied?<Check size={13}/>:<Copy size={13}/>} {copied?'Көшірілді':'Сілтемені көшіру'}</button></>}</aside>;
}
