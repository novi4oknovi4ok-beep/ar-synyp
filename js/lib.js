// Ортақ көмекші функциялар: голограмма материалдары, мәтін панельдері, бөлшектер
import * as THREE from '../vendor/three.module.js';

export { THREE };

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- Материалдар ----------
export function holoMat(color = 0x33e1ff, opacity = 0.35) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
export function stdMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...opts });
}
export function glassMat(color = 0xbfe9ff, opacity = 0.22) {
  return new THREE.MeshStandardMaterial({
    color, transparent: true, opacity, roughness: 0.05, metalness: 0.0,
    depthWrite: false, side: THREE.DoubleSide, emissive: 0x112233, emissiveIntensity: 0.3,
  });
}
export function edgeLines(geo, color = 0x7ff6ff, opacity = 0.9, threshold = 20) {
  const g = new THREE.EdgesGeometry(geo, threshold);
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

// Голограмма scan-line шейдері (мәзір панельдеріне)
export function holoPanelMat(texture, color = new THREE.Color(0x33e1ff)) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { map: { value: texture }, uTime: { value: 0 }, uColor: { value: color }, uHover: { value: 0 }, uAlpha: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform sampler2D map; uniform float uTime; uniform vec3 uColor; uniform float uHover; uniform float uAlpha; varying vec2 vUv;
      void main(){
        vec4 t = texture2D(map, vUv);
        float scan = 0.85 + 0.15*sin(vUv.y*220.0 - uTime*6.0);
        float sweep = smoothstep(0.0,0.08, 0.04-abs(fract(vUv.y*0.5 - uTime*0.25)-0.5+0.0))*0.6;
        vec2 d = min(vUv, 1.0-vUv); float edge = 1.0 - smoothstep(0.0, 0.025, min(d.x,d.y));
        vec3 base = uColor*(0.10+0.25*uHover);
        vec3 col = base + t.rgb*t.a + uColor*edge*(0.9+uHover) + uColor*sweep*0.3;
        float a = (0.35 + 0.25*uHover)*scan + t.a*0.9 + edge;
        gl_FragColor = vec4(col*scan, clamp(a,0.0,1.0)*uAlpha);
      }`,
  });
}

// ---------- Мәтін ----------
export const FONT = '-apple-system, "SF Pro Display", "Segoe UI", Roboto, Arial, sans-serif';

export function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
    }
    out.push(line);
  }
  return out;
}

// Канваспен мәтін текстурасы бар панель жасайды
export function makeCanvasTexture(draw, w = 512, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.userData = { canvas: c, ctx };
  return tex;
}

// Голограммалы түйме: ішінде белгі (emoji) және мәтін
export function makeHoloButton({ icon = '', label = '', sub = '', w = 0.3, h = 0.16, color = 0x33e1ff, onPress }) {
  const col = new THREE.Color(color);
  const tex = makeCanvasTexture((ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.shadowColor = '#' + col.getHexString(); ctx.shadowBlur = 18;
    if (icon) { ctx.font = `${Math.round(H * 0.42)}px ${FONT}`; ctx.fillText(icon, W / 2, H * (label ? 0.36 : 0.5)); }
    if (label) {
      let fs = Math.round(H * (icon ? 0.2 : 0.32));
      ctx.font = `700 ${fs}px ${FONT}`;
      while (ctx.measureText(label).width > W * 0.9 && fs > 10) { fs -= 2; ctx.font = `700 ${fs}px ${FONT}`; }
      ctx.fillText(label, W / 2, icon ? H * 0.74 : H * (sub ? 0.4 : 0.5));
    }
    if (sub) { ctx.font = `${Math.round(H * 0.13)}px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillText(sub, W / 2, H * 0.9); }
  }, 512, Math.round(512 * h / w));
  const mat = holoPanelMat(tex, col);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.userData.interactive = true;
  mesh.userData.isButton = true;
  mesh.userData.onPress = onPress;
  mesh.userData.holo = mat;
  return mesh;
}

