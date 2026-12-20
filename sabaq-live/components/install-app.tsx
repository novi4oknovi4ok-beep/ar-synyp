'use client';

import {UIText} from "./ui-language";
import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import {Download, Smartphone} from 'lucide-react';
import {Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose} from './ui/dialog';

type InstallEvent = Event & {prompt: () => Promise<void>; userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>};
const InstallContext = createContext({installed: false, ready: false, install: async () => false});

export function InstallProvider({children}: {children: ReactNode}) {
  const pending = useRef<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const display = window.matchMedia('(display-mode: standalone)');
    const sync = () => setInstalled(display.matches || Boolean((navigator as Navigator & {standalone?: boolean}).standalone));
    const capture = (event: Event) => {event.preventDefault(); pending.current = event as InstallEvent; setReady(true);};
    const done = () => {pending.current = null; setReady(false); setInstalled(true);};
    sync();
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', done);
    display.addEventListener('change', sync);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', {scope: '/', updateViaCache: 'none'}).catch(() => {});
    return () => {window.removeEventListener('beforeinstallprompt', capture); window.removeEventListener('appinstalled', done); display.removeEventListener('change', sync);};
  }, []);
  async function install() {
    const event = pending.current;
    if (!event) return false;
    pending.current = null; setReady(false);
    try {await event.prompt(); await event.userChoice; return true;} catch {return false;}
  }
  return <InstallContext.Provider value={{installed, ready, install}}>{children}</InstallContext.Provider>;
}

export function InstallApp() {
  const {installed, ready, install} = useContext(InstallContext);
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<'ios' | 'android' | 'desktop'>('desktop');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    setPlatform(/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop');
  }, []);
  useEffect(() => {if(installed) setOpen(false);}, [installed]);
  if (installed) return null;
  async function handleInstall() {
    if (busy) return;
    setBusy(true);
    const prompted = await install();
    setBusy(false);
    if (!prompted) setOpen(true);
  }
  return <>
    <button type="button" className="install-app-button" onClick={handleInstall} disabled={busy}>
      <img src="/brand/icon-192.png" alt="" width="48" height="48"/>
      <span><strong><UIText text="Қосымшаны орнату"/></strong><small>Телефонның бастапқы экранына қосыңыз</small></span><Download size={22} aria-hidden="true"/>
    </button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="install-app-dialog" showCloseButton={false}>
        <div className="install-app-heading"><img src="/brand/icon-192.png" alt="SABAQ" width="64" height="64"/><Smartphone size={28}/></div>
        <DialogTitle>SABAQ — бастапқы экраныңызда</DialogTitle>
        <DialogDescription>Сабаққа фирмалық белгіше арқылы бірден кіріңіз. Сабақтар үшін интернет қажет.</DialogDescription>
        {platform === 'ios' ? <ol><li>Сайтты <b>Safari</b> браузерінде ашыңыз.</li><li><b>Бөлісу / Поделиться</b> батырмасын басыңыз (қажет болса, алдымен «…» мәзірін ашыңыз).</li><li><b>Бастапқы экранға қосу / На экран «Домой»</b> тармағын таңдаңыз.</li><li>«Веб-қосымша ретінде ашу / Открывать как веб-приложение» көрсетілсе, қосулы қалдырып, <b>Қосу / Добавить</b> батырмасын басыңыз.</li></ol>
        : platform === 'android' ? <ol><li>Сайтты <b>Chrome</b> браузерінде ашыңыз.</li><li>Жоғарғы жақтағы <b>⋮</b> мәзірін басыңыз.</li><li><b>Қосымшаны орнату / Установить приложение</b> немесе <b>Бастапқы экранға қосу / Добавить на главный экран</b> тармағын таңдаңыз.</li><li><b>Орнату / Установить</b> батырмасымен растаңыз.</li></ol>
        : <p>Chrome немесе Edge браузеріндегі мекенжай жолағынан орнату белгісін таңдаңыз. Телефонға орнату үшін осы сайтты телефонның Safari немесе Chrome браузерінде ашыңыз.</p>}
        {ready && <button type="button" className="primary wide" disabled={busy} onClick={handleInstall}>Орнату терезесін ашу</button>}
        <DialogClose className="outline wide"><UIText text="Түсінікті, жабу"/></DialogClose>
      </DialogContent>
    </Dialog>
  </>;
}
