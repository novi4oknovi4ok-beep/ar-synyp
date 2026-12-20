// Always use the network: lesson data and authenticated responses must stay current.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="kk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SABAQ — Интернет қажет</title><body style="font:18px Arial;padding:32px;color:#101c46"><h1>Интернетке қосылыңыз</h1><p>SABAQ сабағын ашу үшін интернет қажет. Байланысты тексеріп, бетті жаңартыңыз.</p><a href="/">Қайта ашу</a></body></html>',
    {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}}
  )));
});
