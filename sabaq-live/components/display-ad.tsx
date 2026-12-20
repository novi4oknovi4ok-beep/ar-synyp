'use client';

import {UIText} from "./ui-language";
import {useEffect,useState} from 'react';

// Keep the provider's globals and document.write inside a separate document.
// Allow the SDK to populate its nested about:blank iframe; block top navigation.
const adDocument=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;width:320px;height:50px;overflow:hidden;background:transparent}</style></head><body><script>window.atOptions={key:'ad7bd453ac0ed203accefb524ca2981e',format:'iframe',height:50,width:320,params:{}};</script><script src="https://bicea.org/22/ad7bd453ac0ed203accefb524ca2981e"></script></body></html>`;

export function DisplayAd({disabled=false}:{disabled?:boolean}){
 const [blocked,setBlocked]=useState(true);
 useEffect(()=>{
  const sync=()=>setBlocked(disabled||new URLSearchParams(location.search).get('board')==='1'||!!document.fullscreenElement);
  sync();document.addEventListener('fullscreenchange',sync);
  return()=>document.removeEventListener('fullscreenchange',sync);
 },[disabled]);
 if(blocked||disabled)return null;
 return <aside className="sabaq-ad sabaq-ad-banner" aria-label="Жарнама"><small><UIText text="Жарнама"/></small><iframe title="Жарнама · Adsterra" width="320" height="50" srcDoc={adDocument} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="origin"/></aside>;
}
