// AR Сынып пәндері: мұғалім Live сабақта оқушыларға AR кеңістігін ашады.
export const AR_SUBJECTS=[
 {id:'bio',name:'Биология',icon:'🧬',tagline:'Қаңқа · Жасуша · ДНҚ'},
 {id:'chem',name:'Химия',icon:'⚗️',tagline:'Реактивтер · Реакциялар'},
 {id:'phys',name:'Физика',icon:'⚛️',tagline:'Тәжірибелер'},
 {id:'info',name:'Информатика',icon:'💻',tagline:'Компьютер ішінде'},
 {id:'math',name:'Математика',icon:'📐',tagline:'3D геометрия · Сызу'},
] as const;
export type ArSubjectId=typeof AR_SUBJECTS[number]['id'];
export const arSubject=(id:any)=>AR_SUBJECTS.find(s=>s.id===id)||null;
export const arKey=(lessonId:string)=>'lesson-ar:'+lessonId;
/** Сабақ пәнінің атауынан AR пәнін болжау (мұғалімге алдымен ұсыну үшін). */
export function guessArSubject(subject:string):ArSubjectId|null{
 const s=(subject||'').toLowerCase();
 if(/биол|bio|жаратылыс/.test(s))return 'bio';
 if(/хим|chem/.test(s))return 'chem';
 if(/физ|phys/.test(s))return 'phys';
 if(/информ|info|computer|python/.test(s))return 'info';
 if(/матем|геом|алгеб|math/.test(s))return 'math';
 return null;
}
/** Оқушы/тақта ашатын AR бетінің сілтемесі. */
export function arUrl(subject:string,opts:{demo?:boolean}={}){return `/ar/?subject=${encodeURIComponent(subject)}&from=sabaq${opts.demo?'&demo':''}`;}
