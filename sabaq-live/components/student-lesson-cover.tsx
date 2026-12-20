import {UIText} from "./ui-language";
import {Brand,BrandGeometry} from './brand';
import type {CSSProperties} from 'react';
import {Atom,BookOpen,Braces,CalendarDays,Clock,Dumbbell,FlaskConical,Globe2,Languages,Leaf,Music2,Palette,Pi,ScrollText} from 'lucide-react';

const themes=[
 {key:'code',match:/python|пайтон|информат|программ|бағдарлам|алгоритм|html|css|sql|javascript|компьютер|робот/,icon:Braces,accent:'#65d6ff',soft:'#14345e'},
 {key:'chemistry',match:/химия|химиялық|химичес|молекул|реакци/,icon:FlaskConical,accent:'#b7a4ff',soft:'#302657'},
 {key:'physics',match:/физика|физикалық|электр|механик|оптика|энергия/,icon:Atom,accent:'#ffcf70',soft:'#433521'},
 {key:'math',match:/математ|алгебра|геометр|теңдеу|арифмет|тригонометр|функция|ықтимал/,icon:Pi,accent:'#9abaff',soft:'#24376a'},
 {key:'biology',match:/биолог|өсімдік|жануар|жасуша|эколог|табиғат|анатоми/,icon:Leaf,accent:'#8de1b5',soft:'#183e36'},
 {key:'geography',match:/географ|материк|мұхит|климат|құрлық|астроном|ғалам/,icon:Globe2,accent:'#77e0db',soft:'#183e48'},
 {key:'history',match:/тарих|истори|өркениет|ежелгі|құқық|қоғамтану/,icon:ScrollText,accent:'#ffcd91',soft:'#463323'},
 {key:'literature',match:/әдебиет|литератур|поэзия|ақын|өлең|роман/,icon:BookOpen,accent:'#ffc2d8',soft:'#45283e'},
 {key:'language',match:/тілі|тілінде|язык|english|қазақша|граммати|ағылшын|орыс тілі/,icon:Languages,accent:'#c6baff',soft:'#332952'},
 {key:'art',match:/өнер|сурет|көркем|дизайн|технология/,icon:Palette,accent:'#ffb69a',soft:'#4a2d38'},
 {key:'music',match:/музык|әуен|ән сабағы/,icon:Music2,accent:'#c3abff',soft:'#36264f'},
 {key:'sport',match:/дене шынықтыру|спорт|физкультур/,icon:Dumbbell,accent:'#cbe886',soft:'#304026'},
];
const general={key:'general',icon:BookOpen,accent:'#9abaff',soft:'#20355d'};
export function getLessonTheme(subject:string,topic:string){const topicText=topic.normalize('NFKC').toLowerCase(),subjectText=subject.normalize('NFKC').toLowerCase();return themes.find(t=>t.match.test(subjectText))||themes.find(t=>t.match.test(topicText))||general;}
export function lessonThemeStyle(subject:string,topic:string):CSSProperties {const theme=getLessonTheme(subject,topic);return {'--lesson-accent':theme.accent,'--lesson-soft':theme.soft} as CSSProperties;}

export function StudentLessonCover({lesson,current,date,onResults}:{lesson:any,current:any,date:string,onResults:()=>void}){
 const theme=getLessonTheme(lesson.subject,lesson.topic),Icon=theme.icon,finished=lesson.status==='finished',running=lesson.status==='running';
 const scheduled=current?.lesson_id===lesson.id,coverImage=lesson.content?.cover?.image||lesson.content?.slides?.[0]?.image;
 return <section className={`student-cover theme-${theme.key}`} style={lessonThemeStyle(lesson.subject,lesson.topic)} aria-labelledby="student-lesson-title">
  <BrandGeometry/>{coverImage&&<img className="student-cover-image" src={coverImage} alt=""/>}
  <div className="student-cover-top"><Brand variant="mark"/><span className="student-cover-subject"><Icon size={22}/>{lesson.subject}</span><span className="student-cover-class">{lesson.class_name}</span></div>
  <div className="student-cover-body"><span className="student-cover-icon" aria-hidden="true"><Icon strokeWidth={1.3}/></span><span className="student-cover-status">{finished?'САБАҚ АЯҚТАЛДЫ':running?'АҒЫМДАҒЫ САБАҚ':'БҮГІНГІ САБАҚ'}</span><h1 id="student-lesson-title">{lesson.topic}</h1><div className="student-cover-meta"><span><CalendarDays size={17}/>{date}</span><span><Clock size={17}/>{scheduled?`${current.period}-сабақ · ${current.start}–${current.end}`:'Сынақ сабағы'}</span></div></div>
  <div className="student-cover-bottom"><div><b>{finished?'Сабақтағы нәтижелеріңіз дайын':running?'Тапсырманы күтеміз':'Сабақтың басталуын күтеміз'}</b><p>{finished?'Бағалар мен кері байланысты көре аласыз.':'Мұғалім тапсырма бергенде, сұрақ пен таймер осы экранда ашылады.'}</p></div>{finished&&<button className="student-cover-results" onClick={onResults}><UIText text="Нәтижелерімді көру"/></button>}</div>
 </section>;
}
