export const taskFormats=[
 {id:'text',name:'Еркін жауап',hint:'Қысқаша түсіндіру, критериймен бағалау',type:'text'},
 {id:'choice',name:'Бір дұрыс жауап',hint:'Бір нұсқаны таңдау',type:'choice'},
 {id:'multiple',name:'Бірнеше дұрыс жауап',hint:'Бірнеше нұсқаны белгілеу',type:'short'},
 {id:'truefalse',name:'Дұрыс / бұрыс',hint:'Тұжырымның дұрыстығын анықтау',type:'choice'},
 {id:'short',name:'Қысқа жауап',hint:'Сөз немесе қысқа тіркес',type:'short'},
 {id:'number',name:'Сандық жауап',hint:'Есептің сандық нәтижесі',type:'short'},
 {id:'gaps',name:'Бос орынды толтыру',hint:'Мәтіндегі жетіспейтін сөздер',type:'short'},
 {id:'matching',name:'Сәйкестендіру',hint:'Ұғымдар мен анықтамаларды жұптау',type:'short'},
 {id:'ordering',name:'Ретін анықтау',hint:'Кезеңдерді дұрыс ретке келтіру',type:'short'},
 {id:'python',name:'Mini Python IDE',hint:'Код жазу, орындау және мұғалімге жіберу',type:'text'},
 {id:'essay',name:'Эссе / толық жауап',hint:'Кеңейтілген жауап, критериймен бағалау',type:'text'},
];
export function newManualTask(format:string){const f=taskFormats.find(f=>f.id===format)||taskFormats[0];return {id:crypto.randomUUID(),source:'manual',format:f.id,type:f.type,question:'',seconds:180,maxScore:f.id==='python'?4:1,criteria:f.id==='python'?[{label:'print() командасын дұрыс қолданады',max:1},{label:'Тапсырманың шартын орындайды',max:1},{label:'Код қатесіз орындалады',max:1},{label:'Нәтижесі күтілген жауапқа сәйкес',max:1}]:f.type==='text'?[{label:'Мазмұны дұрыс және толық',max:1}]:[],reference:'',answer:'',options:f.id==='truefalse'?['Дұрыс','Бұрыс']:['','','',''],correctOptions:[],entries:[{prompt:'',answer:''},{prompt:'',answer:''}]};}
export const taskScoringPolicy='Тапсырмалар балын міндетті түрде 10-ға жеткізбе. Мұғалім сұраған балдарды дәл сақта. Промптта балл көрсетілмесе, әр сұраққа бастапқыда 1 балл бер; text критерийлерінің қосындысы сол сұрақтың maxScore мәніне тең болсын. Қалған баллды мұғалім сабақта өзі қосады. Бұрын сақталған немесе Word құжатында көрсетілген балдарды қайта есептеме.';
const norm=(s:any)=>String(s).trim().toLocaleLowerCase().replace(/\s+/g,' ');
export function structuredAnswer(t:any){
 if(t.format==='multiple')return JSON.stringify([...(t.correctOptions||[])].sort());
 if(t.format==='matching'||t.format==='gaps')return JSON.stringify((t.entries||[]).map((e:any)=>e.answer));
 if(t.format==='ordering')return JSON.stringify(t.options||[]);
 return t.answer;
}
export function formatIssues(t:any):string[]{
 const errors:string[]=[];if(!t.format)return errors;
 const f=taskFormats.find(f=>f.id===t.format);if(!f||f.type!==t.type)return ['Тапсырманың түрі қате.'];
 if(t.format==='python'&&t.starterCode!==undefined&&(typeof t.starterCode!=='string'||t.starterCode.length>5000))errors.push('Бастапқы код 5000 таңбадан аспауы керек.');
 if(['multiple','ordering'].includes(t.format)&&(!Array.isArray(t.options)||t.options.length<2||t.options.length>8||t.options.some((x:any)=>typeof x!=='string'||!x.trim())||new Set(t.options).size!==t.options.length))errors.push('2–8 қайталанбайтын нұсқа енгізіңіз.');
 if(t.format==='multiple'&&(!Array.isArray(t.correctOptions)||!t.correctOptions.length||new Set(t.correctOptions).size!==t.correctOptions.length||t.correctOptions.some((x:any)=>!t.options?.includes(x))))errors.push('Дұрыс нұсқаларды белгілеңіз.');
 if(['gaps','matching'].includes(t.format)&&(!Array.isArray(t.entries)||t.entries.length<1||t.entries.length>8||t.entries.some((e:any)=>typeof e.prompt!=='string'||!e.prompt.trim()||e.prompt.length>1200||typeof e.answer!=='string'||!e.answer.trim()||e.answer.length>1200)))errors.push('Әр жолдың мәтіні мен дұрыс жауабын толтырыңыз (1–8 жол).');
 if(t.format==='matching'&&new Set(t.entries?.map((e:any)=>e.answer)).size!==t.entries?.length)errors.push('Сәйкестендірудегі жауаптар қайталанбауы керек.');
 if(t.format==='number'&&(!String(t.answer).trim()||!Number.isFinite(Number(String(t.answer).replace(',','.')))))errors.push('Дұрыс сандық жауап енгізіңіз.');
 return errors;
}
export function publicFormat(t:any){
 return {format:t.format,...(t.format==='python'?{starterCode:t.starterCode}:{}),...(['gaps','matching'].includes(t.format)?{prompts:t.entries.map((e:any)=>e.prompt)}:{}),...(t.format==='matching'?{options:t.entries.map((e:any)=>e.answer).sort()}:{}),...(t.format==='ordering'?{options:[...t.options].sort()}:{} )};
}
export function gradeFormat(t:any,value:string):boolean|null{
 if(t.format==='number')return value.trim()!==''&&Number.isFinite(Number(value.replace(',','.')))&&Number(value.replace(',','.'))===Number(String(t.answer).replace(',','.'));
 if(!['multiple','matching','gaps','ordering'].includes(t.format))return null;
 let answers:any;try{answers=JSON.parse(value);}catch{throw new Error('Жауап құрылымы қате');}
 if(!Array.isArray(answers)||answers.length>8||answers.some(x=>typeof x!=='string'||x.length>1200))throw new Error('Жауап құрылымы қате');
 if(t.format==='multiple'){if(!answers.length||new Set(answers).size!==answers.length||answers.some(x=>!t.options.includes(x)))throw new Error('Жауап нұсқаларын таңдаңыз');return JSON.stringify([...answers].sort())===structuredAnswer(t);}
 if(t.format==='ordering'&&(answers.length!==t.options.length||new Set(answers).size!==answers.length||answers.some(x=>!t.options.includes(x))))throw new Error('Барлық кезеңді ретімен орналастырыңыз');
 const correct=t.format==='ordering'?t.options:t.entries.map((e:any)=>e.answer);if(answers.length!==correct.length||answers.some(x=>!x.trim()))throw new Error('Барлық жолды толтырыңыз');
 return answers.every((x,i)=>norm(x)===norm(correct[i]));
}
export function pythonAnswer(text:string){
 try{const p=JSON.parse(text);if(typeof p?.code==='string'&&p.code.trim()&&p.code.length<=5000&&typeof p.output==='string'&&p.output.length<=4500&&typeof p.failed==='boolean'&&(p.note===undefined||typeof p.note==='string'&&p.note.length<=1000))return {code:p.code,output:p.output,failed:p.failed,note:p.note||''};}catch{}
 return null;
}
export function displayStructuredAnswer(t:any,text:string){if(t?.format==='python'){const p=pythonAnswer(text);if(p)return 'main.py\n'+p.code+'\n\n'+(p.failed?'Қате':'Нәтиже')+'\n'+(p.output||'—')+(p.note?'\n\nТүсіндірме\n'+p.note:'');}if(!['multiple','matching','gaps','ordering'].includes(t.format))return text;try{const a=JSON.parse(text);return Array.isArray(a)?a.map((s,i)=>`${i+1}. ${s}`).join('\n'):text;}catch{return text;}}
