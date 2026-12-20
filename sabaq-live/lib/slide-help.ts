export type HelpStatus = 'open' | 'active' | 'awaiting' | 'resolved';
export type HelpRequest = {
  id: string; userId: string; name: string; slideIndex: number; slideKey: string;
  x: number; y: number; region: string; status: HelpStatus; manual: boolean;
  createdAt: number; updatedAt: number; addressedAt?: number; resolvedAt?: number;
};
export type HelpFocus = {
  id: string; slideIndex: number; slideKey: string; x: number; y: number;
  requestIds: string[]; teacherSlide: number; startedAt: number;
};
export type HelpState = { revision: number; requests: HelpRequest[]; focus: HelpFocus | null; ops: string[] };
export const blankHelp = (): HelpState => ({ revision: 0, requests: [], focus: null, ops: [] });

// Content fingerprint binds a question to its original slide, even after navigation.
export function helpSlideKey(slide: any, index: number) {
  const content = JSON.stringify([index, slide?.pdf, slide?.page, slide?.image, slide?.title, slide?.body, slide?.code, slide?.aspect]);
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) hash = Math.imul(hash ^ content.charCodeAt(i), 16777619);
  return `${index}-${(hash >>> 0).toString(36)}`;
}
export const helpRegion = (x: number, y: number) => `${Math.min(5, Math.floor(x * 6))}:${Math.min(3, Math.floor(y * 4))}`;
export function helpGroups(requests: HelpRequest[]) {
  const groups = new Map<string, HelpRequest[]>();
  for (const request of requests.filter(r => r.status === 'open')) {
    const key = request.slideKey + ':' + request.region;
    groups.set(key, [...(groups.get(key) || []), request]);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length || a[0].createdAt - b[0].createdAt);
}
export function finishHelp(state: HelpState, now: number) {
  if (!state.focus) return false;
  for (const request of state.requests) {
    if (state.focus.requestIds.includes(request.id) && request.status === 'active') {
      request.status = 'awaiting'; request.updatedAt = now;
    }
  }
  state.focus = null;
  return true;
}
export function helpCommand(state: HelpState, command: any, actor: { id: string; name: string; teacher: boolean }, lesson: any, now: number) {
  const fail = (message = 'Әрекет жарамсыз'): never => { throw new Error(message); };
  if (command.action === 'ask') {
    const { slideIndex, slideKey, x, y } = command;
    const slide = lesson.content.slides[slideIndex];
    if (!Number.isInteger(slideIndex) || !slide || slideKey !== helpSlideKey(slide, slideIndex)) fail('Слайд жаңарды. Терезені қайта ашыңыз.');
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) fail('Слайдтағы орынды белгілеңіз.');
    const region = helpRegion(x, y), requestId = actor.id + ':' + slideKey + ':' + region;
    const previous = state.requests.find(r => r.id === requestId);
    if (previous && previous.status !== 'resolved') return;
    if (previous) state.requests = state.requests.filter(r => r.id !== previous.id);
    if (state.requests.length >= 1000) state.requests = state.requests.filter(r => r.status !== 'resolved');
    if (state.requests.length >= 1000) fail('Көмек кезегі толды. Мұғалімге хабарлаңыз.');
    state.requests.push({ id: requestId, userId: actor.id, name: actor.name, slideIndex, slideKey, x, y, region, status: 'open', manual: actor.teacher, createdAt: now, updatedAt: now });
    return;
  }
  const request = state.requests.find(r => r.id === command.requestId);
  if (command.action === 'respond') {
    if (!request || (request.userId !== actor.id && !(actor.teacher && request.manual))) return fail('Бұл сұраққа жауап беруге рұқсат жоқ.');
    if (!['active', 'awaiting'].includes(request.status)) fail('Сұрақтың күйі жаңарды.');
    if (typeof command.understood !== 'boolean') fail();
    request.status = command.understood ? 'resolved' : 'open';
    request.updatedAt = now;
    if (command.understood) request.resolvedAt = now;
    return;
  }
  if (!actor.teacher) fail('Мұғалім рұқсаты қажет.');
  if (command.action === 'finish') {
    if (state.focus && state.focus.id !== command.focusId) fail('Талдау жаңарды.');
    finishHelp(state, now);
    return;
  }
  if (command.action === 'focus') {
    if (!request || request.status !== 'open') return fail('Сұрақтың күйі жаңарды.');
    if (lesson.task >= 0 || lesson.hasMedia) fail('Талдау үшін тапсырманы немесе видеоны жабыңыз.');
    if (helpSlideKey(lesson.content.slides[request.slideIndex], request.slideIndex) !== request.slideKey) fail('Слайд жаңарды.');
    finishHelp(state, now);
    const group = state.requests.filter(r => r.slideKey === request.slideKey && r.region === request.region && r.status === 'open');
    state.focus = { id: command.op, slideIndex: request.slideIndex, slideKey: request.slideKey, x: group.reduce((sum, r) => sum + r.x, 0) / group.length, y: group.reduce((sum, r) => sum + r.y, 0) / group.length, requestIds: group.map(r => r.id), teacherSlide: lesson.slide, startedAt: now };
    for (const r of group) { r.status = 'active'; r.addressedAt = now; r.updatedAt = now; }
    return;
  }
  fail();
}
