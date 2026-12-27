import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto';
import {persistent,readPrivate,changePrivate} from './private.js';
import {targets} from './replica.js';
import {development} from './develop.js';
import {db} from './db.js';
const secret=()=>createHash('sha256').update('rm/settings/'+process.env.ADMIN_SETUP_KEY).digest();
const keys=['hook','resend','ai'];
export async function settings(){
  const raw=persistent?(await readPrivate('settings',60000)).value.data:await db('GET','rm:settings');
  if(!raw)return {price:'Free',description:'All visitor widgets and live statistics. Sign in to save your widgets.',model:'gpt-4.1-mini'};
  if(!process.env.ADMIN_SETUP_KEY)throw Error('Setup key missing');
  const [iv,tag,data]=raw.split('.').map(s=>Buffer.from(s,'base64'));
  const cipher=createDecipheriv('aes-256-gcm',secret(),iv);
  cipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([cipher.update(data),cipher.final()]).toString());
}
export function publicSettings(cfg){
  return {price:cfg.price,description:cfg.description,contact:cfg.contact||''};
}
export async function controls(){
  const cfg=await settings();
  return {...cfg,to:cfg.to||process.env.REPORT_TO||'',...Object.fromEntries(keys.map(k=>[k,!!cfg[k]])),
    ...(persistent?await progress():await development())};
}
export async function save(data){
  if(!process.env.ADMIN_SETUP_KEY||process.env.ADMIN_SETUP_KEY.length<32)return false;
  const cfg=await settings();
  for(const k of [...keys,'price','description','contact','from','to','model','focus']){
    const v=String(data[k]??'').trim();
    if(!v&&keys.includes(k))continue;
    if(v.length>({price:50,description:260,focus:500}[k]||350)||/[\r\n]/.test(v))return false;
    cfg[k]=v;
  }
  if(cfg.hook&&!/^https:\/\/api\.vercel\.com\/v1\/integrations\/deploy\/[a-z0-9_-]+\/[a-z0-9_-]+$/i.test(cfg.hook))return false;
  for(const k of ['from','to','contact'])if(cfg[k]&&!/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(cfg[k]))return false;
  cfg.enabled=!!data.enabled;cfg.develop=!!data.develop;
  if(cfg.enabled&&!(cfg.resend&&cfg.from&&cfg.to&&(persistent||cfg.hook)))return false;
  if(cfg.develop&&!(cfg.ai&&cfg.model))return false;
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret(),iv);
  const buf=Buffer.concat([cipher.update(JSON.stringify(cfg)),cipher.final()]);
  if(persistent)return changePrivate('settings',state=>{state.data=[iv,cipher.getAuthTag(),buf].map(b=>b.toString('base64')).join('.');return true});
  await db('SET','rm:settings',[iv,cipher.getAuthTag(),buf].map(b=>b.toString('base64')).join('.'));
  await db('SET','rm:public',JSON.stringify(publicSettings(cfg)));
  return true;
}

export async function progress(){
  const state=(await readPrivate('roadmap',15000)).value;
  return {phase:state.phase||'replica',version:'investor',title:'Investor preview',rollbackCount:0,
    goals:targets.map(([key,title,description])=>({key,title,description,done:true})),log:state.log||[],pending:state.pending||null,approved:state.approved||null};
}
export async function review(action,data){
  return changePrivate('roadmap',state=>{
    let vote=action,title=data.title||'Replica confirmed';
    if(action==='finish'){
      if(state.phase==='review'||data.version!=='investor')return false;
      state.phase='review';
    }else if(action==='propose'){
      if(state.phase!=='review'||state.pending||state.approved||!data.id||!data.title||typeof data.changes!=='string'||data.changes.length>70000)return false;
      state.pending={id:data.id,title,summary:data.summary,changes:data.changes};
    }else if(action==='decide'){
      if(!state.pending||state.pending.id!==data.id||!['approve','reject'].includes(data.vote))return false;
      title=state.pending.title;vote=data.vote;
      if(vote==='approve')state.approved=state.pending.id;
      state.pending=null;
    }else if(action==='released'){
      if(!state.approved||data.id!==state.approved)return false;
      state.approved=null;
    }else return false;
    state.log=[{vote,title,time:new Date().toISOString()},...(state.log||[])].slice(0,30);return true;
  });
}