// Ақпарат панелі (кеңістікте қалқып тұратын карта)
export function makeInfoPanel(title, body, { w = 0.46, color = 0x33e1ff } = {}) {
  const col = new THREE.Color(color);
  const W = 768;
  const tmp = document.createElement('canvas').getContext('2d');
  tmp.font = `30px ${FONT}`;
  const lines = wrapLines(tmp, body, W - 60);
  const H = Math.min(1100, 110 + lines.length * 40 + 30);
  const tex = makeCanvasTexture((ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(10,30,50,0.88)'); g.addColorStop(1, 'rgba(5,15,30,0.88)');
    ctx.fillStyle = g; roundRect(ctx, 4, 4, W - 8, H - 8, 26); ctx.fill();
    ctx.strokeStyle = '#' + col.getHexString(); ctx.lineWidth = 4; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16; ctx.stroke();
    ctx.shadowBlur = 10; ctx.fillStyle = '#fff'; ctx.font = `700 44px ${FONT}`; ctx.textBaseline = 'top';
    ctx.fillText(title, 30, 28);
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(220,245,255,0.95)'; ctx.font = `30px ${FONT}`;
    lines.forEach((l, i) => ctx.fillText(l, 30, 100 + i * 40));
  }, W, H);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * H / W), mat);
  mesh.renderOrder = 999;
  return mesh;
}

// Кішкене жазу (белгі) – әрқашан камераға қарайды
export function makeLabel(text, { size = 0.05, color = '#ffffff', bg = 'rgba(0,20,40,0.6)' } = {}) {
  const tmp = document.createElement('canvas').getContext('2d');
  tmp.font = `600 48px ${FONT}`;
  const tw = Math.ceil(tmp.measureText(text).width) + 40;
  const tex = makeCanvasTexture((ctx, W, H) => {
    if (bg) { ctx.fillStyle = bg; roundRect(ctx, 0, 0, W, H, 18); ctx.fill(); }
    ctx.font = `600 48px ${FONT}`; ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, H / 2 + 2);
  }, tw, 72);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  sp.scale.set(size * tw / 72, size, 1);
  sp.renderOrder = 998;
  return sp;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------- Бөлшектер жүйесі ----------
export class Particles {
  constructor(max = 600, { additive = true, size = 0.02 } = {}) {
    this.max = max; this.count = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.sz = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.aAlpha = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('color', this.aCol);
    g.setAttribute('size', this.aSize); g.setAttribute('alpha', this.aAlpha);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 800 } },
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC=color; vA=alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size*uScale/(-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); if(d>0.5) discard;
        float a = smoothstep(0.5,0.15,d)*vA; gl_FragColor=vec4(vC,a); }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.baseSize = size;
  }
  emit(p, v, color, { life = 1.5, size = this.baseSize, gravity = 0, drag = 0 } = {}) {
    let i = this.count < this.max ? this.count++ : Math.floor(Math.random() * this.max);
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3);
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    this.col.set([c.r, c.g, c.b], i * 3);
    this.life[i] = life; this.maxLife[i] = life; this.sz[i] = size; this.grav[i] = gravity; this.drag[i] = drag;
  }
  update(dt) {
    const sizes = this.aSize.array, alphas = this.aAlpha.array;
    for (let i = 0; i < this.count; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { // соңғымен алмастыру
        const j = --this.count;
        if (i !== j) {
          for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[j * 3 + k]; this.vel[i * 3 + k] = this.vel[j * 3 + k]; this.col[i * 3 + k] = this.col[j * 3 + k]; }
          this.life[i] = this.life[j]; this.maxLife[i] = this.maxLife[j]; this.sz[i] = this.sz[j]; this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j];
          i--;
        }
        continue;
      }
      const d = 1 - this.drag[i] * dt;
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      sizes[i] = this.sz[i]; alphas[i] = Math.min(1, f * 3);
    }
    this.points.geometry.setDrawRange(0, this.count);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSize.needsUpdate = true; this.aAlpha.needsUpdate = true;
  }
  clear() { this.count = 0; }
}

// Электр разряды (найзағай) сызығы
export function lightningPoints(a, b, segs = 14, jitter = 0.03) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    if (i > 0 && i < segs) {
      const j = jitter * Math.sin(Math.PI * t);
      p.x += (Math.random() - 0.5) * j; p.y += (Math.random() - 0.5) * j; p.z += (Math.random() - 0.5) * j;
    }
    pts.push(p);
  }
  return pts;
}

// Тегіс tween: объектті позициясына/масштабына жылжыту
export class Tweens {
  constructor() { this.list = []; }
  add(dur, fn, done) { this.list.push({ t: 0, dur, fn, done }); }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const tw = this.list[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur);
      tw.fn(easeInOut(k), k);
      if (k >= 1) { this.list.splice(i, 1); tw.done && tw.done(); }
    }
  }
  moveTo(obj, pos, dur = 0.8, done) {
    const from = obj.position.clone();
    this.add(dur, (e) => obj.position.lerpVectors(from, pos, e), done);
  }
  clear() { this.list.length = 0; }
}
