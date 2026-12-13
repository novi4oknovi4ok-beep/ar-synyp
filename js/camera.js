// Артқы камераны ашу: әрдайым 0.5× (ultra wide) объективін табуға тырысады
const ULTRA_RE = /ultra|ультра|сверхширок|ультраширок|0[.,]5|超广角|ultra.?gran|grand.?angle/i;
const FRONT_RE = /front|фронт|передн|алдыңғы|facetime|user/i;
const MULTI_RE = /dual|triple|двойн|тройн|қос|үш/i;
const TELE_RE = /tele|телефото|теле/i;
const KEY = 'arsynyp.cameraId';

export async function listBackCameras() {
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  return devs.filter((d) => !FRONT_RE.test(d.label));
}

async function open(constraints) {
  return navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
}

// Ең кең бұрышқа zoom (виртуалды көп-камералы құрылғыда min zoom = 0.5×)
async function zoomOut(track) {
  try {
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.zoom) { await track.applyConstraints({ advanced: [{ zoom: caps.zoom.min }] }); return caps.zoom.min; }
  } catch (e) { console.warn('zoom', e); }
  return null;
}

export async function startCamera(video, { deviceId = null } = {}) {
  const base = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
  if (video.srcObject) { video.srcObject.getTracks().forEach((t) => t.stop()); video.srcObject = null; }
  let stream; let lens = 'wide';
  const saved = deviceId || localStorage.getItem(KEY);

  if (saved) {
    try { stream = await open({ ...base, deviceId: { exact: saved } }); } catch (e) { stream = null; localStorage.removeItem(KEY); }
  }
  if (!stream) stream = await open({ ...base, facingMode: { ideal: 'environment' } });

  if (!saved) {
    // Рұқсаттан кейін ғана атаулар көрінеді — 0.5× объективін іздейміз
    try {
      const backs = await listBackCameras();
      let pick = backs.find((d) => ULTRA_RE.test(d.label));
      if (!pick) {
        // атауы басқа тілде болса: көп-камералы/теле/қарапайымнан басқа жалғыз артқы камера — ultra wide
        const rest = backs.filter((d) => !MULTI_RE.test(d.label) && !TELE_RE.test(d.label) && !/^(back camera|задняя камера|артқы камера)$/i.test(d.label.trim()));
        if (rest.length === 1 && backs.length > 1) pick = rest[0];
      }
      const cur = stream.getVideoTracks()[0].getSettings().deviceId;
      if (pick && pick.deviceId !== cur) {
        stream.getTracks().forEach((t) => t.stop());
        stream = await open({ ...base, deviceId: { exact: pick.deviceId } });
      }
      if (pick) lens = 'ultra';
      else {
        // Triple/Dual Wide виртуалды камерасы арқылы 0.5× zoom
        const multi = backs.find((d) => MULTI_RE.test(d.label));
        if (multi && multi.deviceId !== cur) {
          stream.getTracks().forEach((t) => t.stop());
          stream = await open({ ...base, deviceId: { exact: multi.deviceId } });
        }
        const z = await zoomOut(stream.getVideoTracks()[0]);
        if (multi || (z !== null && z < 1)) lens = 'ultra';
      }
    } catch (e) { console.warn('ultra wide fallback', e); }
  } else {
    const label = stream.getVideoTracks()[0].label;
    if (ULTRA_RE.test(label)) lens = 'ultra';
    else if (MULTI_RE.test(label)) { await zoomOut(stream.getVideoTracks()[0]); lens = 'ultra'; }
    else lens = localStorage.getItem(KEY + '.lens') || 'wide';
  }

  video.srcObject = stream;
  video.setAttribute('playsinline', ''); video.muted = true;
  await video.play();
  await new Promise((r) => (video.videoWidth ? r() : video.addEventListener('loadedmetadata', r, { once: true })));
  const track = stream.getVideoTracks()[0];
  return { stream, lens, label: track.label, deviceId: track.getSettings().deviceId };
}

export function rememberCamera(id, lens) { localStorage.setItem(KEY, id); localStorage.setItem(KEY + '.lens', lens); }
