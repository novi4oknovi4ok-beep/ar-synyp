// Артқы камераны ашу: мүмкін болса әрқашан 0.5× (ultra wide) объективі
const ULTRA_RE = /ultra|ультра|сверхширок|0[.,]5|широкоуг.*ультра/i;
const BACK_RE = /back|rear|задн|артқы|environment/i;

export async function startCamera(video, { preferUltra = true } = {}) {
  const base = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
  let stream = await navigator.mediaDevices.getUserMedia({ video: { ...base, facingMode: { ideal: 'environment' } }, audio: false });
  let lens = 'wide';

  if (preferUltra) {
    try {
      // Рұқсаттан кейін ғана құрылғы атаулары көрінеді
      const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      const ultra = devs.find((d) => ULTRA_RE.test(d.label) && !/front|фронт|алдыңғы/i.test(d.label));
      const current = stream.getVideoTracks()[0].getSettings().deviceId;
      if (ultra && ultra.deviceId !== current) {
        stream.getTracks().forEach((t) => t.stop());
        stream = await navigator.mediaDevices.getUserMedia({ video: { ...base, deviceId: { exact: ultra.deviceId } }, audio: false });
        lens = 'ultra';
      } else if (ultra) lens = 'ultra';
      if (lens !== 'ultra') {
        // Кейбір iOS нұсқаларында виртуалды «Triple/Dual Wide» камерасы zoom 0.5 береді
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities ? track.getCapabilities() : {};
        if (caps.zoom && caps.zoom.min < 1) {
          await track.applyConstraints({ advanced: [{ zoom: caps.zoom.min }] });
          lens = 'ultra';
        } else {
          const multi = devs.find((d) => /triple|dual wide|тройн|двойн.*широк/i.test(d.label));
          if (multi && multi.deviceId !== current) {
            const s2 = await navigator.mediaDevices.getUserMedia({ video: { ...base, deviceId: { exact: multi.deviceId } }, audio: false });
            const t2 = s2.getVideoTracks()[0];
            const c2 = t2.getCapabilities ? t2.getCapabilities() : {};
            if (c2.zoom && c2.zoom.min < 1) {
              stream.getTracks().forEach((t) => t.stop());
              stream = s2;
              await t2.applyConstraints({ advanced: [{ zoom: c2.zoom.min }] });
              lens = 'ultra';
            } else s2.getTracks().forEach((t) => t.stop());
          }
        }
      }
    } catch (e) { console.warn('ultra wide fallback', e); }
  }

  video.srcObject = stream;
  video.setAttribute('playsinline', ''); video.muted = true;
  await video.play();
  await new Promise((r) => (video.videoWidth ? r() : video.addEventListener('loadedmetadata', r, { once: true })));
  return { stream, lens, label: stream.getVideoTracks()[0].label };
}
