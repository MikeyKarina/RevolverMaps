import {list,submit} from '../lib/reviews.js';
import {limits as plans,catalog} from '../lib/plans.js';
import {persistent,memberRecord,writeMember,readPrivate,changePrivate} from '../lib/private.js';
import {createCipheriv,createDecipheriv,scrypt,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {configured,db,reply} from '../lib/db.js';
const random=(n=32)=>randomBytes(n).toString('hex');
const hash=v=>createHash('sha256').update(v).digest('hex');
const derive=(p,s)=>promisify(scrypt)(p,s,32,{N:32768,r:8,p:1,maxmem:64*1024*1024});
const memory=new Map();
const trial=7*86400000;
const backupKey=process.env.ADMIN_SETUP_KEY&&!configured?createHash('sha256').update('preview-account:'+process.env.ADMIN_SETUP_KEY).digest():null;
function pack(data){
  const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',backupKey,iv);
  const buf=Buffer.concat([c.update(JSON.stringify(data)),c.final()]);
  return Buffer.concat([iv,c.getAuthTag(),buf]).toString('base64url');
}
function unpack(req){
  if(!backupKey)return;
  try{
    const b=Buffer.from(req.headers.cookie.match(/(?:^|; *)rm_preview=([a-zA-Z0-9_-]+)/)[1],'base64url');
    const c=createDecipheriv('aes-256-gcm',backupKey,b.subarray(0,12));c.setAuthTag(b.subarray(12,28));
    const data=JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]));
    if(data.expires>Date.now())return data;
  }catch{}
}
async function get(k){
  if(configured)return db('GET',k);
  if(persistent&&k.startsWith('rm:member:'))return memberRecord(k);
  const item=memory.get(k);if(item?.until>Date.now())return item.value;
  memory.delete(k);return null;
}
async function store(k,value,ttl=0,nx=false){
  if(persistent&&k.startsWith('rm:member:'))return writeMember(k,value,nx);
  if(configured)return db('SET',k,value,...(ttl?['EX',ttl]:[]),...(nx?['NX']:[]));
  if(nx&&memory.has(k)&&memory.get(k).until>Date.now())return false;
  if(memory.size>=2000)memory.delete(memory.keys().next().value);
  memory.set(k,{value,until:Date.now()+(ttl||604800)*1000});return true;
}
function validEmail(email){
  const v=typeof email==='string'?email.trim().toLowerCase():'';
  return v.length<=254&&/^[^\s@]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(v)&&!v.includes('..')?v:null;
}
function profile(u){
  const plan=u.plan||'Trial',trialUntil=u.until||u.created+trial;
  return {name:u.name,email:u.email||'',request:u.request||null,ids:u.ids,created:u.created,plan,trialUntil,limit:plans[plan],active:!u.removed&&Date.now()<trialUntil,removed:!!u.removed,version:u.version||0};
}
export function extend(start,n,unit){
  if(!Number.isInteger(n)||n<1||!Object.hasOwn({days:3650,months:120,years:10},unit)||n>({days:3650,months:120,years:10})[unit])throw Error('Choose a duration of up to ten years.');
  const date=new Date(start);
  if(unit==='days')return start+n*86400000;
  const day=date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth()+n*(unit==='years'?12:1),1);
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(day,last));return +date;
}
// Called only after admin session validation. The public account endpoint never dispatches these actions.
export async function manageMembers(body){
  const prefix='rm:member:';
  const members=async()=>persistent?(await readPrivate('members')).value:
    Object.fromEntries([...memory].filter(([k,v])=>k.startsWith(prefix)&&v.until>Date.now()).map(([k,v])=>[k,v.value]));
  const list=records=>Object.values(records).map(v=>profile(JSON.parse(v))).sort((a,b)=>b.created-a.created);
  if(body.action==='members')return {users:list(await members())};
  const {op,plan,unit,amount}=body,name=String(body.name||'').trim().toLowerCase(),k=prefix+name;
  if(!/^[a-z0-9_-]{3,32}$/.test(name)||['admin','mike'].includes(name))throw Error('Choose a valid non-admin username.');
  if(!['add','update','remove','restore'].includes(op))throw Error('Invalid member action.');
  let newUser;
  if(op==='add'){
    const email=validEmail(body.email),p=body.password,salt=random(16);
    if(!email||typeof p!=='string'||p.length<10||p.length>128)throw Error('Enter a valid email and a password of 10–128 characters.');
    newUser={name,email,salt,password:(await derive(p,salt)).toString('hex'),created:Date.now(),ids:[random(12)]};
  }
  let result;
  function edit(records){
    if(newUser&&(records[k]||Object.keys(records).length>=100))throw Error('Username unavailable or preview capacity reached.');
    const u=newUser||(records[k]&&JSON.parse(records[k]));
    if(!u||(!newUser&&(u.version||0)!==body.version))throw Error('The member changed. Reload the list and try again.');
    if(op==='remove'||op==='restore'){
      u.removed=op==='remove';u.epoch=(u.epoch||0)+1;
    }else{
      if(u.removed||!Object.hasOwn(plans,plan))throw Error('Choose an active member and a valid plan.');
      u.plan=plan;
      if(body.resolve===true)delete u.request;
      if(newUser||amount!==0)u.until=extend(newUser?Date.now():Math.max(Date.now(),profile(u).trialUntil),amount,unit);
    }
    u.version=(u.version||0)+1;
    records[k]=JSON.stringify(u);result={users:list(records)};return true;
  }
  if(persistent){if(!await changePrivate('members',edit))throw Error('Refresh and try again.')}
  else{const records=await members();edit(records);await store(k,records[k])}
  return result;
}
export default async function account(req,res){
  const fail=(error,status=400)=>reply(res,status,{error});
  const secure=!!process.env.VERCEL||req.headers.origin?.startsWith('https://');
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||
      req.headers.origin!==(secure?'https://':'http://')+req.headers.host)return fail('Invalid origin',403);
  const body=req.body||{},action=body.action;
  const token=req.headers.cookie?.match(/(?:^|; *)rm_user=([a-f0-9]{64})(?:;|$)/)?.[1];
  const session=t=>'rm:user-session:'+hash(t);
  const cookie=t=>res.setHeader('Set-Cookie','rm_user='+t+'; Path=/api/account; HttpOnly; SameSite=Strict; Max-Age='+(t?28800:0)+(secure?'; Secure':''));
  const backup=unpack(req);
  function remember(user,t){
    if(!backupKey||!user)return;
    const ck=res.getHeader('Set-Cookie');
    const value=pack({user:persistent?{name:user.name,created:user.created,epoch:user.epoch||0}:user,digest:t?hash(t):'',expires:Date.now()+28800000});
    res.setHeader('Set-Cookie',[...(ck?[ck]:[]),'rm_preview='+value+'; Path=/api/account; HttpOnly; SameSite=Strict; Max-Age=604800'+(secure?'; Secure':'')]);
  }
  const done=user=>reply(res,200,{temporary:!configured&&!persistent,blob:persistent,user:user?profile(user):null});
  try{
    if(action==='reviews')return reply(res,200,{reviews:await list(true)});
    if(action==='logout'){if(token)await store(session(token),'',1);cookie('');remember(backup?.user,'');return done(null)}
    if(['login','register'].includes(action)){
      const rate='rm:account-rate:'+hash(String(req.headers['x-real-ip']||'local'))+':'+Math.floor(Date.now()/600000);
      let count;
      if(configured)count=await db('EVAL',"local n=redis.call('INCR',KEYS[1]);if n==1 then redis.call('EXPIRE',KEYS[1],610) end;return n",1,rate);
      else{count=Number(await get(rate))+1;await store(rate,String(count),610)}
      if(count>20)return fail('Try again in ten minutes.',429);
      const name=String(body.username||'').trim().toLowerCase(),p=body.password;
      if(!/^[a-z0-9_-]{3,32}$/.test(name)||['mike','admin'].includes(name)||typeof p!=='string'||p.length<10||p.length>128)return fail('Use a non-admin username and a password of 10–128 characters.');
      const k='rm:member:'+name;
      let user;
      if(action==='register'){
        const email=validEmail(body.email);if(!email)return fail('Enter a valid email address.');
        if(body.confirm!==p)return fail('The passwords do not match.');
        if(backup?.user.name===name)return fail('Choose another username or check preview capacity.',409);
        const salt=random(16);
        user={name,email,created:Date.now(),salt,password:(await derive(p,salt)).toString('hex'),ids:[random(12)]};
        if(!await store(k,JSON.stringify(user),0,true))return fail('Choose another username or check preview capacity.',409);
      }else{
        user=JSON.parse(await get(k))||(!persistent&&backup?.user.name===name?backup.user:null);
        const digest=await derive(p,user?.salt||random(16));
        if(!user||user.removed||!timingSafeEqual(digest,Buffer.from(user.password,'hex')))return fail('Incorrect sign-in details.',401);
      }
      if(!user.created){user.created=Date.now();await store(k,JSON.stringify(user))}
      if(!configured&&!persistent)await store(k,JSON.stringify(user));
      if(configured)await db('SADD','rm:issued',...user.ids);
      const t=random();await store(session(t),k+'|'+(user.epoch||0),28800);cookie(t);remember(user,t);return done(user);
    }
    const recovered=token&&backup?.digest===hash(token)&&backup.expires>Date.now()?backup.user:null;
    const [k,epoch]=recovered?['rm:member:'+recovered.name,recovered.epoch||0]:String(token&&await get(session(token))||'').split('|');
    const raw=k&&await get(k);
    let user=raw?JSON.parse(raw):persistent?null:recovered;
    if(user?.removed||(user?.epoch||0)!==Number(epoch||0))user=null;
    if(action==='status')return done(user);
    if(!user)return fail('Sign in first.',401);
    if(action==='submitReview'){
      if(!await submit(user.name,body))return fail('One review per account. Use 1–5 stars and 10–500 characters without links or email addresses.',400);
      return reply(res,201,{status:'pending'});
    }
    if(action==='requestPlan'){
      if(configured)return fail('Plan requests are unavailable on this installation.',503);
      const email=validEmail(user.email||body.email);
      if(!email||typeof body.plan!=='string'||!Object.hasOwn(plans,body.plan)||body.plan==='Trial'||!Number.isInteger(body.months)||(!Object.hasOwn(catalog.rates,body.months)&&![3,6].includes(body.months)))return fail('Check your email, plan and billing period.');
      if(user.request?.plan===body.plan&&user.request.months===body.months)return done(user);
      if(user.request&&Date.now()-user.request.created<30000)return fail('Please wait 30 seconds before changing your request.');
      user.email=email;
      user.request={plan:body.plan,months:body.months,created:Date.now()};
      user.version=(user.version||0)+1;
    }else{
      if(action!=='create')return fail('Invalid action');
      if(!profile(user).active)return fail('Your access has expired.',403);
      if(user.ids.length>=profile(user).limit)return fail('You have reached your map limit.');
      user.ids.push(random(12));
    }
    const updated=JSON.stringify(user);
    if(configured){
      const ok=await db('EVAL',"if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);return 1",1,k,raw,updated);
      if(!Number(ok))return fail('Refresh and retry.',409);
      await db('SADD','rm:issued',user.ids.at(-1));
    }else {
      if(persistent){if(!await writeMember(k,updated,false,raw))return fail('Refresh and retry.',409)}
      else await store(k,updated);
      remember(user,token)
    }
    return done(user);
  }catch{return fail('Account storage unavailable.',503)}
}
