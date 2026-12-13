// Қолды тану (MediaPipe HandLandmarker) — тек бір, ең жақын қол
import { FilesetResolver, HandLandmarker } from '../vendor/mp/vision_bundle.mjs';

const CONN = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

export class HandTracker {
  constructor(video, overlay) {
    this.video = video; this.overlay = overlay; this.ctx = overlay.getContext('2d');
    this.ready = false; this.enabled = true;
    this.state = { present: false, x: 0, y: 0, pinch: false, pinchAmt: 0, scale: 0, roll: 0, open: false };
    this.lastTs = -1; this.lostFrames = 0; this.smooth = null;
    this.minSize = 0.12; // экран биіктігіне шаққандағы ең аз қол өлшемі (тек жақын қол)
  }
  async init(base = './vendor/') {
    const fs = await FilesetResolver.forVisionTasks(base + 'mp');
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: base + 'hand_landmarker.task', delegate },
      runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.5,
    });
    try { this.lm = await HandLandmarker.createFromOptions(fs, opts('GPU')); }
    catch (e) { console.warn('GPU delegate failed, CPU', e); this.lm = await HandLandmarker.createFromOptions(fs, opts('CPU')); }
    this.ready = true;
  }
  // Видео координатасын экран пикселіне (object-fit: cover)
  map(lx, ly) {
    const W = this.overlay.width, H = this.overlay.height;
    const vw = this.video.videoWidth, vh = this.video.videoHeight;
    const s = Math.max(W / vw, H / vh); const dw = vw * s, dh = vh * s;
    return [lx * dw + (W - dw) / 2, ly * dh + (H - dh) / 2, s];
  }
  update(now) {
    const st = this.state;
    const ctx = this.ctx; ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    if (!this.ready || !this.enabled || this.video.readyState < 2) { st.present = false; return st; }
    if (now <= this.lastTs) now = this.lastTs + 1;
    this.lastTs = now;
    let res;
    try { res = this.lm.detectForVideo(this.video, now); } catch (e) { st.present = false; return st; }
    const lms = res && res.landmarks && res.landmarks[0];
    if (!lms) { if (++this.lostFrames > 4) { st.present = false; st.pinch = false; this.smooth = null; } return st; }
    const P = lms.map((p) => this.map(p.x, p.y));
    const H = this.overlay.height;
    const dist = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
    const palm = dist(0, 9) + 1e-3;
    // Тек жақын қолды қабылдау: алыстағы кішкентай қолдар еленбейді
    if (palm / H < this.minSize * 0.45) { if (++this.lostFrames > 4) { st.present = false; st.pinch = false; } return st; }
    this.lostFrames = 0;
    const pinchRatio = dist(4, 8) / palm;
    // гистерезис – шымшу тұрақты болуы үшін
    if (!st.pinch && pinchRatio < 0.32) st.pinch = true;
    else if (st.pinch && pinchRatio > 0.5) st.pinch = false;
    st.pinchAmt = Math.max(0, Math.min(1, (0.7 - pinchRatio) / 0.4));
    // Курсор: бас бармақ пен сұқ саусақтың ортасы
    const cx = (P[4][0] + P[8][0]) / 2, cy = (P[4][1] + P[8][1]) / 2;
    const roll = Math.atan2(P[17][1] - P[5][1], P[17][0] - P[5][0]);
    const sc = palm / H;
    if (!this.smooth) this.smooth = { x: cx, y: cy, s: sc, r: roll };
    const k = 0.55; const sm = this.smooth;
    sm.x += (cx - sm.x) * k; sm.y += (cy - sm.y) * k; sm.s += (sc - sm.s) * 0.3;
    let dr = roll - sm.r; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); sm.r += dr * 0.4;
    // Ашық алақан: барлық саусақ ұштары білектен алыс
    const ext = [8, 12, 16, 20].every((i, j) => dist(i, 0) > dist([6, 10, 14, 18][j], 0) * 1.1);
    Object.assign(st, { present: true, x: sm.x, y: sm.y, scale: sm.s, roll: sm.r, open: ext && !st.pinch });
    this.draw(P, st);
    return st;
  }
  draw(P, st) {
    const ctx = this.ctx; const dpr = this.overlay.width / this.overlay.clientWidth;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = st.pinch ? 'rgba(255,220,80,0.85)' : 'rgba(80,230,255,0.7)';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12 * dpr; ctx.lineWidth = 3 * dpr;
    ctx.beginPath();
    for (const [a, b] of CONN) { ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const i of [4, 8, 12, 16, 20]) { ctx.beginPath(); ctx.arc(P[i][0], P[i][1], 4 * dpr, 0, 7); ctx.fill(); }
    // курсор сақинасы
    ctx.lineWidth = 3 * dpr; ctx.strokeStyle = st.pinch ? '#ffd84d' : '#5ff0ff';
    const r = (st.pinch ? 10 : 18 - st.pinchAmt * 8) * dpr;
    ctx.beginPath(); ctx.arc(st.x, st.y, r, 0, 7); ctx.stroke();
    ctx.restore();
  }
}
