// Local preview, no private credentials or external service calls.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {targets} from '../lib/replica.js';
for(const k of Object.keys(process.env))if(/^(KV_REST_|UPSTASH_|ADMIN_|RESEND_|OPENAI_|CRON_SECRET|VERCEL)/.test(k))delete process.env[k];
process.env.DEMO_LAN='1';
process.env.PORT||='4173';
let step=0;
try{step=JSON.parse(readFileSync('dist/build.json')).demoStep||0}catch{}
function publish(){
  process.env.DEMO_STEP=String(step);
  execFileSync(process.execPath,['scripts/build.js'],{stdio:'inherit'});
}
publish();
await import('./serve.js');
console.log('Visit http://127.0.0.1:'+process.env.PORT+'/demo.html · Ctrl+C to stop');
setInterval(()=>{
  step=Math.min(step+1,targets.length);
  try{publish()}catch{console.error('Preview rebuild failed. Retrying next cycle.')}
},1800000);
