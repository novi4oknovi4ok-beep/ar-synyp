export function validateLessonCover(cover:any,lessonId?:string){
 if(cover===undefined)return;
 if(!cover||typeof cover.enabled!=='boolean'||(cover.period!==undefined&&cover.period!==null&&(!Number.isInteger(cover.period)||cover.period<1||cover.period>12)))throw new Error('Заставканың баптауларын тексеріңіз');
 if(cover.image){if(typeof cover.image!=='string')throw new Error('Мұқаба суретін жүктеңіз');const url=new URL(cover.image,'https://sabaq.local'),key=url.searchParams.get('key')||'';if(url.origin!=='https://sabaq.local'||url.pathname!=='/api/files'||!/^.+\/.+\.(png|jpe?g|webp)$/i.test(key)||(lessonId&&!key.startsWith(lessonId+'/')))throw new Error('Осы сабаққа жүктелген мұқаба суреті қажет');}
}
export function coverClock(now:number){
 const date=new Date(now),parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Almaty',weekday:'short',day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(date);
 const value=(type:string)=>parts.find(p=>p.type===type)?.value||'';
 const weekdays:Record<string,string>={Mon:'Дүйсенбі',Tue:'Сейсенбі',Wed:'Сәрсенбі',Thu:'Бейсенбі',Fri:'Жұма',Sat:'Сенбі',Sun:'Жексенбі'};
 const months=['қаңтар','ақпан','наурыз','сәуір','мамыр','маусым','шілде','тамыз','қыркүйек','қазан','қараша','желтоқсан'];
 return {time:value('hour')+':'+value('minute'),seconds:value('second').padStart(2,'0'),weekday:weekdays[value('weekday')],date:value('day')+' '+months[Number(value('month'))-1]+' '+value('year')+' жыл'};
}
