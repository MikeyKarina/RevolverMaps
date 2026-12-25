import {cp,mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {batch,configured,hourList} from '../lib/db.js';
import {releases,report} from '../lib/updates.js';

const time=new Date(),id=randomUUID();
let published={},approved=null;
let total=0,hours=Array(168).fill(0),stage=0,tracking=false;
if(configured){
  const [count,values,level,publicInfo,module]=await batch([['GET','rm:home:total'],['HGETALL','rm:home:hours'],['GET','rm:stage'],['GET','rm:public'],['GET','rm:approved']]);
  published=JSON.parse(publicInfo)||{}; approved=JSON.parse(module);
  total=Number(count);hours=hourList(values,168,+time);tracking=true;
  stage=Math.min(releases.length-1,Number(level)||0);
}
const contact=published.contact||process.env.PUBLIC_CONTACT_EMAIL||'';
const edition={published,approved,time:time.toISOString(),id,stage,tracking,total,hours:hours.slice(-24),
  notes:[...report(total,hours,stage,tracking),releases[stage]],contact:/^[a-z0-9_.+-]+@[a-z0-9.-]+$/i.test(contact)?contact:''};
await mkdir('dist',{recursive:true});
await cp('site','dist',{recursive:true});
await writeFile('dist/build.json',JSON.stringify(edition));
await writeFile('dist/build.js','window.EDITION='+JSON.stringify(edition)+';');
console.log('Generated RevolverMaps edition',id,'stage',stage);
