import {posts,publish,threads,chat} from '../lib/community.js';
export async function ownerSession(req){
  const token=req.headers.cookie?.match(/(?:^|; *)rmSession=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!token)return false;
  if(configured){
    const saved=await db('GET',passwordKey);
    return !!saved&&same(await db('GET',sessionKey(token)),hash(saved).toString('hex'));
  }
  if(!process.env.ADMIN_SETUP_KEY||!previewPass)return false;
  if(!persistent)return same(token,active)&&Date.now()<until;
  const state=(await readPrivate('admin')).value;
  return same(state.session,hash(token).toString('hex'))&&Date.now()<state.until;
}
const attempts=new Map();
import {list,moderate} from '../lib/reviews.js';
import {manageMembers} from './account.js';
import {overview} from '../lib/temporary.js';
let previewPass=process.env.ADMIN_PASSWORD_HASH,active='',until=0;
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {decide,rollback,finish} from '../lib/develop.js';
import {persistent,readPrivate,changePrivate} from '../lib/private.js';
import {controls,save,review} from '../lib/control.js';
import {promisify} from 'node:util';
import {db,batch,reply,configured,hourList} from '../lib/db.js';
const hash=s=>createHash('sha256').update(s).digest();
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&timingSafeEqual(hash(a),hash(b));
const random=()=>randomBytes(32).toString('hex');
const derive=async(p,s)=>(await promisify(scrypt)(p,s,32,{N:131072,r:8,p:1,maxmem:192*1024*1024})).toString('hex');
const sessionKey=t=>'rm:session:'+hash(t).toString('hex');
const passwordKey='rm:admin:password';
async function verify(p,saved){
  if(typeof p!=='string'||p.length>256||!saved)return false;
  const [salt,hex]=saved.split('.');
  return same(await derive(p,salt),hex);
}
export default async function admin(req,res){
  const fail=(message,status=403)=>reply(res,status,{error:message});
  res.setHeader('X-Frame-Options','DENY');
  if(!configured&&(!previewPass||!process.env.ADMIN_SETUP_KEY))return fail('Admin access is not configured.',503);
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||
    !req.headers.host||!(req.headers.origin==='https://'+req.headers.host||(!process.env.VERCEL&&req.headers.origin==='http://'+req.headers.host))||
    (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return fail('Invalid request');
  const body=req.body||{},action=body.action;
  const cookie=req.headers.cookie?.match(/(?:^|; )rmSession=([0-9a-f]{64})(?:;|$)/)?.[1]||'';
  function setCookie(token){
    res.setHeader('Set-Cookie',`rmSession=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token?28800:0}${process.env.VERCEL?'; Secure':''}`);
  }
  try{
    if(!configured){
      if(persistent){
        const state=(await readPrivate('admin',action==='dashboard'?30000:0)).value;
        previewPass=state.password||process.env.ADMIN_PASSWORD_HASH;
        active=state.session||'';until=state.until||0;
      }
      const expectedPass=previewPass;
      const authorized=!!cookie&&same(active,persistent?hash(cookie).toString('hex'):cookie)&&Date.now()<until;
      async function issue(password){
        const token=random(),expires=Date.now()+28800000;
        if(persistent){
          if(!await changePrivate('admin',s=>{
            if((s.password||process.env.ADMIN_PASSWORD_HASH)!==expectedPass)return false;
            s.password=password;s.session=hash(token).toString('hex');s.until=expires;return true;
          }))return fail('Retry the login.');
        }else{previewPass=password;active=token;until=expires}
        setCookie(token);return reply(res,200,{ok:true});
      }
      if(action==='state')return reply(res,200,{setup:true,preview:true,blob:persistent,signedIn:authorized});
      if(action==='login'){
        const ip=String(req.headers['x-real-ip']||'local'),now=Date.now();
        for(const [k,v] of attempts)if(v.end<now)attempts.delete(k);
        const bucket=attempts.get(ip)||{n:0,end:now+600000};attempts.set(ip,bucket);
        if(++bucket.n>8)return fail('Please wait ten minutes and try again.',429);
        if(body.username!=='Mike'||!same(body.setupKey,process.env.ADMIN_SETUP_KEY)||!await verify(body.password,previewPass))return fail('Check your username, password and private setup key.');
        return await issue(expectedPass);
      }
      if(!authorized)return fail('Sign in again.',401);
      if(action==='threads')return reply(res,200,{threads:await threads()});
      if(action==='respond')return await chat(body,body.name,true)?reply(res,200,{ok:true}):fail('Check the message and reload the conversation.',400);
      if(action==='publish'&&!await publish(body))return fail('Use a headline and plain text within the limits.',400);
      if(action==='posts'||action==='publish')return reply(res,200,await posts(true));
      if(action==='activity')return reply(res,200,await manageMembers({action:'activity'}));
      if(action==='moderate'&&!await moderate(body))return fail('Refresh reviews and try again.',409);
      if(action==='listReviews'||action==='moderate')return reply(res,200,{reviews:await list(false)});
      if(action==='logout'){if(persistent)await changePrivate('admin',s=>{s.session='';return true});active='';setCookie('');return reply(res,200,{ok:true})}
      if(action==='members'||action==='customer'||action==='manage'){
        try{return reply(res,200,await manageMembers(body))}
        catch(e){return fail(/^(Choose|Enter a valid|The member|Username unavailable|Invalid member|Refresh and)/.test(e.message)?e.message:'Member update unavailable. Reload the list.',400)}
      }
      if(action==='dashboard')return reply(res,200,{...overview(null,Math.max(0,Number(body.offset)||0)),blob:persistent});
      if(persistent&&action==='controls')return reply(res,200,await controls());
      if(persistent&&action==='save')return await save(body)?reply(res,200,{ok:true}):fail('Check your service settings.',400);
      if(persistent&&['finish','decide'].includes(action))return await review(action,body)?reply(res,200,{ok:true}):fail('Refresh the dashboard.',409);
      if(action==='hosts'&&typeof body.id==='string')return reply(res,200,overview(body.id));
      if(action==='change'){
        const p=body.newPassword,salt=random();
        if(typeof p!=='string'||p.length<12||p.length>128||!await verify(body.password,previewPass))return fail('Check your password and enter 12–128 new characters.');
        return await issue(salt+'.'+await derive(p,salt));
      }
      return fail('Connect durable storage to save service settings.');
    }
    const saved=await db('GET',passwordKey);
    if(action==='state')return reply(res,200,{setup:!saved,signedIn:!!(saved&&cookie&&same(await db('GET',sessionKey(cookie)),hash(saved).toString('hex')))});
    if(action==='login'||action==='change'){
      const rate='rm:attempt:'+hash(req.headers['x-real-ip']||'local').toString('hex').slice(0,24);
      const [tries]=await batch([['INCR',rate],['EXPIRE',rate,600]]);
      if(Number(tries)>8)return fail('Try again after 10 minutes.',429);
      if(action==='change'&&(!saved||!cookie||!same(await db('GET',sessionKey(cookie)),hash(saved).toString('hex'))))return fail('Sign in again.');
      const setup=process.env.ADMIN_SETUP_KEY;
      if(body.username!=='Mike'||(saved?!await verify(body.password,saved):
        !(setup?.length>=32&&same(setup,body.setupKey)&&process.env.ADMIN_INITIAL_PASSWORD&&same(process.env.ADMIN_INITIAL_PASSWORD,body.password))))return fail('Sign-in details were not accepted.');
      let current=saved;
      if(!saved||action==='change'){
        const p=body.newPassword;
        if(typeof p!=='string'||p.length<12||p.length>256||p===body.password)return fail('Choose a different password of 12–256 characters.',400);
        const salt=random();
        current=salt+'.'+await derive(p,salt);
        const ok=await db('EVAL',"if (redis.call('GET',KEYS[1]) or '')==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2]);return 1 end return 0",1,passwordKey,saved||'',current);
        if(!Number(ok))return fail('Sign in again.');
      }
      const token=random();
      await batch([['DEL',rate],['SET',sessionKey(token),hash(current).toString('hex'),'EX',28800]]);
      setCookie(token);return reply(res,200,{ok:true});
    }
    if(!saved||!cookie||!same(await db('GET',sessionKey(cookie)),hash(saved).toString('hex')))return fail('Sign in again.',401);
      if(action==='threads')return reply(res,200,{threads:await threads()});
      if(action==='respond')return await chat(body,body.name,true)?reply(res,200,{ok:true}):fail('Check the message and reload the conversation.',400);
      if(action==='publish'&&!await publish(body))return fail('Use a headline and plain text within the limits.',400);
      if(action==='posts'||action==='publish')return reply(res,200,await posts(true));
      if(action==='activity')return reply(res,200,await manageMembers({action:'activity'}));
      if(action==='moderate'&&!await moderate(body))return fail('Refresh reviews and try again.',409);
      if(action==='listReviews'||action==='moderate')return reply(res,200,{reviews:await list(false)});
    if(action==='logout'){
      await db('DEL',sessionKey(cookie));setCookie('');return reply(res,200,{ok:true});
    }
    if(action==='controls')return reply(res,200,await controls());
    if(action==='save')return await save(body)?reply(res,200,{ok:true}):fail('Check the deploy hook, email addresses and enabled services.',400);
    if(action==='decide')return await decide(body.id,body.vote)?reply(res,200,{ok:true}):fail('The proposal has changed. Refresh the page.',409);
    if(action==='finish')return await finish(body.version)?reply(res,200,{ok:true}):fail('Site changed. Refresh and check the deployed revision.',409);
    if(action==='rollback')return await rollback(body.version)?reply(res,200,{ok:true}):fail('Reject pending changes first or refresh the version list.',400);
    if(action==='hosts'){
      if(!/^(?:home|[a-f0-9]{24})$/.test(body.id))return fail('Invalid map',400);
      const pairs=(await db('ZREVRANGE','rm:'+body.id+':hosts',0,99,'WITHSCORES')).flat();
      return reply(res,200,{hosts:Array.from({length:pairs.length/2},(_,i)=>[pairs[i*2],Number(pairs[i*2+1])])});
    }
    if(action==='dashboard'){
      const offset=Number.isSafeInteger(body.offset)&&body.offset>=0?body.offset:0;
      const [total,hours,countries,maps,num,events]=await batch([
        ['GET','rm:all'],['HGETALL','rm:hours'],['ZREVRANGE','rm:countries',0,-1,'WITHSCORES'],
        ['ZREVRANGE','rm:maps',offset,offset+49],['ZCARD','rm:maps'],['LRANGE','rm:history',0,335]
      ]);
      const counts=maps.length?await db('MGET',...maps.map(i=>'rm:'+i+':total')):[];
      return reply(res,200,{total:Number(total),hours:hourList(hours,168),countries:countries.flat(),num:Number(num),
        maps:maps.map((id,i)=>({id,total:Number(counts[i])})),events:events.map(s=>JSON.parse(s)),
        automation:!!process.env.CRON_SECRET,
        mail:!!(process.env.RESEND_API_KEY&&process.env.REPORT_TO&&process.env.REPORT_FROM)});
    }
    return fail('Unknown request.',400);
  }catch{return fail('Admin storage is unavailable.',503)}
}
