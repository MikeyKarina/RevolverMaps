import {readFile,writeFile} from 'node:fs/promises';
const config=JSON.parse(await readFile('vercel.json','utf8'));
config.crons=[{path:'/api/rebuild',schedule:'7,37 * * * *'}];
await writeFile('vercel.json',JSON.stringify(config,null,2)+'\n');
console.log('Vercel Cron enabled. Deploy this vercel.json on Pro or above. Leave the GitHub Actions SITE_URL variable unset.');
