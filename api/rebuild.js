import {timingSafeEqual} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {db,history,reply,configured} from '../lib/db.js';
import {settings,propose} from '../lib/control.js';
import {releases} from '../lib/updates.js';
async function live(site){
  const r=await fetch(site+'/build.json?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!r.ok)throw Error();
  const edition=await r.json();
  if(!edition.id||!Array.isArray(edition.notes)||!Number.isInteger(edition.stage))throw Error();
  return edition;
}
export async function cycle(site,cfg,slot,pause=delay){
  const result={status:'Not verified',email:'Failed',message:'Could not read the current live build.'};
  try{
    const before=await live(site);
    const level=Math.min(releases.length-1,before.stage+1);
    await db('SET','rm:stage',level);
    result.message='Vercel did not accept the deployment request.';
    const hook=await fetch(cfg.hook,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!hook.ok)throw Error();
    result.message='Build requested. No new production build was confirmed before timeout.';
    const start=Date.now();
    for(let i=0;i<29&&Date.now()-start<155000;i++){
      await pause(5500);
      let after;
      try{after=await live(site)}catch{continue}
      if(after.id===before.id)continue;
      result.status='Live';
      result.message='New build '+after.id+'. '+(after.total>=before.total?after.total-before.total+' new homepage visits. ':'Counter reset. ')+after.notes.join(' ');
      if(after.approved?.id!==before.approved?.id)result.message+=after.approved?' Published statistics update: '+after.approved.title+'.':' Removed the previous statistics update.';
      if(after.stage>=releases.length-1){
        try{result.message+=' '+await propose(cfg)}
        catch{result.message+=' Proposal generation failed. Check the model and API key.'}
      }
      break;
    }
  }catch{}
  const email={from:cfg.from,to:[cfg.to],subject:'RevolverMaps · '+result.status+' · '+new Date().toISOString().slice(0,16)+' UTC',
    text:result.message+'\n\nDashboard and approvals: '+site+'/admin\nLive site: '+site};
  try{
    const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{'Content-Type':'application/json',
      Authorization:'Bearer '+cfg.resend,'Idempotency-Key':'rm-'+slot},body:JSON.stringify(email),signal:AbortSignal.timeout(12000),redirect:'error'});
    if(r.ok)result.email='Accepted';
  }catch{}
  await history(result);
  return result;
}
export default async function rebuild(req,res){
  const secret=process.env.CRON_SECRET,actual=Buffer.from(req.headers.authorization||''),wanted=Buffer.from('Bearer '+secret);
  if(!['GET','POST'].includes(req.method)||!secret||secret.length<24||actual.length!==wanted.length||!timingSafeEqual(actual,wanted))return reply(res,401,{});
  if(!configured)return reply(res,503,{error:'No database'});
  try{
    const cfg=await settings();
    if(!cfg.enabled)return reply(res,200,{status:'Paused'});
    const site=process.env.SITE_URL||('https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL);
    if(!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(site))return reply(res,503,{error:'Set SITE_URL to the canonical production origin'});
    const slot=Math.floor(Date.now()/1800000);
    if(!await db('SET','rm:cycle:'+slot,'1','NX','EX',3600))return reply(res,200,{status:'Already requested'});
    const result=await cycle(site,cfg,slot);
    return reply(res,result.status==='Live'&&result.email==='Accepted'?200:502,result);
  }catch{return reply(res,503,{error:'Rebuild unavailable'})}
}
