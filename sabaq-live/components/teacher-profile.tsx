import {featuredTeacher} from '../lib/teacher-profile';
import {Brand} from './brand';

export function TeacherProfile({compact=false}:{compact?:boolean}) {
  const t=featuredTeacher;
  return <section className={`teacher-profile-card ${compact?'teacher-profile-card--compact':''}`} aria-label="Мұғалім туралы">
    <a className="teacher-profile-portrait" href={t.photo} target="_blank" rel="noreferrer" aria-label="Мұғалімнің толық фотосын ашу">
      <img src={t.photo} alt={`${t.name} — ${t.subject} пәні мұғалімі. ${t.school}.`} width="1024" height="1280"/>
    </a>
    <div className="teacher-profile-copy"><div className="teacher-profile-kicker"><Brand variant="mark"/><span>ҰСТАЗ · SABAQ LIVE</span></div><h2>{t.name}</h2><span className="teacher-subject">{t.subject} пәні мұғалімі</span><p>{t.school}</p></div>
  </section>;
}
