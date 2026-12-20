'use client';
import {UIText} from "./ui-language";
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, MessageCircleQuestion, Radio, Send, X, Check, LocateFixed, Users } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetClose } from './ui/sheet';
import { OriginalSlide } from './original-slide';
import { helpGroups, helpSlideKey, type HelpFocus, type HelpRequest } from '../lib/slide-help';

type Payload = { runId: string; revision: number; requests: HelpRequest[]; focus: HelpFocus | null; pointer: any; ended?: boolean };
type Command = { action: string; op?: string; [key: string]: any };

export function useSlideHelp(lesson: any, user: any, onPointer: (pointer: any) => void) {
  const [data, setData] = useState<Payload | null>(null), [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [pending, setPending] = useState<Command | null>(null);
  const callback = useRef(onPointer); callback.current = onPointer;
  const identity = `${user?.id}:${lesson?.id}:${lesson?.run_id}`, identityRef = useRef(identity); identityRef.current = identity;
  const sending = useRef(false), outbox = useRef<Command | null>(null), lastRevision = useRef(-1);
  const eligible = !!lesson?.run_id && lesson.status === 'running' && ['student', 'teacher', 'admin'].includes(user?.role);
  const url = '/api/slide-help?' + new URLSearchParams({ lesson: lesson?.id || '', run: lesson?.run_id || '' });
  const storageKey = 'sabaq-slide-help:' + identity;
  function remember(command: Command | null) {
    outbox.current = command; setPending(command);
    try { if (command) sessionStorage.setItem(storageKey, JSON.stringify(command)); else sessionStorage.removeItem(storageKey); } catch {}
  }
  function accept(value: Payload) {
    if (value.runId !== lesson?.run_id) return;
    if (value.revision >= lastRevision.current) { lastRevision.current = value.revision; setData(value); }
    setConnected(true); callback.current(value.pointer);
  }
  async function send(command: Command, retry = false): Promise<boolean> {
    if (sending.current || !eligible) return false;
    sending.current = true; setBusy(true); if (!retry) setError('');
    const captured = identity, value = { ...command, op: command.op || crypto.randomUUID() };
    const queueable = user.role === 'student' && value.action === 'ask';
    if (queueable) remember(value);
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...value, runId: lesson.run_id }), signal: AbortSignal.timeout(7000) });
      const result = await response.json() as any;
      if (captured !== identityRef.current) return false;
      if (!response.ok) {
        if (queueable && (response.status >= 500 || response.status === 409 && !result.ended)) { setConnected(false); return true; }
        if (queueable) remember(null);
        if (result.ended) callback.current(null);
        throw new Error(result.error || 'Сабақ аяқталды.');
      }
      accept(result); if (queueable) remember(null); setError(''); return true;
    } catch (cause) {
      if (captured !== identityRef.current) return false;
      if (queueable && outbox.current && !(cause instanceof Error && cause.message === 'Сабақ аяқталды.')) { setConnected(false); return true; }
      setError(cause instanceof Error ? cause.message : 'Байланысты тексеріңіз.'); return false;
    } finally { sending.current = false; if (captured === identityRef.current) setBusy(false); }
  }
  const sendRef = useRef(send); sendRef.current = send;
  useEffect(() => {
    setData(null); setConnected(false); setBusy(false); setError(''); lastRevision.current = -1; outbox.current = null; setPending(null);
    if (!eligible) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (user.role === 'student' && saved?.action === 'ask' && typeof saved.op === 'string') { outbox.current = saved; setPending(saved); }
    } catch {}
    let stopped = false, timer: ReturnType<typeof setTimeout>, controller: AbortController | null = null;
    let polling = false;
    async function poll() {
      if (stopped || polling) return;
      polling = true;
      try {
        if (document.visibilityState === 'hidden') return;
        controller = new AbortController(); const timeout = setTimeout(() => controller?.abort(), 5000);
        try {
          const response = await fetch(url, { cache: 'no-store', signal: controller.signal }), value: any = await response.json();
          if (stopped) return;
          if (!response.ok) { setConnected(false); if (response.status === 401 || response.status === 403) { remember(null); setError(value.error); } return; }
          if (value.ended) { remember(null); setConnected(false); callback.current(null); return; }
          accept(value);
          if (outbox.current && !sending.current) await sendRef.current(outbox.current, true);
        } finally { clearTimeout(timeout); }
      } catch { if (!stopped) setConnected(false); }
      finally { polling = false; if (!stopped) timer = setTimeout(poll, document.visibilityState === 'hidden' ? 2500 : user.role === 'student' ? 650 : 850); }
    }
    const resume = () => { if (document.visibilityState === 'visible') { clearTimeout(timer); void poll(); } };
    const offline = () => setConnected(false);
    void poll(); window.addEventListener('online', resume); window.addEventListener('offline', offline); document.addEventListener('visibilitychange', resume);
    return () => { stopped = true; clearTimeout(timer); controller?.abort(); window.removeEventListener('online', resume); window.removeEventListener('offline', offline); document.removeEventListener('visibilitychange', resume); };
  // Identity controls the lifetime; navigation within a lesson keeps the help session.
  }, [identity, eligible]);
  return { data: data?.runId === lesson?.run_id ? data : null, connected, busy, error, pending, send };
}
type HelpSession = ReturnType<typeof useSlideHelp>;
type Point = { x: number; y: number };

