// SABAQ Live-ты өз Cloudflare аккаунтыңызға шығару.
// Алдымен: npm run build. Сосын: node scripts/deploy-cloudflare.mjs <D1_DATABASE_ID>
// Айнымалылар: SABAQ_WORKER (әдепкі sabaq-live), SABAQ_D1 (sabaq-live-db), SABAQ_R2 (sabaq-live-files)
import {readFileSync,writeFileSync} from 'node:fs';
const dbId=process.argv[2];
if(!dbId)throw new Error('D1 database_id беріңіз: node scripts/deploy-cloudflare.mjs <id>');
const src='dist/server/wrangler.json',out='dist/server/wrangler.deploy.json';
const c=JSON.parse(readFileSync(src,'utf8'));
c.name=process.env.SABAQ_WORKER||'sabaq-live';delete c.topLevelName;
c.d1_databases=[{binding:'DB',database_name:process.env.SABAQ_D1||'sabaq-live-db',database_id:dbId}];
c.r2_buckets=[{binding:'BUCKET',bucket_name:process.env.SABAQ_R2||'sabaq-live-files'}];
c.workers_dev=true;
writeFileSync(out,JSON.stringify(c,null,1));
console.log('Дайын:',out,'→ npx wrangler deploy --config',out);
