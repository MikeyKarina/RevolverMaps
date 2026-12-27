import {publish,pages,base as publicOrigin} from './seo.js';
import {catalog} from '../lib/plans.js';
import {cp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {files,compile,revision,targets} from '../lib/replica.js';
import {db,batch,configured,hourList} from '../lib/db.js';
import {releases,report} from '../lib/updates.js';

const time=new Date(),id=randomUUID();
const base=Object.fromEntries(await Promise.all(files.map(async f=>[f,await readFile('site/'+f,'utf8')])));
let published={},approved=null,doc=revision();
let total=0,hours=Array(168).fill(0),stage=0,tracking=false;
if(configured){
  const [count,values,raw,publicInfo,module]=await batch([['GET','rm:home:total'],['HGETALL','rm:home:hours'],['GET','rm:web'],['GET','rm:public'],['GET','rm:approved']]);
  published=JSON.parse(publicInfo)||{}; approved=JSON.parse(module);
  total=Number(count);hours=hourList(values,168,+time);tracking=true;
  doc=JSON.parse(raw)||revision();
  stage=releases.length-1;
}
const preview=!configured&&process.env.DEMO_LAN==='1';
if(!configured&&!preview){
  stage=6;doc.features=targets.map(t=>t[0]);doc.id='investor';doc.title='The homepage uses preset cities. Personal embeds count actual loads.';
}
if(preview){
  const step=Math.min(targets.length,Number(process.env.DEMO_STEP)||0);
  doc.features=targets.slice(0,step).map(t=>t[0]);
  doc.title=step?targets[step-1][1]:'Initial preview';
  doc.id='preview-'+step;
}
const contact=published.contact||process.env.PUBLIC_CONTACT_EMAIL||'';
const edition={catalog,pages,publicOrigin,demoStep:preview?doc.features.length:undefined,revision:doc.id,features:doc.features,rules:doc.rules,published,approved,time:time.toISOString(),id,stage,tracking,total,hours:hours.slice(-24),
  notes:[...(tracking?report(total,hours,stage,tracking):['Temporary memory for new visits. Offline previews use sample data.']),doc.title],contact:/^[a-z0-9_.+-]+@[a-z0-9.-]+$/i.test(contact)?contact:''};
const compiled=compile(base,doc);
await mkdir('dist',{recursive:true});
await cp('site','dist',{recursive:true});
for(const [f,content] of Object.entries(compiled))await writeFile('dist/'+f,content);
await writeFile('dist/admin-globe.js',base['globe.js']);
await writeFile('dist/admin-style.css',base['style.css']);
if(configured&&(!process.env.VERCEL||process.env.VERCEL_ENV==='production'))await db('SET','rm:base',JSON.stringify(base));
await writeFile('dist/build.json',JSON.stringify(edition));
await writeFile('dist/build.js','window.EDITION='+JSON.stringify(edition)+';');
console.log('Generated RevolverMaps edition',id,'stage',stage);

await publish(compiled["index.html"]);
