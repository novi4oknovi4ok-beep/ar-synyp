export async function loadPdf(source: string | Uint8Array) {
  // Keep PDF loading independent of the current app build's chunk hashes.
  // Update the versioned module and matching public worker together.
  const moduleUrl = new URL('/pdfjs/pdf-6.3.289.mjs', window.location.origin).href;
  let pdfjs: typeof import('pdfjs-dist');
  try {
    pdfjs = await import(/* @vite-ignore */ moduleUrl);
  } catch {
    throw new Error('PDF модулі жүктелмеді. Интернетті тексеріп, бетті жаңартыңыз да, қайта көріңіз.');
  }
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  return pdfjs.getDocument({
    ...(typeof source === 'string' ? {url: source,disableAutoFetch:true,disableStream:true,rangeChunkSize:262144} : {data: source}),
    cMapUrl: '/pdfjs/cmaps/', cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/', iccUrl: '/pdfjs/iccs/',
    stopAtErrors: true,
  });
}

export async function pdfSlides(file: File, url: string) {
  const loading = await loadPdf(new Uint8Array(await file.arrayBuffer()));
  try {
    const pdf = await loading.promise;
    if (pdf.numPages < 1 || pdf.numPages > 80) throw new Error('1–80 слайды бар PDF қажет');
    const slides = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const p = await pdf.getPage(page), size = p.getViewport({scale: 1});
      slides.push({title: `Слайд ${page}`, body: '', pdf: url, page, original: true, aspect: size.width / size.height});
      p.cleanup();
    }
    return slides;
  } finally { await loading.destroy(); }
}
