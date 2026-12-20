// AR Сынып веб қосымшасын (репо түбіндегі index.html, js/, vendor/) SABAQ Live-тың /ar/ бетіне көшіреді.
import {cpSync,existsSync,mkdirSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
const out=fileURLToPath(new URL('../public/ar/',import.meta.url));
if(!existsSync(join(root,'js/app.js'))){console.warn('AR Сынып файлдары табылмады, /ar/ көшірілмеді');process.exit(0);}
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
for(const f of ['index.html','icon.svg','js','vendor'])if(existsSync(join(root,f)))cpSync(join(root,f),join(out,f),{recursive:true});
console.log('AR Сынып → public/ar/ көшірілді');
