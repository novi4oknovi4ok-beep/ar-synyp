// LiDAR AR: көрсетіліп тұрған 3D модельді USDZ-ке айналдырып, iOS AR Quick Look-та ашу.
// AR Quick Look — Apple-дің ARKit жүйесі: LiDAR арқылы еден/үстелді нақты тауып, модельді бекітеді.
import { THREE } from './lib.js';
import { USDZExporter } from '../vendor/exporters/USDZExporter.js';

export function quickLookSupported() {
  const a = document.createElement('a');
  return !!(a.relList && a.relList.supports && a.relList.supports('ar'));
}

function toStandard(m) {
  if (!m || m.visible === false || m.wireframe) return null;
  if (m.isShaderMaterial || m.isLineBasicMaterial || m.isPointsMaterial || m.isSpriteMaterial) return null;
  if (m.blending === THREE.AdditiveBlending && !m.isMeshStandardMaterial) return null;
  if (m.isMeshStandardMaterial) return m;
  const col = m.color ? m.color.clone() : new THREE.Color(0xffffff);
  return new THREE.MeshStandardMaterial({
    color: col, emissive: col, emissiveIntensity: 0.6, roughness: 0.5,
    transparent: !!m.transparent, opacity: m.opacity ?? 1, side: m.side, map: m.map || null,
  });
}

// Көрменің көшірмесін экспортқа дайындау
function prepare(stage) {
  // userData-да функциялар мен циклдік сілтемелер бар — көшірмеде керек емес
  const saved = []; stage.traverse((o) => { saved.push([o, o.userData]); o.userData = {}; });
  let src; try { src = stage.clone(true); } finally { saved.forEach(([o, u]) => (o.userData = u)); }
  const flags = new Map(saved.map(([o, u]) => [o, u]));
  void flags;
  src.position.set(0, 0, 0); src.rotation.set(0, 0, 0); src.scale.setScalar(1);
  const kill = [];
  src.traverse((o) => {
    if (o.isInstancedMesh) {
      // әр данасын жеке торға айналдыру
      const mat = toStandard(o.material); const m4 = new THREE.Matrix4();
      if (mat) for (let i = 0; i < Math.min(o.count, 300); i++) { o.getMatrixAt(i, m4); const m = new THREE.Mesh(o.geometry, mat); m.applyMatrix4(m4); o.parent.add(m); }
      kill.push(o); return;
    }
    if (o.isSprite || o.isLine || o.isLineSegments || o.isPoints || o.userData.isButton || o.renderOrder >= 998) { kill.push(o); return; }
    if (o.isMesh) {
      const mat = Array.isArray(o.material) ? null : toStandard(o.material);
      if (!mat) kill.push(o); else o.material = mat;
    }
  });
  kill.forEach((o) => o.parent && o.parent.remove(o));
  // жасырын объектілерді алып тастау
  const hidden = []; src.traverse((o) => { if (o !== src && !o.visible) hidden.push(o); }); hidden.forEach((o) => o.parent && o.parent.remove(o));
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const root = new THREE.Group(); root.add(src);
  if (!box.isEmpty()) { const c = box.getCenter(new THREE.Vector3()); src.position.set(-c.x, -box.min.y, -c.z); }
  root.updateMatrixWorld(true);
  return root;
}

export async function exportUSDZ(stage, name = 'model') {
  const root = prepare(stage);
  const data = await new USDZExporter().parseAsync(root, { quickLookCompatible: true, ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } } });
  const blob = new Blob([data], { type: 'model/vnd.usdz+zip' });
  return { url: URL.createObjectURL(blob), size: blob.size, file: new File([blob], name + '.usdz', { type: 'model/vnd.usdz+zip' }) };
}
