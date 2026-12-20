export const normalizeAnswer=(s:string)=>s.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g,' ');
export const normalizeWritten=(s:string)=>s.normalize('NFC').replace(/\r\n/g,'\n').trim();
export function materialLanguage(task:any){const s=[task.question,task.reference,...(task.criteria||[]).map((c:any)=>c.label)].join(' ');return /[әғқңөұүһі]/i.test(s)?'kk':/[а-яё]/i.test(s)?'ru':'en';}
export function gradingText(t:any,kind:'correct'|'wrong'|'pending'|'unavailable',answer=''){const lang=materialLanguage(t);const texts:any={kk:{correct:'Дұрыс жауап. Дескрипторлар орындалды.',wrong:`Дұрыс жауап: ${answer}`,pending:'Жауап қабылданды. Дескрипторлар бойынша автоматты тексеру жүріп жатыр.',unavailable:'Жауап қабылданды. Мұғалім тексеруін күтуде.'},ru:{correct:'Верно. Дескрипторы выполнены.',wrong:`Правильный ответ: ${answer}`,pending:'Ответ принят. Идёт автоматическая проверка по дескрипторам.',unavailable:'Ответ принят. Ожидается проверка учителя.'},en:{correct:'Correct. The assessment criteria are met.',wrong:`Correct answer: ${answer}`,pending:'Answer received. Automatic assessment against the rubric is in progress.',unavailable:'Answer received. Awaiting teacher review.'}};return texts[lang][kind];}
export function exactReferenceGrade(t:any,text:string){
 if(t.type!=='text'||!t.reference?.trim()||normalizeWritten(text)!==normalizeWritten(t.reference))return null;
 if(!t.criteria?.length||t.criteria.some((c:any)=>!c.label?.trim()||!Number.isInteger(c.max)||c.max<1)||t.criteria.reduce((s:number,c:any)=>s+c.max,0)!==t.maxScore)return null;
 return {score:t.maxScore,feedback:gradingText(t,'correct'),method:'auto'};
}
export function gradingContext(t:any){return JSON.stringify({question:t.question,context:t.context||'',criteria:t.criteria,reference:t.reference||'',languagePolicy:'Keep all source material and feedback in the original task language. Never translate.',maxScore:t.maxScore});}
