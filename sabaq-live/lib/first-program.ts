// The 19-page lesson deck is the source of truth for this existing lesson.
export const firstProgramId='7913b2cb-82f5-4f8a-9931-e4e50e6315ec';
const rubric=(...labels:string[])=>labels.map(label=>({label,max:1}));
const free=(id:string,group:string,question:string,seconds:number,groupSeconds=seconds)=>({id,group,question,seconds,groupSeconds,type:'text',format:'text',maxScore:0,criteria:[]});
const choice=(id:string,group:string,question:string,options:string[],answer:string,seconds=60)=>({id,group,question,options,answer,seconds,type:'choice',format:'choice',maxScore:0,criteria:[]});
const teamGroup='Python Challenge';
const names=['Python','Debug','Logic'];
const teamIds=['python-team','debug-team','logic-team'];
const teamPrompts=[
 'PYTHON · Таныстыру коды\nprint() арқылы өз тобыңды таныстыратын программа жаз.',
 'DEBUG · Жұлдызшамен үлгі\nprint() арқылы үш жолға *, ***, ***** жұлдызшаларын шығар.',
 'LOGIC · Мәтін + арифметика\nprint() арқылы «2 + 3» мәтінін және 2 + 3 есебінің нәтижесін бөлек жолдарға шығар.',
];
const teamChecks=[
 'Тексеру сұрағы: таныстыру мәтінін экранға қандай команда шығарады?',
 'Тексеру сұрағы: әр жұлдызша үлгісін жаңа жолға шығару үшін не істедіңдер?',
 'Тексеру сұрағы: мәтін мен арифметикалық өрнектің нәтижесі неге әртүрлі шықты?',
];
const warmup=[
 'Программа деген не?','Кодты кім жазады?','Python дегеніміз не?','IDE не үшін қажет?','Экранға мәтінді қалай шығарамыз?',
];
const extra=[
 ...warmup.map((q,i)=>free('first-warmup-'+(i+1),'Ой қозғау',q,60,300)),
 choice('first-predict','Нәтижені болжа','Мәтін бе, әлде есеп пе? Екі жолдың нәтижесін таңда.\n\nprint(2 + 3)\nprint("2 + 3")',['5 және 2 + 3','5 және 5','Қате'],'5 және 2 + 3'),
 ...teamChecks.map((q,i)=>({...free('first-team-check-'+i,teamGroup,names[i]+' · '+q,600),teamSlot:i})),
 ...['print() командасы не істейді?','print("2+3") және print(2+3) несімен ерекшеленеді?','SyntaxError нені білдіреді?'].map((q,i)=>free('first-exit-'+(i+1),'Exit Ticket',q,60,180)),
 choice('first-reflection','Кері байланыс','Бір жауапты таңда.',['ТҮСІНДІМ','ЖАТТЫҒАМЫН','КӨМЕК КЕРЕК'],'ТҮСІНДІМ'),
];
export function syncFirstProgram(tasks:any[]):any[]{
 const marker=new Set<string>();
 const visit=(t:any):any=>{
  marker.add(t.id);
  if(t.items)return {...t,items:t.items.map(visit)};
  if(t.slideAligned)return t;
  if(t.id==='individual1')return {...t,slideAligned:true,type:'text',format:'python',group:'Жеке жұмыс',groupSeconds:480,seconds:480,maxScore:5,question:'My First Program\nТелефоннан кодты жаз → іске қос → нәтижені жібер.\n\nprint("Hello!")\nprint("My name is ...")\nprint(23 + 54)',criteria:rubric('print() синтаксисі дұрыс','Мәтін экранға шығады','Өзі туралы мәлімет жазады','23 + 54 = 77 нәтижесін алады','Жұмыс істейтін кодын жібереді'),preparedFeedback:undefined};
  if(t.id==='pair1')return {...t,slideAligned:true,type:'text',format:'python',group:'Жұптық жұмыс',groupSeconds:420,seconds:420,maxScore:2,question:'Find the Bug\nЕкі қатені тап, кодты түзет және телефоныңнан жібер.\n\nprint(helloworld)\nprint("Game Over"',starterCode:'print(helloworld)\nprint("Game Over"',criteria:rubric('Бірінші қатені түзету','Екінші қатені түзету'),preparedFeedback:undefined};
  const i=teamIds.indexOf(t.id);
  if(i>=0)return {...t,slideAligned:true,type:'text',format:'python',group:teamGroup,groupSeconds:600,seconds:600,maxScore:3,teamSlot:i,leaderOnly:true,question:teamPrompts[i],criteria:rubric('Код тапсырма шартына сай','Программа дұрыс орындалады','Шешімді түсіндіреді, бәрі қатысады'),preparedFeedback:undefined};
  return t;
 };
 return [...tasks.map(visit),...extra.filter(t=>!marker.has(t.id)).map(t=>({...t,slideAligned:true}))];
}
export function firstProgramVisible(task:any,teams:any[],studentId:string){
 if(task.teamSlot===undefined)return true;
 const members=teams[task.teamSlot]?.members;
 return !!(task.leaderOnly?members?.[0]?.id===studentId:members?.some((p:any)=>p.id===studentId));
}
