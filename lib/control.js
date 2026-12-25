import {createCipheriv,createDecipheriv,randomBytes,randomUUID,createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {db,batch} from './db.js';
const secret=()=>createHash('sha256').update('rm/settings/'+process.env.ADMIN_SETUP_KEY).digest();
const keys=['hook','resend','ai'];
export async function settings(){
  const raw=await db('GET','rm:settings');
  if(!raw)return {price:'Free',description:'All visitor widgets and live statistics. No registration required.',model:'gpt-4.1-mini'};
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
  const [pending,approved,log]=await batch([['GET','rm:proposal'],['GET','rm:approved'],['LRANGE','rm:decisions',0,29]]);
  return {...cfg,to:cfg.to||process.env.REPORT_TO||'',...Object.fromEntries(keys.map(k=>[k,!!cfg[k]])),
    pending:JSON.parse(pending),approved:JSON.parse(approved),log:log.map(i=>JSON.parse(i))};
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
  if(cfg.enabled&&!(cfg.resend&&cfg.from&&cfg.to&&cfg.hook))return false;
  if(cfg.develop&&!(cfg.ai&&cfg.model))return false;
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret(),iv);
  const buf=Buffer.concat([cipher.update(JSON.stringify(cfg)),cipher.final()]);
  await db('SET','rm:settings',[iv,cipher.getAuthTag(),buf].map(b=>b.toString('base64')).join('.'));
  await db('SET','rm:public',JSON.stringify(publicSettings(cfg)));
  return true;
}
export function parseProposal(json){
  const parsed=JSON.parse(json);
  for(const [k,len] of [['title',85],['summary',280],['code',3500]]){
    if(typeof parsed[k]!=='string'||!parsed[k].trim()||parsed[k].length>len)throw Error('Invalid proposal');
  }
  // Compile only. Generated code is never evaluated on the server.
  new Script('(function(hours,total){ "use strict";\n'+parsed.code+'\n})');
  return {id:randomUUID(),title:parsed.title,summary:parsed.summary,code:parsed.code};
}
export async function propose(cfg){
  if(!cfg.develop)return 'Code proposals are disabled.';
  const [waiting,latest,history]=await batch([['GET','rm:proposal'],['GET','rm:approved'],['LRANGE','rm:decisions',0,19]]);
  if(waiting)return 'Waiting for approval: '+JSON.parse(waiting).title;
  const input='Develop one useful improvement to the public visitor statistics analysis panel. Supply a JavaScript function BODY with parameters hours (24 nonnegative hourly counts, oldest first, UTC including current hour), total (all-time count). Return a plain object with title, value, detail, all strings, showing a useful insight even for zero traffic. Use only pure arithmetic, array operations and formatting. No HTML, dependencies, requests, network, evaluation, storage, I/O or randomness. Replace the current panel with improved analysis. Do not repeat recent changes. Current module: '+(latest||'none')+' Recent decisions: '+history.join(' ')+' Operator focus: '+(cfg.focus||'Make the analysis more informative.');
  const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+cfg.ai,'Content-Type':'application/json'},body:JSON.stringify({
    model:cfg.model,store:false,input,max_output_tokens:1600,text:{format:{type:'json_schema',name:'improvement',strict:true,
    schema:{type:'object',additionalProperties:false,properties:{title:{type:'string'},summary:{type:'string'},code:{type:'string'}},required:['title','summary','code']}}}
  }),signal:AbortSignal.timeout(30000),redirect:'error'});
  if(!res.ok)throw Error('Model request failed');
  const raw=await res.json(),p=parseProposal(raw.output.flatMap(o=>o.content||[]).find(c=>c.type==='output_text').text);
  if(p.code===JSON.parse(latest)?.code)throw Error('No change');
  await db('SET','rm:proposal',JSON.stringify(p),'NX');
  return 'Review requested: '+p.title+' — '+p.summary;
}
export async function decide(id,vote){
  const pending=await db('GET','rm:proposal');
  const p=JSON.parse(pending);
  if(!p||p.id!==id||!['approve','reject'].includes(vote))return false;
  const event={title:p.title,vote,time:new Date().toISOString()};
  return Number(await db('EVAL',`
    if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end
    if ARGV[2]=='approve' then
      redis.call('LPUSH',KEYS[4],redis.call('GET',KEYS[2]) or 'null')
      redis.call('LTRIM',KEYS[4],0,29)
      redis.call('SET',KEYS[2],ARGV[1])
    end
    redis.call('DEL',KEYS[1])
    redis.call('LPUSH',KEYS[3],ARGV[3])
    redis.call('LTRIM',KEYS[3],0,29)
    return 1`,4,'rm:proposal','rm:approved','rm:decisions','rm:versions',pending,vote,JSON.stringify(event)))===1;
}
export async function rollback(){
  return Number(await db('EVAL',`
  local version=redis.call('LPOP',KEYS[1])
  if not version then return 0 end
  redis.call('SET',KEYS[2],version)
  return 1`,2,'rm:versions','rm:approved'))===1;
}
