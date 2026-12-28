import {persistent,readPrivate,changePrivate} from './private.js';
import {configured,db} from './db.js';
import {randomBytes,randomInt,createHmac,timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';

const key=process.env.ADMIN_SETUP_KEY||process.env.BLOB_READ_WRITE_TOKEN||randomBytes(32);
const mac=value=>createHmac('sha256',key).update('rm-verify:'+value).digest('hex');
const spent=new Map();
export function challenge(){
  if(process.env.TURNSTILE_SITE_KEY&&process.env.TURNSTILE_SECRET_KEY)return {site:process.env.TURNSTILE_SITE_KEY};
  const x=randomInt(2,16),y=randomInt(2,16),nonce=Date.now()+'.'+randomBytes(12).toString('hex');
  return {question:x+' + '+y,proof:nonce+'.'+mac(nonce+':'+(x+y))};
}
export async function human(req,b){
  if(b.fax)return false;
  if(process.env.TURNSTILE_SITE_KEY&&process.env.TURNSTILE_SECRET_KEY){
    if(typeof b.response!=='string'||b.response.length>2048)return false;
    const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:b.response}),signal:AbortSignal.timeout(8000)});
    const data=await r.json();
    return data.success&&data.hostname===req.headers.host.split(':')[0]&&data.action==='account';
  }
  const [at,id,sig]=String(b.proof||'').split('.');
  const nonce=at+'.'+id,now=Date.now();
  if(!/^\d{13}$/.test(at)||!/^\w{24}$/.test(id||'')||!(/^[a-f0-9]{64}$/.test(sig||''))||now-at>300000||at>now||!/^[0-9]{1,2}$/.test(b.answer)||spent.has(nonce))return false;
  if(!timingSafeEqual(Buffer.from(sig),Buffer.from(mac(nonce+':'+b.answer))))return false;
  if(configured)return !!await db('SET','rm:human:'+nonce,'1','EX',300,'NX');
  for(const [i,t] of spent)if(now-t>300000)spent.delete(i);
  if(spent.size>=5000)return false;
  spent.set(nonce,now);return true;
}
const clean=(s,max)=>typeof s==='string'&&s.trim().length<=max&&!/[<>\x00-\x08\x0b-\x1f]/.test(s)?s.trim():'';
export function identity(b,req){
  const company=b.type==='company',fields=company?['company']:['first','surname'],record={type:company?'Company':'Individual'};
  for(const f of fields){const v=clean(b[f],80);if(!v||!/[\p{L}\p{N}]/u.test(v))return;record[f]=v}
  const ip=req.headers['x-real-ip'];
  if(b.retain==='yes'&&isIP(ip)){record.signupIP=ip;record.consentedAt=Date.now()}
  if(b.serverIP){if(!isIP(b.serverIP))return;record.serverIP=b.serverIP}
  if(b.website){try{const url=new URL(b.website);if(!/^https?:$/.test(url.protocol)||url.hostname.length>253)return;record.website=url.hostname}catch{return}}
  return record;
}
const memory=new Map();
async function read(k,ttl=0){
  if(configured)return JSON.parse(await db('GET','rm:'+k)||'{}');
  if(persistent)return (await readPrivate(k,ttl)).value;
  return structuredClone(memory.get(k)||{});
}
async function change(k,fn){
  if(persistent)return changePrivate(k,fn);
  if(!configured){
    const v=structuredClone(memory.get(k)||{});
    if(!fn(v))return false;memory.set(k,v);return true;
  }
  const raw=await db('GET','rm:'+k),v=JSON.parse(raw||'{}');
  if(!fn(v))return false;
  return !!Number(await db('EVAL',"if (redis.call('GET',KEYS[1]) or '')~=ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);return 1",1,'rm:'+k,raw||'',JSON.stringify(v)));
}
export async function posts(fresh=false){return read('bulletin',fresh?0:30000)}
export async function publish(b){
  const title=clean(b.title,90),text=clean(b.text,1800),page=clean(b.page,40);
  return change('bulletin',d=>{
    d.pages??={};d.news??=[];
    if(b.kind==='clear')delete d.banner;
    else if(b.kind==='delete')d.news=d.news.filter(n=>n.at!==b.at);
    else if(b.kind==='reset'&&/^[a-z][a-z0-9]{0,39}$/.test(page))delete d.pages[page];
    else if(!title||!text)return false;
    else if(b.kind==='news'){if(d.news.length>=50)return false;d.news.unshift({title,text,at:Date.now()})}
    else if(b.kind==='page'&&/^[a-z][a-z0-9]{0,39}$/.test(page))d.pages[page]={title,text};
    else if(['sale','release','friday','notice'].includes(b.kind))d.banner={kind:b.kind,title,text,at:Date.now()};
    else return false;
    return true;
  });
}
export async function threads(){return Object.values(await read('support')).sort((a,b)=>b.updated-a.updated)}
export async function chat(b,name,admin=false){
  const id='user-'+name;
  if(!/^[a-z0-9_-]{3,32}$/.test(name))return;
  const text=clean(b.text,1200);
  if(b.action==='message'||admin){
    if(!text||!await change('support',d=>{
      if(admin&&!d[id])return false;
      const t=d[id]??={name,items:[],read:0};
      if(t.items.length>=200||(!admin&&t.items.filter(m=>!m.admin&&Date.now()-m.at<60000).length>=6))return false;
      t.updated=Date.now();t.items.push({at:t.updated,admin,text});return true;
    }))return;
  }else if(b.action==='markRead'){
    if(!await change('support',d=>{
      const t=d[id]??={name,items:[],read:0};
      if(!Number.isSafeInteger(b.through)||b.through>Date.now())return false;
      t.read=Math.max(t.read,b.through);return true;
    }))return;
  }
  const t=(await read('support'))[id]||{name,items:[],read:0};
  const {banner,news=[]}=await posts();
  return {...t,updates:[banner,...news].filter(Boolean)};
}
