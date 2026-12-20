export function validateVideos(videos:any,lessonId?:string){
 if(videos===undefined)return;
 if(!Array.isArray(videos)||videos.length>20)throw new Error('Ең көбі 20 видеоматериал');
 const ids=new Set();for(const v of videos){if(typeof v.id!=='string'||!v.id||ids.has(v.id)||typeof v.name!=='string'||!v.name.trim()||v.name.length>120||typeof v.url!=='string')throw new Error('Видеоның атауын тексеріңіз');ids.add(v.id);const url=new URL(v.url,'https://sabaq.local');const key=url.searchParams.get('key')||'';if(url.origin!=='https://sabaq.local'||url.pathname!=='/api/files'||!/^.+\/(.+)\.(mp4|webm)$/.test(key)||(lessonId&&!key.startsWith(lessonId+'/')))throw new Error('Осы сабаққа жүктелген видео қажет');}
}
export function mediaPosition(media:any,now=Date.now()){return Math.max(0,Number(media?.position||0)+(media?.playing?Math.max(0,now-Number(media.changedAt||now))/1000:0));}
export function videoCommand(videos:any[],previous:any,b:any,now=Date.now()){
 if(b.command==='stop')return null;
 if(!['play','pause','seek'].includes(b.command))throw new Error('Видео командасы қате');
 const video=videos.find(v=>v.id===b.videoId);if(!video)throw new Error('Видео табылмады');
 if(b.position!==undefined&&(!Number.isFinite(b.position)||b.position<0||b.position>86400))throw new Error('Видео уақыты қате');
 const same=previous?.videoId===video.id;
 return {videoId:video.id,position:b.position??(same?mediaPosition(previous,now):0),playing:b.command==='play'||(b.command==='seek'&&same&&previous.playing===true),changedAt:now};
}
