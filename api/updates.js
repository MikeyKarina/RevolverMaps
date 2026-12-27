import {timingSafeEqual} from 'node:crypto';
import {reply} from '../lib/db.js';
import {persistent} from '../lib/private.js';
import {settings,progress,review} from '../lib/control.js';

export default async function updates(req,res){
 const secret=process.env.CRON_SECRET;
 const auth=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+secret);
 if(!persistent||!secret||auth.length!==expected.length||!timingSafeEqual(auth,expected))return reply(res,403,{error:'Not authorized'});
 try{
   const state=await progress();
   if(req.method==='GET')return reply(res,200,{phase:state.phase,waiting:state.pending?.id,approved:state.approved,decisions:state.log.slice(0,5)});
   if(req.method!=='POST')return reply(res,405,{});
   const {action,title,summary,id,changes}=req.body||{};
   if(['propose','released'].includes(action)&&!await review(action,{title,summary,id,changes}))return reply(res,409,{error:'Refresh state'});
   if(!['propose','released','report'].includes(action))return reply(res,400,{});
   const cfg=await settings();
   if(!cfg.enabled||!cfg.from||!cfg.resend||!cfg.to)return reply(res,200,{email:'disabled'});
   const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+cfg.resend,'Content-Type':'application/json','Idempotency-Key':'mk-'+Math.floor(Date.now()/1800000)},body:JSON.stringify({from:cfg.from,to:[cfg.to],subject:'RevolverMaps · '+String(title).slice(0,100),text:String(summary).slice(0,1500)+'\n\nhttps://revolvermaps-live-mk.vercel.app/admin'}),redirect:'error',signal:AbortSignal.timeout(9000)});
   return reply(res,200,{email:r.ok?'sent':'failed'});
 }catch{return reply(res,503,{error:'Update unavailable'})}
}
