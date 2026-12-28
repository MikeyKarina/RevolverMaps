import {human,challenge,identity,posts,chat} from '../lib/community.js';
import {ownerSession} from './admin.js';
import {settings,start,reconcile,validLink,approveTransfer,notifyTransfer,mailSettings,cancelAlert} from '../lib/billing.js';
import {list as listReviews,submit} from '../lib/reviews.js';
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
  memory.set(k,{value,until:k.startsWith('rm:member:')?Infinity:Date.now()+(ttl||604800)*1000});return true;
}
function validEmail(email){
  const v=typeof email==='string'?email.trim().toLowerCase():'';
  return v.length<=254&&/^[^\s@]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(v)&&!v.includes('..')?v:null;
}
async function memberRows(ttl=0){
  const records=persistent?(await readPrivate('members',ttl)).value:
    Object.fromEntries([...memory].filter(([k,v])=>k.startsWith('rm:member:')&&v.until>Date.now()).map(([k,v])=>[k,v.value]));
  return Object.values(records).map(value=>JSON.parse(value));
}
const inviteCode=u=>hash('invite-v1:'+u.ids[0]+':'+u.created+':'+u.name).slice(0,20);
const referralRate=()=>/^(?:[1-9]\d?|100)$/.test(process.env.REFERRAL_PERCENT||'')?Number(process.env.REFERRAL_PERCENT):0;
const isSale=r=>r.mode==='live'||r.mode==='mpesa';
export function referrals(owner,rows){
  const code=inviteCode(owner),pending={USD:0,KES:0};
  let signups=0,sales=0;
  for(const customer of rows){
    if(customer.invitedBy!==code||customer.name===owner.name||customer.email===owner.email)continue;
    signups++;
    const first=customer.receipts?.find(isSale);
    if(!first)continue;
    sales++;
    const currency=first.kes?'KES':'USD';
    pending[currency]+=Math.floor((first.kes?first.kes*100:first.cents)*(customer.rewardRate||0)/100);
  }
  return {code,signups,sales,pending,rate:referralRate()};
}
export async function mapPaused(id,design){
  if(id==='home')return false;
  let owner;
  if(configured){
    const key=await db('GET','rm:owner:'+id);
    if(key)owner=JSON.parse(await get(key));
  }else{
    owner=(await memberRows(30000)).find(u=>u.ids.includes(id));
  }
  // Preserve legacy unassigned maps. The access date is evaluated on every request.
  return !!owner&&(!profile(owner).active||(owner.plan==='Starter'&&design&&!['setupgl','setup','setupcard','setupcounter','setupflags','globe','counter','flags','card'].includes(design)));
}
export function profile(u){
  const owner=u.name==='Mike',plan=u.plan||'Trial',trialUntil=u.until||u.created+trial;
  const {link,...pending}=u.pending||{};
  const now=Date.now(),pauseAt=trialUntil+3*86400000,active=!u.removed&&now<pauseAt;
  const state=u.removed?'Removed':!active?'Paused':now>=trialUntil?'Renewal due':'Active';
  const payment=u.receipts?.filter(isSale).at(-1);
  const term=payment?.until===trialUntil&&payment.plan===plan?
    {start:payment.paid,months:payment.months}:u.term||{start:u.created,days:plan==='Trial'&&!u.until?7:null};
  const agency=owner||active&&['Agency','Studio','Trial'].includes(plan);
  const custom=agency||active&&['Pro','Plus'].includes(plan);
  return {owner,identity:u.identity,lastLogin:u.lastLogin,agency,custom,labels:u.labels||{},pending:u.pending?pending:null,receipt:u.receipts?.length?{...u.receipts.at(-1),digest:undefined}:null,name:u.name,email:u.email||'',request:u.request?{...u.request,alert:undefined,alertSent:!!u.request.alert?.sent,reminderScheduled:!!u.request.alert?.reminder}:null,ids:u.ids,created:u.created,plan,trialUntil,limit:owner?Number.MAX_SAFE_INTEGER:plans[plan],now,pauseAt,state,term,active,removed:!!u.removed,version:u.version||0};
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
  if(body.action==='activity'){
    const [records,reviews]=await Promise.all([members(),listReviews(false)]);
    const events=[],counts={accounts:0,trials:0,requests:0,reviews:0};
    const add=(time,who,type,message)=>{
      if(Number.isFinite(time))events.push({time,who,type,message});
    };
    for(const raw of Object.values(records)){
      const u=JSON.parse(raw),p=profile(u);
      if(u.name==='Mike')continue;
      add(u.lastLogin,u.name,'Sign in','Last sign-in');
      if(!u.removed){
        counts.accounts++;
        if(p.active&&p.plan==='Trial')counts.trials++;
        if(u.request)counts.requests++;
      }
      add(u.created,u.name,'Account','Account created');
      for(const map of u.mapCreated||[])add(map.at,u.name,'Map','Created map '+map.number);
      if(u.request)add(u.request.created,u.name,'Plan',u.request.plan+' requested · '+u.request.months+' mo');
      if(u.pending)add(u.pending.created,u.name,'Checkout',u.pending.plan+' · awaiting verification');
      for(const r of u.receipts||[]){
        const label=r.mode==='test'?'Test payment':r.mode==='mpesa'?'Manual approval':'Verified payment';
        const total=r.kes?'KES '+r.kes:'USD '+(r.cents/100).toFixed(2);
        add(r.paid,u.name,'Payment',label+' · '+r.plan+' · '+total);
      }
    }
    for(const r of reviews){
      if(r.status==='pending')counts.reviews++;
      add(r.created,r.author,'Review','Submitted a review · '+r.rating+'/5');
      add(r.updated,r.author,'Review','Review status · '+r.status);
    }
    events.sort((a,b)=>b.time-a.time);
    return {counts,events:events.slice(0,500),reviewsOnly:!!configured};
  }
  const list=records=>Object.values(records).map(v=>profile(JSON.parse(v))).filter(p=>!p.owner).sort((a,b)=>b.created-a.created);
  if(body.action==='members')return {users:list(await members())};
  const {op,plan,unit,amount}=body,name=String(body.name||'').trim().toLowerCase(),k=prefix+name;
  if(!/^[a-z0-9_-]{3,32}$/.test(name)||['admin','mike'].includes(name))throw Error('Choose a valid non-admin username.');
  if(body.action!=='customer'&&!['add','update','remove','restore','quote','approveTransfer','rejectTransfer'].includes(op))throw Error('Invalid member action.');
  if(body.action==='customer'){
    const records=await members(),raw=records[k];
    if(!raw)throw Error('Refresh and try again.');
    const u=JSON.parse(raw),review=(await listReviews(false)).find(r=>r.author===u.name);
    const rows=Object.values(records).map(v=>JSON.parse(v));
    const referral={...referrals(u,rows),inviter:rows.find(v=>inviteCode(v)===u.invitedBy)?.name,percent:u.rewardRate};
    return {customer:profile(u),referral,mapCreated:u.mapCreated||[],review,
      receipts:(u.receipts||[]).map(({plan,months,mode,paid,until,kes,cents,ref,provider})=>({plan,months,mode,paid,until,kes,cents,ref,provider}))};
  }
  let newUser;
  if(op==='add'){
    const email=validEmail(body.email),p=body.password,salt=random(16);
    if(!email||typeof p!=='string'||p.length<10||p.length>128)throw Error('Enter a valid email and a password of 10–128 characters.');
    newUser={name,email,salt,password:(await derive(p,salt)).toString('hex'),created:Date.now(),ids:[random(12)]};
  }
  const hosted=!!settings()?.mpesa;
  const mail=op==='quote'&&body.kes&&!hosted?await mailSettings():null;
  let result,reminder;
  function edit(records){
    if(newUser&&(records[k]||Object.keys(records).length>=100))throw Error('Username unavailable or preview capacity reached.');
    const u=newUser||(records[k]&&JSON.parse(records[k]));
    if(!u||(!newUser&&(u.version||0)!==body.version))throw Error('The member changed. Reload the list and try again.');
    if(op==='approveTransfer'||op==='rejectTransfer'){
      if(u.removed||!u.request?.code||u.pending)throw Error('Choose a pending transfer.');
      reminder=u.request.alert?.reminder;delete u.request.alert;
      if(op==='approveTransfer'){
        if(body.checked!==true||!approveTransfer(u,records,extend))throw Error('Choose a verified payment with an unused code.');
      }else{delete u.request.code;u.request.rejected=true}
    }else if(op==='quote'&&u.request?.method==='mpesa'){
      if(!hosted&&(process.env.DIRECT_KES_ENABLED!=='yes'||!mail))throw Error('Choose hosted M-PESA or configure direct payments and the verified Resend inbox first.');
      if(u.plan&&u.plan!=='Trial'&&u.plan!==u.request.plan&&u.until>Date.now())throw Error('Choose the current plan for renewal.');
      if(u.removed||u.pending||u.request.kes||!Number.isSafeInteger(body.kes)||body.kes<1||body.kes>250000)throw Error('Choose a request and valid KSh amount.');
      u.request.kes=body.kes;u.request.hosted=hosted;
    }else if(op==='quote'){
      if(u.removed||u.pending||![24,36].includes(u.request?.months)||!Number.isSafeInteger(body.cents)||body.cents<100||body.cents>9999999||body.cents>(catalog.tiers.find(p=>p[0]===u.request.plan)?.[1]||0)*catalog.rates[u.request.months]*u.request.months)throw Error('Choose a pending long-term request and a USD total at or below the published price.');
      u.request.quote=body.cents;
    }else if(op==='remove'||op==='restore'){
      u.removed=op==='remove';u.epoch=(u.epoch||0)+1;
    }else{
      if(u.removed||!Object.hasOwn(plans,plan))throw Error('Choose an active member and a valid plan.');
      if(newUser||amount!==0||u.plan!==plan)u.term={start:Date.now(),[unit]:amount};
      u.plan=plan;
      if(body.resolve===true){if(u.request?.code)throw Error('Choose verify or reject for this transfer.');delete u.request;}
      if(newUser||amount!==0)u.until=extend(newUser?Date.now():Math.max(Date.now(),profile(u).trialUntil),amount,unit);
    }
    u.version=(u.version||0)+1;
    records[k]=JSON.stringify(u);result={users:list(records)};return true;
  }
  if(persistent){if(!await changePrivate('members',edit))throw Error('Refresh and try again.')}
  else{const records=await members();edit(records);await store(k,records[k])}
  if(reminder)result.reminderCanceled=await cancelAlert(await mailSettings(),reminder);
  return result;
}
export default async function account(req,res){
  const fail=(error,status=400)=>reply(res,status,{error});
  const conf=settings();
  const checkout=conf&&req.headers.origin===conf.origin?conf.mode:null;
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
  const done=user=>reply(res,200,{checkout,cardCheckout:conf?.cards?checkout:null,kenya:persistent&&(!!(checkout&&conf.mpesa)||process.env.DIRECT_KES_ENABLED==='yes'),hostedMpesa:!!(checkout&&conf.mpesa),recipient:persistent&&user?.request?.kes&&!user.request.hosted?'+254111610165':undefined,temporary:!configured&&!persistent,blob:persistent,user:user?profile(user):null});
  try{
    if(action==='challenge')return reply(res,200,challenge());
    if(action==='posts')return reply(res,200,await posts());
    if(action==='reviews')return reply(res,200,{reviews:await listReviews(true)});
    if(action==='logout'){if(token)await store(session(token),'',1);cookie('');remember(backup?.user,'');return done(null)}
    if(['login','register'].includes(action)){
      const rate='rm:account-rate:'+hash(String(req.headers['x-real-ip']||'local'))+':'+Math.floor(Date.now()/600000);
      let count;
      if(configured)count=await db('EVAL',"local n=redis.call('INCR',KEYS[1]);if n==1 then redis.call('EXPIRE',KEYS[1],610) end;return n",1,rate);
      else{count=Number(await get(rate))+1;await store(rate,String(count),610)}
      if(count>20)return fail('Try again in ten minutes.',429);
      if(!await human(req,body))return fail('Complete the new verification check and try again.',403);
      const name=String(body.username||'').trim().toLowerCase(),p=body.password;
      if(!/^[a-z0-9_-]{3,32}$/.test(name)||['mike','admin'].includes(name)||typeof p!=='string'||p.length<10||p.length>128)return fail('Use a non-admin username and a password of 10–128 characters.');
      const k='rm:member:'+name;
      let user;
      if(action==='register'){
        const email=validEmail(body.email);if(!email)return fail('Enter a valid email address.');
        if(body.confirm!==p)return fail('The passwords do not match.');
        const details=identity(body,req);
        if(!details)return fail('Check your name, website URL and optional server IP.');
        if(backup?.user.name===name||await get(k))return fail('That username is already taken. Try another or sign in.',409);
        const salt=random(16);
        user={name,email,identity:details,created:Date.now(),salt,password:(await derive(p,salt)).toString('hex'),ids:[random(12)]};
        if(!configured&&typeof body.invite==='string'&&/^[0-9a-f]{20}$/.test(body.invite)){
          const owner=(await memberRows()).find(v=>!v.removed&&v.email!==email&&v.name!==name&&inviteCode(v)===body.invite);
          if(owner){user.invitedBy=body.invite;user.rewardRate=referralRate()}
        }
        if(!await store(k,JSON.stringify(user),0,true))return fail('Choose another username or check preview capacity.',409);
      }else{
        user=JSON.parse(await get(k))||(!persistent&&backup?.user.name===name?backup.user:null);
        const digest=await derive(p,user?.salt||random(16));
        if(!user||user.removed||!timingSafeEqual(digest,Buffer.from(user.password,'hex')))return fail('Incorrect sign-in details.',401);
      }
      if(action==='login'){
        const prev=JSON.stringify(user);
        user.created||=Date.now();user.lastLogin=Date.now();
        if(persistent&&!await writeMember(k,JSON.stringify(user),false,prev))return fail('Account changed. Please sign in again.',409);
        if(configured)await db('EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2]) end",1,k,prev,JSON.stringify(user));
      }
      if(!configured&&!persistent)await store(k,JSON.stringify(user));
      if(configured){
        await db('SADD','rm:issued',...user.ids);
        await db('MSET',...user.ids.flatMap(id=>['rm:owner:'+id,k]));
      }
      const t=random();await store(session(t),k+'|'+(user.epoch||0),28800);cookie(t);remember(user,t);return done(user);
    }
    const recovered=token&&backup?.digest===hash(token)&&backup.expires>Date.now()?backup.user:null;
    let [k,epoch]=recovered?['rm:member:'+recovered.name,recovered.epoch||0]:String(token&&await get(session(token))||'').split('|');
    const isOwner=await ownerSession(req);
    if(isOwner){
      k='rm:member:Mike';epoch=0;
      if(!await get(k)){
        const first={name:'Mike',created:Date.now(),until:253402300799000,plan:'Owner',ids:[random(12)]};
        await store(k,JSON.stringify(first),0,true);
        if(configured){const saved=JSON.parse(await get(k));await db('SADD','rm:issued',...saved.ids);await db('SET','rm:owner:'+saved.ids[0],k)}
      }
    }
    // A different function instance may still have a member list from before signup.
    const raw=k&&(persistent&&action==='status'?await memberRecord(k,0):await get(k));
    let user=raw?JSON.parse(raw):persistent?null:recovered;
    if((user?.name==='Mike'&&!isOwner)||user?.removed||(user?.epoch||0)!==Number(epoch||0))user=null;
    if(action==='status')return done(user);
    if(!user)return fail('Sign in first.',401);

    if(isOwner&&!['create','labelMap','mapExport','reviewStatus'].includes(action))return fail('Use the admin dashboard for this action.',403);
    if(['inbox','message','markRead'].includes(action)){
      const data=await chat(body,user.name);
      return data?reply(res,200,data):fail('Check the message or try again later.',400);
    }
    if(['checkout','checkPayment','closePayment'].includes(action)){
      if(!checkout)return fail('Checkout is not enabled.',503);
      try{
        const fresh=JSON.parse((await readPrivate('members')).value[k]);
        if(!fresh||fresh.removed||fresh.created!==user.created||(fresh.epoch||0)!==Number(epoch||0))return fail('Sign in again.',401);
        if(action==='checkout'){
          if(fresh.pending){
            if(fresh.pending.ref===body.ref&&fresh.pending.mode===checkout&&fresh.pending.provider==='paystack'&&validLink(fresh.pending.link)&&(fresh.pending.kes?conf.mpesa:conf.cards))return reply(res,200,{link:fresh.pending.link});
            return fail('Check your existing payment before starting another.',409);
          }
          if(body.ref)return fail('Refresh your account to see the latest status.',409);
          const pending=await start(conf,fresh,body);
          if(!pending)return fail('Check your selection and email. To switch an active paid plan, contact support.',400);
          const prior=JSON.stringify(fresh);
          fresh.pending=pending;fresh.version=(fresh.version||0)+1;
          if(!await writeMember(k,JSON.stringify(fresh),false,prior))return fail('Refresh your account and try again.',409);
          return reply(res,200,{link:pending.link});
        }
        if(typeof body.ref!=='string'||!/^rm-[a-f0-9]{40}$/.test(body.ref))return fail('Invalid reference.');
        const state=await reconcile(conf,k,body.ref,extend,action==='closePayment');
        return reply(res,200,{state});
      }catch{return fail('Unable to confirm with Paystack. Check your account before trying again.',503)}
    }
    if(action==='referrals'){
      if(configured)return fail('Referrals unavailable.',503);
      return reply(res,200,referrals(user,await memberRows(5000)));
    }
    if(action==='reviewStatus'){
      const own=(await listReviews(false)).find(r=>r.author===user.name);
      return reply(res,200,{submitted:!!own,status:own?.status});
    }
    if(action==='mapExport'){
      if(!profile(user).agency)return fail('Agency access required.',403);
      return reply(res,200,{maps:user.ids.map((id,i)=>({id,title:user.labels?.[id]?.title||'Map '+(i+1),client:user.labels?.[id]?.client||''}))});
    }
    if(action==='submitReview'){
      if(!await submit(user.name,body))return fail('One review per account. Use 1–5 stars and 10–500 characters without links or email addresses.',400);
      return reply(res,201,{status:'pending'});
    }
    if(action==='labelMap'){
      const rights=profile(user);
      if(!rights.custom||!user.ids.includes(body.id)||(!rights.agency&&body.client!==undefined))return fail('Check your plan or map ID.',403);
      const valid=s=>typeof s==='string'&&s.length<=60&&!/[<>\x00-\x1f]/.test(s);
      if(!valid(body.title)||(rights.agency&&!valid(body.client)))return fail('Enter up to 60 plain text characters.');
      user.labels??={};
      user.labels[body.id]={title:body.title.trim(),client:rights.agency?body.client.trim():user.labels[body.id]?.client||''};
      user.version=(user.version||0)+1;
    }else if(action==='transfer'){
      const code=typeof body.code==='string'?body.code.trim().toUpperCase():'';
      if(!persistent||user.pending||user.request?.hosted||!user.request?.kes||user.request.code||body.kes!==user.request.kes||body.created!==user.request.created||!/^[A-Z0-9]{10}$/.test(code))return fail('Check the 10-character M-PESA code and refresh your request.');
      user.request.code=code;user.request.submitted=Date.now();delete user.request.rejected;
      user.version=(user.version||0)+1;
    }else if(action==='requestPlan'){
      if(body.method==='mpesa'&&(!persistent||![1,12,24,36].includes(body.months)))return fail('M-PESA requests are unavailable.',503);
      if(user.request?.kes)return fail('Finish your open M-PESA request first.',409);
      if(user.pending)return fail('Check your open payment first.',409);
      if(configured)return fail('Plan requests are unavailable on this installation.',503);
      const email=validEmail(user.email||body.email);
      if(!email||typeof body.plan!=='string'||!Object.hasOwn(plans,body.plan)||body.plan==='Trial'||!Number.isInteger(body.months)||(!Object.hasOwn(catalog.rates,body.months)&&![3,6].includes(body.months)))return fail('Check your email, plan and billing period.');
      if(user.request?.plan===body.plan&&user.request.months===body.months&&user.request.method===(body.method==='mpesa'?'mpesa':'card'))return done(user);
      if(user.request&&Date.now()-user.request.created<30000)return fail('Please wait 30 seconds before changing your request.');
      user.email=email;
      user.request={method:body.method==='mpesa'?'mpesa':'card',details:typeof body.details==='string'?body.details.trim().slice(0,240):'',plan:body.plan,months:body.months,created:Date.now()};
      user.version=(user.version||0)+1;
    }else{
      if(action!=='create')return fail('Invalid action');
      if(!profile(user).active)return fail('Your maps are paused. Renew your plan to resume.',403);
      if(user.ids.length>=profile(user).limit)return fail('You have reached your map limit.');
      user.ids.push(random(12));
      (user.mapCreated??=[]).push({at:Date.now(),number:user.ids.length});
    }
    const updated=JSON.stringify(user);
    if(configured){
      const ok=await db('EVAL',"if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);return 1",1,k,raw,updated);
      if(!Number(ok))return fail('Refresh and retry.',409);
      await db('SADD','rm:issued',user.ids.at(-1));
      await db('SET','rm:owner:'+user.ids.at(-1),k);
    }else {
      if(persistent){if(!await writeMember(k,updated,false,raw))return fail('Refresh and retry.',409)}
      else await store(k,updated);
      if(!isOwner)remember(user,token);

      if(action==='transfer'){
        const mail=await mailSettings();
        if(mail){
          const alert=await notifyTransfer(mail,user);
          try{
            const attached=await changePrivate('members',records=>{
              const u=JSON.parse(records[k]);
              if(!u.request?.code||u.request.submitted!==user.request.submitted)return false;
              u.request.alert=alert;records[k]=JSON.stringify(u);return true;
            });
            if(!attached&&alert.reminder)await cancelAlert(mail,alert.reminder);
          }catch{/* A scheduled reminder can still arrive after manual review. */}
        }
      }
    }
    return done(user);
  }catch{return fail('Account storage unavailable.',503)}
}