function SlidePreview({ slide, index, point, points = [], onPoint, full = false }: { slide: any; index: number; point?: Point | null; points?: Point[]; onPoint?: (point: Point) => void; full?: boolean }) {
  const [ready, setReady] = useState(!slide?.pdf && !slide?.image);
  const key = helpSlideKey(slide, index);
  useEffect(() => setReady(!slide?.pdf && !slide?.image), [key]);
  return <div className="help-slide-surface" style={{ aspectRatio: slide?.aspect || 16 / 9 }}>
    {slide?.pdf || slide?.original ? <OriginalSlide key={key} slide={slide} lightweight={!full} onReady={() => setReady(true)} /> : <div className="help-text-slide">
      <h2>{slide?.title}</h2>{slide?.body && <p>{slide.body}</p>}{slide?.code && <pre>{slide.code}</pre>}{slide?.image && <img src={slide.image} alt={slide.title || 'Слайд'} onLoad={() => setReady(true)} />}
    </div>}
    {onPoint && <button type="button" className="help-select-point" aria-label="Слайдтағы түсініксіз жерді белгілеу" disabled={!ready} onClick={event => {
      if (!event.detail) { onPoint(point || { x: .5, y: .5 }); return; }
      const box = event.currentTarget.getBoundingClientRect(); onPoint({ x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)) });
    }} onKeyDown={event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation();
      const previous = point || { x: .5, y: .5 }, dx = event.key === 'ArrowLeft' ? -.03 : event.key === 'ArrowRight' ? .03 : 0, dy = event.key === 'ArrowUp' ? -.03 : event.key === 'ArrowDown' ? .03 : 0;
      onPoint({ x: Math.max(0, Math.min(1, previous.x + dx)), y: Math.max(0, Math.min(1, previous.y + dy)) });
    }} />}
    {[...points, ...(point ? [point] : [])].map((p, i) => <span key={i} className="help-point" style={{ left: p.x * 100 + '%', top: p.y * 100 + '%' }} aria-hidden="true"><LocateFixed size={22} /></span>)}
  </div>;
}
const statusLabel = { open: 'Мұғалімге жіберілді', active: 'Бірге талқылап жатырмыз', awaiting: 'Түсінікті болды ма?', resolved: 'Түсіндім · жабылды' };

