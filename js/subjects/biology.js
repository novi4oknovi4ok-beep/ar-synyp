// БИОЛОГИЯ: адам қаңқасы, жануар жасушасы, ДНҚ спиралі
import { THREE, stdMat, glassMat, makeLabel } from '../lib.js';

const BONE = 0xf1e6cf;

function cylBetween(a, b, r, mat, r2 = r) {
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  const g = new THREE.CylinderGeometry(r2, r, len, 10);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

const INFO = {
  skull: ['Бас сүйек (бассүйек)', 'Миды қорғайтын 23 сүйектен тұрады. Ми сауыты мен бет бөлімінен құралады. Сүйектері тігіс арқылы қозғалмай байланысқан.'],
  jaw: ['Төменгі жақ сүйегі', 'Бас сүйектің жалғыз қозғалмалы сүйегі. Шайнау және сөйлеу кезінде қозғалады. Тістер осы сүйекке бекиді.'],
  spine: ['Омыртқа жотасы', '33–34 омыртқадан тұрады: мойын (7), кеуде (12), бел (5), сегізкөз (5) және құйымшақ. Жұлынды қорғайды, денені тік ұстайды. S-тәрізді иілісі жүрген кезде соққыны жұмсартады.'],
  rib: ['Қабырғалар', '12 жұп қабырға жүрек пен өкпені қорғайтын кеуде қуысын түзеді. Алғашқы 7 жұбы төс сүйегіне тікелей бекиді.'],
  sternum: ['Төс сүйек', 'Кеуденің алдыңғы ортасындағы жалпақ сүйек. Қабырғалар шеміршек арқылы осы сүйекке бекиді.'],
  clavicle: ['Бұғана', 'Иықты кеудемен байланыстыратын S-тәрізді сүйек. Ең жиі сынатын сүйектердің бірі.'],
  scapula: ['Жауырын', 'Арқадағы үшбұрышты жалпақ сүйек. Иық буынының бір бөлігі, көптеген бұлшықеттер бекиді.'],
  humerus: ['Тоқпан жілік (иық сүйегі)', 'Иық пен шынтақ арасындағы ұзын түтікті сүйек. Жоғарғы басы жауырынмен шар тәрізді буын түзеді.'],
  forearm: ['Кәрі жілік пен шынтақ сүйегі', 'Білекте екі сүйек бар. Кәрі жілік шынтақ сүйегінің айналасында бұрылып, алақанды төмен-жоғары бұруға мүмкіндік береді.'],
  hand: ['Қол басы', '27 сүйектен тұрады: білезік (8), алақан (5), саусақ буындары (14). Нәзік қимылдар жасауға бейімделген.'],
  pelvis: ['Жамбас сүйектері', 'Омыртқа жотасын аяқпен байланыстырады, іш қуысы ағзаларын ұстап тұрады. Денің салмағын аяққа таратады.'],
  femur: ['Ортан жілік', 'Адам денесіндегі ең ұзын әрі ең берік сүйек. Ұзындығы бойдың шамамен 1/4 бөлігіне тең.'],
  patella: ['Тізе тобығы', 'Тізе буынын алдынан қорғайтын кішкентай сүйек, сіңірдің ішінде орналасқан.'],
  shin: ['Асықты жілік пен шыбық сүйек', 'Сирақтағы екі сүйек. Асықты жілік — негізгі салмақ көтеретін сүйек.'],
  foot: ['Аяқ басы', '26 сүйектен тұрады. Табан күмбезі жүру мен жүгіру кезінде серіппе сияқты жұмыс істейді.'],
  membrane: ['Жасуша мембранасы', 'Жасушаны қоршап тұратын жұқа қабық. Фосфолипидтердің қос қабатынан тұрады, қай заттың кіріп-шығатынын бақылайды (жартылай өткізгіш).'],
  nucleus: ['Ядро', 'Жасушаның «басқару орталығы». Ішінде ДНҚ сақталады. Ядро қабықшасындағы саңылаулар арқылы РНҚ шығады.'],
  nucleolus: ['Ядрошық', 'Ядроның ішіндегі тығыз бөлік. Мұнда рибосомалардың бөліктері жасалады.'],
  mito: ['Митохондрия', 'Жасушаның «электр станциясы». Глюкозаны тотықтырып, АТФ түріндегі энергия өндіреді. Өзінің ДНҚ-сы бар.'],
  er: ['Эндоплазмалық тор (ЭПТ)', 'Ядроны қоршаған жарғақтар жүйесі. Бұдырлы ЭПТ-да рибосомалар белок синтездейді, тегіс ЭПТ майларды түзеді.'],
  golgi: ['Гольджи кешені', 'Жасушаның «пошта бөлімі»: белоктар мен майларды өңдеп, қапшықтарға салып, керекті жерге жібереді.'],
  lyso: ['Лизосома', 'Ас қорыту ферменттері бар көпіршік. Ескірген органоидтар мен бөгде заттарды ыдыратады.'],
  ribo: ['Рибосомалар', 'Белок синтездейтін ең кішкентай органоидтар. ЭПТ бетінде және цитоплазмада орналасады.'],
  centro: ['Центриольдер', 'Жасуша бөлінген кезде хромосомаларды тартатын жіпшелерді (ұршықты) құрастырады.'],
  dna: ['ДНҚ — дезоксирибонуклеин қышқылы', 'Тұқым қуалайтын ақпаратты сақтайтын қос спираль. Екі тізбекті азоттық негіздер байланыстырады: А–Т (2 сутектік байланыс), Г–Ц (3 сутектік байланыс). Бір жасушадағы ДНҚ-ның ұзындығы шамамен 2 метр!'],
};

export default {
  id: 'bio', name: 'Биология', icon: '🧬', tagline: 'Қаңқа · Жасуша · ДНҚ', color: 0x4dff9a,
  hint: 'Сүйекті шымшып тартыңыз, түртсеңіз — ақпарат шығады',
  create(ctx) {
    const { stage, tweens, soft, particles } = ctx;
    const views = {};
    let current = null; let exploded = false;
    const parts = []; // {obj, home, dir}

    // ---------- Қаңқа ----------
    function buildSkeleton() {
      const g = new THREE.Group(); g.name = 'skeleton';
      const mat = stdMat(BONE, { roughness: 0.65 });
      const add = (mesh, key, dirScale = 1) => {
        mesh.userData.interactive = true; mesh.userData.grab = true; mesh.userData.info = INFO[key];
        g.add(mesh); mesh.userData.home = mesh.position.clone(); mesh.userData.homeQ = mesh.quaternion.clone(); mesh.userData.dirScale = dirScale;
        parts.push({ obj: mesh, view: 'skeleton' });
        return mesh;
      };
      const grp = (key, ...meshes) => { const gg = new THREE.Group(); meshes.forEach((m) => gg.add(m)); return add(gg, key); };
      // Бас сүйек
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 18), mat); skull.scale.set(0.85, 1, 1.05);
      const eyeM = stdMat(0x221a14);
      const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), eyeM); e1.position.set(-0.022, 0.0, 0.052);
      const e2 = e1.clone(); e2.position.x = 0.022;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.015, 3), eyeM); nose.position.set(0, -0.022, 0.056); nose.rotation.x = Math.PI;
      const sk = grp('skull', skull, e1, e2, nose); sk.position.set(0, 0.665, 0); sk.userData.home.copy(sk.position);
      const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 20, Math.PI), mat);
      jaw.rotation.set(Math.PI / 2 + 0.3, 0, Math.PI); jaw.position.set(0, 0.612, 0.018); add(jaw, 'jaw');
      // Омыртқалар
      for (let i = 0; i < 24; i++) {
        const t = i / 23; const y = 0.59 - t * 0.27;
        const z = -0.02 + Math.sin(t * Math.PI * 1.6) * 0.012;
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.011 + t * 0.006, 0.011 + t * 0.006, 0.008, 10), mat);
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.018), mat); sp.position.z = -0.014;
        const vv = grp('spine', v, sp); vv.position.set(0, y, z); vv.userData.home.copy(vv.position);
      }
      // Қабырғалар
      for (let i = 0; i < 10; i++) {
        const y = 0.52 - i * 0.012; const r = 0.05 + Math.sin((i / 9) * Math.PI * 0.8) * 0.025;
        const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0035, 6, 32, Math.PI * 1.62), mat);
        rib.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI / 2 + Math.PI * 0.19 + Math.PI); rib.scale.set(1, 0.8, 1);
        rib.position.set(0, y, 0.005); add(rib, 'rib', 0.6);
      }
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.08, 0.008), mat); st.position.set(0, 0.48, 0.064); add(st, 'sternum');
      for (const s of [-1, 1]) {
        add(cylBetween(V(0.012 * s, 0.527, 0.055), V(0.1 * s, 0.538, 0.0), 0.0055, mat), 'clavicle');
        const sc = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 3), mat); sc.scale.z = 0.25; sc.rotation.z = Math.PI; sc.position.set(0.065 * s, 0.5, -0.045); add(sc, 'scapula');
        add(cylBetween(V(0.11 * s, 0.53, 0), V(0.135 * s, 0.39, 0.0), 0.0085, mat, 0.0075), 'humerus');
        add(grp('forearm', cylBetween(V(0.135 * s, 0.385, 0), V(0.15 * s, 0.26, 0.015), 0.005, mat), cylBetween(V(0.14 * s, 0.385, -0.006), V(0.158 * s, 0.262, 0.0), 0.0045, mat)), 'forearm');
        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.008), mat); palm.position.set(0.155 * s, 0.238, 0.008);
        const fingers = [];
        for (let f = 0; f < 5; f++) { const fx = 0.155 * s + (f - 2) * 0.006; const fm = cylBetween(V(fx, 0.22, 0.008), V(fx + (f === 0 ? 0.012 * s : 0), f === 0 ? 0.205 : 0.188, 0.01), 0.0022, mat); fingers.push(fm); }
        add(grp('hand', palm, ...fingers), 'hand');
        add(cylBetween(V(0.052 * s, 0.3, 0), V(0.056 * s, 0.16, 0.004), 0.01, mat, 0.0085), 'femur');
        const pt = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), mat); pt.position.set(0.056 * s, 0.158, 0.016); add(pt, 'patella');
        add(grp('shin', cylBetween(V(0.056 * s, 0.152, 0.003), V(0.054 * s, 0.025, 0), 0.0075, mat), cylBetween(V(0.066 * s, 0.15, -0.004), V(0.064 * s, 0.028, -0.004), 0.0035, mat)), 'shin');
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.014, 0.075), mat); foot.position.set(0.056 * s, 0.01, 0.025); add(foot, 'foot');
      }
      const pel = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 10, 28), mat); pel.rotation.x = Math.PI / 2 - 0.5; pel.scale.set(1.25, 1, 0.75); pel.position.set(0, 0.305, 0);
      add(pel, 'pelvis');
      return g;
    }

    // ---------- Жасуша ----------
    function buildCell() {
      const g = new THREE.Group(); g.name = 'cell'; g.position.y = 0.3;
      const add = (mesh, key) => {
        mesh.userData.interactive = true; mesh.userData.grab = true; mesh.userData.info = INFO[key];
        mesh.userData.home = mesh.position.clone(); mesh.userData.homeQ = mesh.quaternion.clone(); mesh.userData.dirScale = 1.6;
        g.add(mesh); parts.push({ obj: mesh, view: 'cell' }); return mesh;
      };
      // мембрана — кесіп ашылған шар
      const memM = new THREE.MeshStandardMaterial({ color: 0xff9fc6, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, roughness: 0.3, emissive: 0x401028, emissiveIntensity: 0.5 });
      const mem = new THREE.Mesh(new THREE.SphereGeometry(0.24, 48, 32, Math.PI * 0.15, Math.PI * 1.55), memM);
      mem.userData.interactive = true; mem.userData.info = INFO.membrane; mem.userData.noPick = false; g.add(mem);
      const rim = new THREE.Mesh(new THREE.SphereGeometry(0.245, 48, 32, Math.PI * 0.15, Math.PI * 1.55), new THREE.MeshBasicMaterial({ color: 0xff6fb0, wireframe: true, transparent: true, opacity: 0.08 }));
      rim.userData.noPick = true; g.add(rim);
      // ядро
      const nuc = new THREE.Group();
      const nm = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 24, 0, Math.PI * 1.6), new THREE.MeshStandardMaterial({ color: 0x8a5cff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, roughness: 0.4, emissive: 0x220a55 }));
      const chrom = new THREE.Mesh(new THREE.TorusKnotGeometry(0.035, 0.004, 120, 6, 3, 7), stdMat(0xd7a6ff, { emissive: 0x401070 }));
      chrom.userData.spinY = 0.4;
      nuc.add(nm, chrom); add(nuc, 'nucleus');
      const nl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), stdMat(0x4b1d9a, { emissive: 0x200050 })); nl.position.set(0.015, 0.01, 0.02); add(nl, 'nucleolus');
      // ЭПТ — ядроны орап тұрған толқынды жарғақтар
      for (let i = 0; i < 4; i++) {
        const er = new THREE.Mesh(new THREE.TorusGeometry(0.09 + i * 0.014, 0.004, 6, 60, Math.PI * 1.2), stdMat(0x4aa8ff, { emissive: 0x0a2850 }));
        er.rotation.set(0.3 + i * 0.25, 0.2 * i, Math.PI * 0.2 + i * 0.1); add(er, 'er');
      }
      // Митохондриялар
      const mitoM = stdMat(0xff8a3d, { emissive: 0x401800 });
      const crisM = stdMat(0xffd08a);
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.045, 6, 14), mitoM);
        const cr = new THREE.Mesh(new THREE.TorusKnotGeometry(0.009, 0.0025, 40, 4, 1, 6), crisM); cr.scale.set(0.8, 2.2, 0.8);
        m.add(body, cr);
        const a = i * 1.05 + 0.3, r = 0.165;
        m.position.set(Math.cos(a) * r, Math.sin(i * 2.1) * 0.08, Math.sin(a) * r * 0.9);
        m.rotation.set(i, i * 0.7, i * 1.3); m.userData.wob = i;
        add(m, 'mito');
      }
      // Гольджи
      const gol = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.06 - i * 0.004, 20, 6, 0, Math.PI * 2, 0, 0.5), stdMat(0xffe04d, { side: THREE.DoubleSide, emissive: 0x403000 }));
        d.position.y = -i * 0.008; gol.add(d);
      }
      gol.position.set(-0.13, 0.08, 0.06); gol.rotation.set(0.6, 0, 0.9); add(gol, 'golgi');
      // Лизосомалар
      for (let i = 0; i < 4; i++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), stdMat(0x6dff7a, { emissive: 0x104010 }));
        l.position.set(Math.cos(i * 2.4) * 0.12, -0.12 + i * 0.03, Math.sin(i * 2.4) * 0.11); add(l, 'lyso');
      }
      // Центриольдер
      const cen = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.026, 9), stdMat(0x00e0c0)); const c2 = c1.clone(); c2.rotation.z = Math.PI / 2; c2.position.x = 0.012;
      cen.add(c1, c2); cen.position.set(0.09, 0.1, -0.1); add(cen, 'centro');
      // Рибосомалар
      const rib = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0035, 6, 4), stdMat(0x3a2a6a), 220);
      const mtx = new THREE.Matrix4();
      for (let i = 0; i < 220; i++) {
        const p = new THREE.Vector3().randomDirection().multiplyScalar(0.09 + Math.random() * 0.13);
        mtx.makeTranslation(p.x, p.y, p.z); rib.setMatrixAt(i, mtx);
      }
      rib.userData.interactive = true; rib.userData.info = INFO.ribo; g.add(rib);
      return g;
    }

    // ---------- ДНҚ ----------
    function buildDNA() {
      const g = new THREE.Group(); g.name = 'dna'; g.position.y = 0.05;
      const strandA = new THREE.Group(), strandB = new THREE.Group();
      g.add(strandA, strandB);
      const N = 26, H = 0.62, R = 0.07, turns = 2.4;
      const ptsA = [], ptsB = [];
      const colors = { A: 0xff4d5e, T: 0xffd23d, G: 0x3dff8a, C: 0x3d9dff };
      const pairs = ['AT', 'TA', 'GC', 'CG'];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80, a = t * turns * Math.PI * 2, y = t * H;
        ptsA.push(V(Math.cos(a) * R, y, Math.sin(a) * R)); ptsB.push(V(Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R));
      }
      const bbM = stdMat(0x9fd8ff, { emissive: 0x103050, metalness: 0.3 });
      strandA.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 160, 0.008, 8), bbM));
      strandB.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 160, 0.008, 8), bbM));
      g.userData.pairs = [];
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N, a = t * turns * Math.PI * 2, y = t * H;
        const pa = V(Math.cos(a) * R, y, Math.sin(a) * R), pb = V(Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R);
        const mid = pa.clone().lerp(pb, 0.5);
        const pr = pairs[(i * 7 + (i >> 2)) % 4];
        const h1 = cylBetween(pa, mid, 0.0055, stdMat(colors[pr[0]], { emissive: colors[pr[0]], emissiveIntensity: 0.25 }));
        const h2 = cylBetween(mid, pb, 0.0055, stdMat(colors[pr[1]], { emissive: colors[pr[1]], emissiveIntensity: 0.25 }));
        const names = { A: 'Аденин', T: 'Тимин', G: 'Гуанин', C: 'Цитозин' };
        const txt = `${names[pr[0]]} (${pr[0] === 'C' ? 'Ц' : pr[0] === 'G' ? 'Г' : pr[0]}) ↔ ${names[pr[1]]}. ` + (pr.includes('A') ? 'А–Т жұбы 2 сутектік байланыспен байланысқан.' : 'Г–Ц жұбы 3 сутектік байланыспен байланысқан, сондықтан берігірек.') + ' Негіздердің реті — генетикалық код.';
        for (const h of [h1, h2]) { h.userData.interactive = true; h.userData.info = ['Негіздер жұбы', txt]; }
        strandA.add(h1); strandB.add(h2);
      }
      const all = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, H, 12, 1, true), new THREE.MeshBasicMaterial({ visible: false }));
      all.position.y = H / 2; all.userData.interactive = true; all.userData.info = INFO.dna; g.add(all);
      g.userData.strandA = strandA; g.userData.strandB = strandB;
      const lb = makeLabel('ДНҚ қос спиралі', { size: 0.035 }); lb.position.set(0, H + 0.06, 0); g.add(lb);
      return g;
    }

    views.skeleton = buildSkeleton(); views.cell = buildCell(); views.dna = buildDNA();
    Object.values(views).forEach((v) => { v.visible = false; stage.add(v); });

    function show(name) {
      exploded = false; resetParts(true);
      Object.entries(views).forEach(([k, v]) => (v.visible = k === name));
      current = name; ctx.hideInfo();
      const v = views[name]; v.scale.setScalar(0.01);
      tweens.add(0.6, (e) => v.scale.setScalar(Math.max(0.01, e)));
      ctx.sfx.whoosh();
    }
    function resetParts(instant) {
      for (const p of parts) {
        const o = p.obj; if (instant) { o.position.copy(o.userData.home); o.quaternion.copy(o.userData.homeQ); continue; }
        const from = o.position.clone(), fq = o.quaternion.clone();
        tweens.add(0.9, (e) => { o.position.lerpVectors(from, o.userData.home, e); o.quaternion.slerpQuaternions(fq, o.userData.homeQ, e); });
      }
    }
    function explode() {
      exploded = !exploded;
      if (current === 'dna') { ctx.toast(exploded ? '🧬 ДНҚ тізбектері ажырауда (репликация сияқты)' : 'Тізбектер қайта қосылды'); return; }
      if (!exploded) { resetParts(false); ctx.toast('Құрастырылды'); return; }
      const center = current === 'skeleton' ? V(0, 0.4, 0) : V(0, 0, 0);
      for (const p of parts) {
        if (p.view !== current) continue;
        const o = p.obj; const dir = o.userData.home.clone().sub(center);
        if (dir.lengthSq() < 1e-5) dir.set(0, 1, 0.3);
        const target = o.userData.home.clone().addScaledVector(dir.normalize(), 0.12 * (o.userData.dirScale || 1) * (0.8 + Math.random() * 0.4));
        const from = o.position.clone();
        tweens.add(0.9, (e) => o.position.lerpVectors(from, target, e));
      }
      ctx.toast('Бөлшектерге ажыратылды — кез келгенін шымшып алып қараңыз');
    }

    ctx.setSubMenu([
      { icon: '💀', label: 'Қаңқа', onPress: () => show('skeleton') },
      { icon: '🦠', label: 'Жасуша', onPress: () => show('cell') },
      { icon: '🧬', label: 'ДНҚ', onPress: () => show('dna') },
      { icon: '💥', label: 'Ажырату', onPress: explode },
      { icon: '🔧', label: 'Қалпына', onPress: () => { exploded = false; resetParts(false); } },
    ]);
    show('skeleton');

    // Орта: қалқып жүрген жасушалар мен көпіршіктер
    let acc = 0; let unzip = 0;
    return {
      update(dt, t) {
        acc += dt;
        if (acc > 0.08) {
          acc = 0;
          const a = Math.random() * Math.PI * 2, r = 0.45 + Math.random() * 0.35;
          soft.emit(V(Math.cos(a) * r, -0.6 + Math.random() * 0.3, Math.sin(a) * r), V(0, 0.06 + Math.random() * 0.05, 0), new THREE.Color().setHSL(0.35 + Math.random() * 0.15, 0.8, 0.6), { life: 9, size: 0.02 + Math.random() * 0.04 });
          particles.emit(V((Math.random() - 0.5) * 0.9, Math.random() * 0.8, (Math.random() - 0.5) * 0.9), V(0, 0.01, 0), 0x7dffb0, { life: 2.5, size: 0.008 });
        }
        soft.update(dt); particles.update(dt);
        if (current === 'cell') {
          views.cell.traverse((o) => { if (o.userData.spinY) o.rotation.y += o.userData.spinY * dt; if (o.userData.wob !== undefined) o.rotation.x += Math.sin(t + o.userData.wob) * 0.004; });
        }
        if (current === 'dna') {
          const d = views.dna; d.rotation.y += dt * 0.5;
          unzip += ((exploded ? 1 : 0) - unzip) * Math.min(1, dt * 2);
          d.userData.strandA.position.x = -unzip * 0.12; d.userData.strandB.position.x = unzip * 0.12;
          d.userData.strandA.rotation.z = unzip * 0.15; d.userData.strandB.rotation.z = -unzip * 0.15;
        }
      },
    };
  },
};
