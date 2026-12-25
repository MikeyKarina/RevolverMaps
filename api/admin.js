import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {controls,save,decide,rollback} from '../lib/control.js';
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
  if(!configured)return fail('Connect Upstash Redis before signing in.',503);
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||
    !req.headers.host||!(req.headers.origin==='https://'+req.headers.host||(!process.env.VERCEL&&req.headers.origin==='http://'+req.headers.host))||
    (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return fail('Invalid request');
  const body=req.body||{},action=body.action;
  const cookie=req.headers.cookie?.match(/(?:^|; )rmSession=([0-9a-f]{64})(?:;|$)/)?.[1]||'';
  function setCookie(token){
    res.setHeader('Set-Cookie',`rmSession=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token?28800:0}${process.env.VERCEL?'; Secure':''}`);
  }
  try{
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
    if(action==='logout'){
      await db('DEL',sessionKey(cookie));setCookie('');return reply(res,200,{ok:true});
    }
    if(action==='controls')return reply(res,200,await controls());
    if(action==='save')return await save(body)?reply(res,200,{ok:true}):fail('Check the deploy hook, email addresses and enabled services.',400);
    if(action==='decide')return await decide(body.id,body.vote)?reply(res,200,{ok:true}):fail('The proposal has changed. Refresh the page.',409);
    if(action==='rollback')return await rollback()?reply(res,200,{ok:true}):fail('No previous version available.',400);
    if(action==='dashboard'){
      const offset=Number.isSafeInteger(body.offset)&&body.offset>=0?body.offset:0;
      const [total,hours,countries,maps,num,events]=await batch([
        ['GET','rm:all'],['HGETALL','rm:hours'],['ZREVRANGE','rm:countries',0,-1,'WITHSCORES'],
        ['ZREVRANGE','rm:maps',offset,offset+49],['ZCARD','rm:maps'],['LRANGE','rm:history',0,335]
      ]);
      const counts=maps.length?await db('MGET',...maps.map(i=>'rm:'+i+':total')):[];
      return reply(res,200,{total:Number(total),hours:hourList(hours,168),countries,num:Number(num),
        maps:maps.map((id,i)=>({id,total:Number(counts[i])})),events:events.map(s=>JSON.parse(s)),
        automation:!!process.env.CRON_SECRET,
        mail:!!(process.env.RESEND_API_KEY&&process.env.REPORT_TO&&process.env.REPORT_FROM)});
    }
    return fail('Unknown request.',400);
  }catch{return fail('Admin storage is unavailable.',503)}
}