export function StudentLiveSlides({ lesson, help, cover }: { lesson: any; help: HelpSession; cover: ReactNode }) {
  const [open, setOpen] = useState(false), [index, setIndex] = useState(0), [point, setPoint] = useState<Point | null>(null);
  const focus = help.data?.focus, liveIndex = focus?.slideIndex ?? lesson.slide, slides = lesson.content.slides;
  const requests = help.data?.requests || [], shownRequests = requests.filter(r => r.status !== 'resolved').concat(requests.filter(r => r.status === 'resolved').slice(-1));
  useEffect(() => { setOpen(false); setPoint(null); }, [lesson.run_id]);
  function startQuestion() { setIndex(Math.max(0, liveIndex)); setPoint(null); setOpen(true); }
  function navigate(next: number) { setIndex(next); setPoint(null); }
  async function ask() {
    if (!point || help.busy) return;
    if (await help.send({ action: 'ask', slideIndex: index, slideKey: helpSlideKey(slides[index], index), ...point })) { setPoint(null); setOpen(false); }
  }
  return <section className="student-live-slides" aria-label="Тақтамен бірге ауысатын слайд">
    <header className="student-slide-header"><span className={'help-live-label ' + (!help.connected ? 'waiting' : '')}><Radio size={16} />{help.connected ? focus ? 'БІРГЕ ТАЛДАУ' : 'LIVE · ТАҚТАМЕН БІРГЕ' : 'БАЙЛАНЫСТЫ КҮТУДЕ'}</span><b>{liveIndex < 0 ? 'Мұқаба' : `${liveIndex + 1} / ${slides.length}`}</b></header>
    {liveIndex < 0 ? <div className="help-student-cover">{cover}</div> : <SlidePreview key={helpSlideKey(slides[liveIndex], liveIndex)} slide={slides[liveIndex]} index={liveIndex} point={focus ? { x: focus.x, y: focus.y } : null} />}
    <footer className="student-slide-footer"><span>{focus ? 'Мұғалім белгіленген үзіндіні түсіндіруде' : 'Слайд мұғаліммен бірге ауысады'}</span><button type="button" className="primary" disabled={!!help.pending} onClick={startQuestion}><MessageCircleQuestion size={18} /><UIText text="Сұрағым бар"/></button></footer>
    {help.pending && <p className="help-notice" role="status">Жіберуді күтуде. Байланыс қалпына келгенде сұрағыңыз жіберіледі.</p>}
    {help.error && <p className="error help-notice" role="alert">{help.error}</p>}
    {!!shownRequests.length && <div className="help-own-requests">{shownRequests.map(request => <article key={request.id} className={'help-request-status ' + request.status}><div><b>{request.slideIndex + 1}-слайд</b><span>{statusLabel[request.status]}</span></div>{['active', 'awaiting'].includes(request.status) && <div className="help-response-actions"><button type="button" className="outline" disabled={help.busy} onClick={() => void help.send({ action: 'respond', requestId: request.id, understood: true })}><Check size={16} /><UIText text="Түсіндім"/></button><button type="button" className="outline" disabled={help.busy} onClick={() => void help.send({ action: 'respond', requestId: request.id, understood: false })}><UIText text="Әлі сұрағым бар"/></button></div>}</article>)}</div>}
    <Sheet open={open} onOpenChange={value => { setOpen(value); if (!value) setPoint(null); }}>
      <SheetContent side="bottom" className="slide-help-sheet student-question-sheet" showCloseButton={false} onEscapeKeyDown={() => setPoint(null)}>
        <header className="help-sheet-header"><div><SheetTitle><UIText text="Қай жерін түсіндірейік?"/></SheetTitle><SheetDescription>Слайдты таңдап, түсініксіз жерін түртіңіз.</SheetDescription></div><SheetClose className="outline" aria-label="Сұрақ терезесін жабу"><X size={18} /></SheetClose></header>
        <div className="help-sheet-scroll"><div className="help-browse-status"><span>СҰРАҚ ҮШІН ҚАРАУ</span><b>Тақта қазір: {liveIndex < 0 ? 'мұқаба' : `${liveIndex + 1}-слайд`}</b></div>
          <SlidePreview key={helpSlideKey(slides[index], index)} slide={slides[index]} index={index} point={point} onPoint={setPoint} />
          <nav className="help-browse-navigation" aria-label="Сұраққа арналған слайдтар"><button type="button" className="outline" aria-label="Алдыңғы слайдты қарау" disabled={index === 0 || help.busy} onClick={() => navigate(index - 1)}><ChevronLeft size={20} /></button><label><UIText text="Слайд"/><select aria-label="Сұраққа слайд таңдау" value={index} onChange={event => navigate(Number(event.target.value))}>{slides.map((_: any, i: number) => <option key={i} value={i}>{i + 1} / {slides.length}</option>)}</select></label><button type="button" className="outline" aria-label="Келесі слайдты қарау" disabled={index >= slides.length - 1 || help.busy} onClick={() => navigate(index + 1)}><ChevronRight size={20} /></button></nav>
          <p className="help-hint">{point ? 'Белгі қойылды. Қажет болса, басқа жерін түртіңіз.' : 'Сұрақ қойғыңыз келетін жерді слайдтың өзінен белгілеңіз.'}</p>{help.error && <p className="error" role="alert">{help.error}</p>}
        </div>
        <footer className="help-sheet-footer"><SheetClose className="outline"><Radio size={16} /><UIText text="Live-қа оралу"/></SheetClose><button type="button" className="primary" disabled={!point || help.busy} onClick={() => void ask()}><Send size={17} />{help.busy ? 'Жіберілуде…' : 'Сұрақты жіберу'}</button></footer>
      </SheetContent>
    </Sheet>
  </section>;
}

