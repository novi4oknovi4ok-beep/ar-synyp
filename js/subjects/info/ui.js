// Информатика тақырыптарының ортақ бөлшектері: мәтін тақтасы, жарық, камераға бұрылу, экранға сыйғызу
import { THREE, makeCanvasTexture, roundRect, wrapLines, FONT } from '../../lib.js';

export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// Қайта сызуға болатын тақта. draw(ctx, W, H) — канвас пикселімен (1 м = 1700 пиксель)
export function makeBoard(w, h, { color = 0x33e1ff, front = false } = {}) {
  const css = '#' + new THREE.Color(color).getHexString();
  const tex = makeCanvasTexture(() => {}, Math.round(w * 1700), Math.round(h * 1700));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: !front, side: THREE.DoubleSide }));
  mesh.userData.noPick = true;
  if (front) mesh.renderOrder = 998;
  mesh.userData.redraw = (draw) => {
    const { ctx: x, canvas: c } = tex.userData; const W = c.width, H = c.height;
    x.clearRect(0, 0, W, H); x.shadowBlur = 0;
    x.fillStyle = 'rgba(6,20,38,0.88)'; roundRect(x, 5, 5, W - 10, H - 10, 26); x.fill();
    x.strokeStyle = css; x.lineWidth = 4; x.stroke();
    x.textBaseline = 'top'; x.textAlign = 'left'; x.fillStyle = '#fff';
    draw(x, W, H); tex.needsUpdate = true;
  };
  return mesh;
}

// Мәтінді ені мен биіктігіне сыйғанша кішірейтіп жазады, келесі жолдың y-ін қайтарады
export function textBlock(x, text, left, top, maxW, { size = 40, min = 24, maxH = 1e9, weight = 500, color = '#fff' } = {}) {
  let lines, s = size;
  for (;; s -= 2) { x.font = `${weight} ${s}px ${FONT}`; lines = wrapLines(x, text, maxW); if (lines.length * s * 1.25 <= maxH || s <= min) break; }
  x.fillStyle = color; lines.forEach((l, i) => x.fillText(l, left, top + i * s * 1.25));
  return top + lines.length * s * 1.25;
}

// Түсін/жарығын өзгерту. Қозғалтқыш hover кезінде материалды көшіріп, ескі emissive-ті қайтарады — соны да жаңартамыз
export function setGlow(mesh, color, emissive = 0, intensity = 1) {
  mesh.material.color.setHex(color);
  mesh.material.emissive.setHex(emissive); mesh.material.emissiveIntensity = intensity;
  if (mesh.userData._own) { mesh.userData._em = emissive; mesh.userData._ei = intensity; }
}

// Көрінбейтін, саусаққа ыңғайлы үлкен нысана
export function hitArea(geo) { return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false })); }

const _c = new THREE.Vector3(), _p = new THREE.Vector3();
export function faceCamera(obj, camera) {
  camera.getWorldPosition(_c); obj.parent.worldToLocal(_c);
  obj.rotation.y = Math.atan2(_c.x - obj.position.x, _c.z - obj.position.z);
}
// Ені w, биіктігі h зат экранның берілген үлесіне сыятын масштаб (0.5× пен 1× камерада бірдей оқылуы үшін)
export function fitScale(obj, camera, w, h, fw, fh) {
  camera.getWorldPosition(_c); obj.getWorldPosition(_p);
  const vh = 2 * Math.hypot(_c.x - _p.x, _c.z - _p.z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.min(fw * vh * camera.aspect / w, fh * vh / h);
}
