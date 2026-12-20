// Only this published, non-personal teaching bundle may use static delivery.
// Lesson access is checked by /api/files before this mapping is considered.
export const authorProgramBundle='sabaq-author-program-2026-v1';
export function authorProgramAsset(key:string,lesson:any):string|null{
 let content:any;try{content=typeof lesson.content==='string'?JSON.parse(lesson.content):lesson.content;}catch{return null;}
 if(content?.materialBundle!==authorProgramBundle)return null;
 const files:Record<string,string>={'author-program-slides.pdf':'slides.pdf','author-program-cover.webp':'cover.webp','author-program-intro.mp4':'intro.mp4'};
 const name=key.startsWith(lesson.id+'/')?key.slice(lesson.id.length+1):'';
 return files[name]?'/author-program-2026/'+files[name]:null;
}