export function TeacherSlideHelp({ lesson, pupils, help }: { lesson: any; pupils: any[]; help: HelpSession }) {
  const [open, setOpen] = useState(false), [selected, setSelected] = useState(''), [manual, setManual] = useState(false);
  const [pupilId, setPupilId] = useState(''), [index, setIndex] = useState(Math.max(0, lesson.slide)), [point, setPoint] = useState<Point | null>(null);
  const requests = help.data?.requests || [], groups = helpGroups(requests), pending = requests.filter(r => r.status === 'open').length;
  const chosen = groups.find(group => group.some(r => r.id === selected)) || groups[0], slideIndex = manual ? index : chosen?.[0].slideIndex;
  const slides = lesson.content.slides, focus = help.data?.focus;
  const awaiting = requests.filter(r => r.status === 'awaiting');
  return <div className="teacher-help-control"><button type="button" className={'outline help-queue-trigger ' + (pending ? 'has-questions' : '')} onClick={() => setOpen(true)}><MessageCircleQuestion size={18} /><UIText text="Сұрақтар"/><b>{pending}</b>{focus && <span>Талдау жүріп жатыр</span>}</button>
    <Sheet open={open} onOpenChange={setOpen}><SheetContent side="bottom" className="slide-help-sheet teacher-help-sheet" showCloseButton={false}>
      <header className="help-sheet-header"><div><SheetTitle>Оқушы сұрақтары · {pending}</SheetTitle><SheetDescription>Бір аймақтағы сұрақтарды бірге талқылаңыз.</SheetDescription></div><SheetClose className="outline" aria-label="Сұрақтар кезегін жабу"><X size={18} /></SheetClose></header>
      <div className="help-sheet-scroll">
        {!help.connected && <p className="help-notice" role="status">Кезекпен байланыс жаңартылуда…</p>}{help.error && <p className="error" role="alert">{help.error}</p>}
        {focus && <div className="help-active-focus"><b>{focus.slideIndex + 1}-слайд талқылануда</b><button type="button" className="primary" disabled={help.busy} onClick={() => void help.send({ action: 'finish', focusId: focus.id })}><UIText text="Талдауды аяқтау"/></button></div>}
        <div className="help-teacher-grid"><div className="help-group-list">{groups.map(group => <button type="button" key={group[0].id} className={'help-group ' + (!manual && group === chosen ? 'selected' : '')} onClick={() => { setManual(false); setSelected(group[0].id); }}><b>{group[0].slideIndex + 1}-слайд <span>{group.length} сұрақ</span></b><small>{group.map(r => r.name).join(' · ')}</small></button>)}{!groups.length && <p className="help-empty">Қазір жаңа сұрақ жоқ. Оқушылар «Сұрағым бар» арқылы белгі жібере алады.</p>}<button type="button" className="outline" onClick={() => { setManual(!manual); setIndex(Math.max(0, lesson.slide)); setPoint(null); }}><Users size={17} />{manual ? 'Кезекке қайту' : 'Құрылғысыз оқушыға сұрақ қосу'}</button></div>
          <div className="help-teacher-preview">{manual && <div className="help-manual-fields"><label><UIText text="Оқушы"/><select value={pupilId} onChange={event => setPupilId(event.target.value)}><option value="">Оқушыны таңдаңыз</option>{pupils.filter(p => p.joined).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label><UIText text="Слайд"/><select value={index} onChange={event => { setIndex(Number(event.target.value)); setPoint(null); }}>{slides.map((_: any, i: number) => <option key={i} value={i}>{i + 1}</option>)}</select></label></div>}
            {slideIndex !== undefined && <SlidePreview key={helpSlideKey(slides[slideIndex], slideIndex)} slide={slides[slideIndex]} index={slideIndex} points={manual ? [] : chosen || []} point={manual ? point : null} onPoint={manual ? setPoint : undefined} />}
            {manual ? <button type="button" className="primary wide" disabled={!pupilId || !point || help.busy} onClick={async () => { if (point && await help.send({ action: 'ask', pupilId, slideIndex: index, slideKey: helpSlideKey(slides[index], index), ...point })) { setPoint(null); setManual(false); } }}><UIText text="Сұрақты тіркеу"/></button> : chosen && <button type="button" className="primary wide" disabled={help.busy || lesson.task >= 0} onClick={async () => { if (await help.send({ action: 'focus', requestId: chosen[0].id })) setOpen(false); }}><LocateFixed size={18} />Бірге талдау · {chosen.length} сұрақ</button>}
          </div>
        </div>
        {!!awaiting.length && <section className="help-awaiting"><h3>Растауды күтуде · {awaiting.length}</h3>{awaiting.map(request => <div key={request.id}><span>{request.name} · {request.slideIndex + 1}-слайд</span>{request.manual ? <button type="button" className="outline" disabled={help.busy} onClick={() => void help.send({ action: 'respond', requestId: request.id, understood: true })}>Ауызша түсіндім деп растады</button> : <small>Оқушының жауабы күтілуде</small>}</div>)}</section>}
      </div>
      <footer className="help-sheet-footer"><span>{requests.filter(r => r.status === 'resolved').length} сұрақ түсінікті болды деп жабылды</span><SheetClose className="outline"><UIText text="Жабу"/></SheetClose></footer>
    </SheetContent></Sheet>
  </div>;
}

export function BoardSlideHelp({ lesson, help }: { lesson: any; help: HelpSession }) {
  const focus = help.data?.focus;
  if (!focus || lesson.task >= 0 || lesson.slide !== focus.teacherSlide) return null;
  const slide = lesson.content.slides[focus.slideIndex];
  if (!slide || helpSlideKey(slide, focus.slideIndex) !== focus.slideKey) return null;
  return createPortal(<section className="help-board" aria-label="Сұрақты бірге талдау"><header><span><LocateFixed size={24} />Бірге талдайық</span><b>{focus.slideIndex + 1}-слайд</b><button type="button" className="outline" disabled={help.busy} onClick={() => void help.send({ action: 'finish', focusId: focus.id })}><UIText text="Талдауды аяқтау"/></button></header><div className="help-board-viewport"><div className="help-board-zoom" style={{ transformOrigin: `${focus.x * 100}% ${focus.y * 100}%` }}><SlidePreview slide={slide} index={focus.slideIndex} full point={{ x: focus.x, y: focus.y }} /></div></div><footer>Белгіленген жерді бірге түсініп алайық</footer></section>, document.body);
}
