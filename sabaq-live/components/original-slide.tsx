'use client';
import {UIText} from "./ui-language";
import {useEffect,useRef,useState} from 'react';
import {acquirePdf,pageImage,cachedPageImage} from '../lib/pdf-view-cache';
export function OriginalSlide({slide,lightweight=false,onReady}:{slide:any;lightweight?:boolean;onReady?:()=>void}){
 const host=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const ready=useRef(onReady);ready.current=onReady;
 const [error,setError]=useState(''),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0);
 useEffect(()=>{
 if(!slide.pdf)return;
 let stopped=false,frame=0,sequence=0,observer:ResizeObserver|undefined;
 setError('');
 const draw=async()=>{const version=++sequence,box=host.current?.getBoundingClientRect();if(!box||box.width<1||box.height<1)return;
 try{const width=lightweight?Math.min(box.width,960):box.width,height=lightweight?Math.min(box.height,600):box.height,dpr=lightweight?1:window.devicePixelRatio||1;const cached=cachedPageImage(slide.pdf,slide.page||1,width,height,dpr);setLoading(!cached);const image=cached||await pageImage(slide.pdf,slide.page||1,width,height,dpr);if(stopped||version!==sequence||!canvas.current)return;const el=canvas.current;el.width=image.width;el.height=image.height;const fit=Math.min(box.width/image.width,box.height/image.height);el.style.width=`${image.width*fit}px`;el.style.height=`${image.height*fit}px`;el.getContext('2d')!.drawImage(image,0,0);setLoading(false);ready.current?.();
 if(lightweight)return;
 // Warm neighbouring pages after the visible page has finished.
 const handle=await acquirePdf(slide.pdf);try{if(!stopped){void (async()=>{for(const n of [Number(slide.page||1)+1,Number(slide.page||1)-1]){if(stopped)break;if(n>=1&&n<=handle.pdf.numPages)await pageImage(slide.pdf,n,box.width,box.height,window.devicePixelRatio||1).catch(()=>{});}})();}}finally{handle.release();}
 }catch{if(!stopped&&version===sequence){setError('PDF ашылмады. Файлды қайта жүктеп көріңіз.');setLoading(false);}}};
 const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{void draw();});};observer=new ResizeObserver(schedule);if(host.current)observer.observe(host.current);window.addEventListener('online',schedule);schedule();
 return()=>{stopped=true;sequence++;cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('online',schedule);};
 },[slide.pdf,slide.page,lightweight,retry]);
 return <div ref={host} className="slide original-slide" style={{aspectRatio:slide.aspect||16/9}}>{slide.originalMissing?<div className="original-status"><strong>PowerPoint түпнұсқасы сақталды</strong><p>PDF көрінісін қосыңыз.</p></div>:slide.pdf?<><canvas ref={canvas} aria-label={slide.title||`Слайд ${slide.page}`} role="img" style={lightweight&&loading?{visibility:'hidden'}:undefined}/>{loading&&!error&&<span className="original-status">Слайд жүктелуде…</span>}{error&&<div className="original-status" role="alert">{<UIText text={error}/>}<button type="button" className="outline" onClick={()=>setRetry(n=>n+1)}>Қайта жүктеу</button>{!lightweight&&<a href={slide.pdf} target="_blank" rel="noreferrer">PDF түпнұсқасын ашу</a>}</div>}</>:<img src={slide.image} alt={slide.title||'Түпнұсқа слайд'} onLoad={()=>ready.current?.()}/>}</div>;
}
