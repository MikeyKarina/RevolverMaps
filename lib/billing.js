import {settings as serviceSettings} from './control.js';
import {randomBytes,timingSafeEqual,createHash,createHmac} from 'node:crypto';
import {catalog} from './plans.js';
import {persistent,readPrivate,changePrivate} from './private.js';

export function settings(env=process.env,durable=persistent){
  const {PAYSTACK_SECRET_KEY:key,PAYSTACK_WEBHOOK_SECRET:secret,CHECKOUT_ORIGIN:origin,CHECKOUT_MODE:mode}=env;
  const cards=env.PAYSTACK_USD_ENABLED==='yes',mpesa=env.PAYSTACK_MPESA_ENABLED==='yes';
  if(!durable||(!cards&&!mpesa)||!key||!/^https:\/\/[a-z0-9.-]+$/.test(origin))return;
  if(secret&&!secret.startsWith('whsec_'))return;
  if(mode==='test'&&key.startsWith('sk_test_')&&env.VERCEL_ENV!=='production')return {mode,key,secret,origin,cards,mpesa};
  if(mode==='live'&&key.startsWith('sk_live_')&&env.CHECKOUT_APPROVED==='PAYSTACK-USD-5-10-20-100-95-90-80-v3'&&env.VERCEL_ENV==='production')return {mode,key,secret,origin,cards,mpesa};
}
export function quote(user,plan,months){
  const row=catalog.tiers.find(p=>p[0]===plan);
  if(!row||!Number.isInteger(months)||!Object.hasOwn(catalog.rates,months))return;
  const rate=catalog.rates[months],r=user.request;
  if(rate){
    const total=row[1]*rate*months;
    if(r?.plan===plan&&r.months===months&&months>=24&&Number.isSafeInteger(r.quote)&&r.quote>0)return Math.min(total,r.quote);
    return total;
  }
  if(r?.plan===plan&&r.months===months)return r.quote;
}
export async function provider(conf,path,payload){
  const r=await fetch('https://api.paystack.co/'+path,{
    method:payload?'POST':'GET',headers:{Authorization:'Bearer '+conf.key,'Content-Type':'application/json'},
    body:payload?JSON.stringify(payload):undefined,redirect:'error',signal:AbortSignal.timeout(8500)
  });
  if(!r.ok)throw Error('Provider unavailable');
  const result=await r.json();
  if(result.status!==true||!result.data)throw Error('Provider unavailable');
  return result.data;
}
export async function start(conf,user,body,send=provider){
  
  const {plan,months,cents,kes}=body,mpesa=body.method==='mpesa',r=user.request;
  if(!user.email||user.pending||user.removed)return;
  if(mpesa){
    if(!conf.mpesa||!r?.hosted||r.method!=='mpesa'||r.code||r.plan!==plan||r.months!==months||!Number.isSafeInteger(kes)||kes<1||r.kes!==kes||r.created!==body.created)return;
  }else if(!conf.cards||r?.kes||!Number.isSafeInteger(cents)||cents<=0||quote(user,plan,months)!==cents)return;

  if(user.plan&&user.plan!=='Trial'&&user.plan!==plan&&user.until>Date.now())return;
  const ref='rm-'+randomBytes(20).toString('hex'),created=Date.now();
  const data=await send(conf,'transaction/initialize',{
    reference:ref,currency:mpesa?'KES':'USD',amount:String(mpesa?kes*100:cents),
    channels:[mpesa?'mobile_money':'card'],callback_url:conf.origin+'/account.html',email:user.email
  });
  const link=data.authorization_url;
  if(data.reference!==ref||!validLink(link))throw Error('Invalid checkout');
  return {provider:'paystack',plan,months,...(mpesa?{kes}:{cents}),ref,created,mode:conf.mode,link};
}
export function validLink(link){
  return typeof link==='string'&&/^https:\/\/checkout\.paystack\.com\/[A-Za-z0-9_-]+$/.test(link);
}
export function match(order,tx,email){
  return order.provider==='paystack'&&tx?.reference===order.ref&&tx.domain===order.mode&&
    tx.status==='success'&&tx.currency===(order.kes?'KES':'USD')&&tx.channel===(order.kes?'mobile_money':'card')&&
    /^[1-9]\d*$/.test(String(tx.id))&&(typeof tx.id==='string'||Number.isSafeInteger(tx.id))&&
    Number.isSafeInteger(tx.amount)&&tx.amount===(order.kes?order.kes*100:order.cents)&&
    typeof tx.customer?.email==='string'&&tx.customer.email.trim().toLowerCase()===email;
}
export function find(user,ref){
  return user.pending?.ref===ref?user.pending:user.closed?.find(r=>r.ref===ref);
}
export function settle(user,ref,tx,extend,now=Date.now()){
  const order=find(user,ref);
  if(!order||user.removed||!match(order,tx,user.email))return false;
  const {plan,months,cents,created,mode}=order;
  if(mode==='live'){
    user.plan=plan;
    user.until=extend(Math.max(now,user.until||user.created+7*86400000),months,'months');
    if(user.request?.plan===plan&&user.request.months===months)delete user.request;
  }
  user.receipts??=[];
  user.receipts.push({provider:order.provider,ref,plan,months,...(order.kes?{kes:order.kes}:{cents}),created,paid:now,mode,id:String(tx.id),until:mode==='live'?user.until:null});
  user.version=(user.version||0)+1;
  if(user.pending?.ref===ref)delete user.pending;
  else user.closed=user.closed.filter(r=>r.ref!==ref);
  return true;
}
export async function reconcile(conf,k,ref,extend,close=false){
  const raw=(await readPrivate('members')).value[k];
  if(!raw)return 'unknown';
  const member=JSON.parse(raw),order=find(member,ref);
  if(member.receipts?.some(r=>r.ref===ref))return 'verified';
  if(member.removed||!order||order.provider!=='paystack'||order.mode!==conf.mode)return 'unknown';
  let tx;
  try{tx=await provider(conf,'transaction/verify/'+encodeURIComponent(ref))}
  catch{return 'pending'}
  if(tx?.status==='success'){
    if(!match(order,tx,member.email))return 'review';
    const changed=await changePrivate('members',records=>{
      const u=JSON.parse(records[k]);
      if(Object.values(records).some(raw=>JSON.parse(raw).receipts?.some(r=>r.provider==='paystack'&&r.mode===conf.mode&&r.id===String(tx.id))))return false;
      if(!settle(u,ref,tx,extend))return false;
      records[k]=JSON.stringify(u);return true;
    });

    if(changed&&order.kes&&order.mode==='live'){
      try{
        const cfg=await mailSettings();
        if(cfg)await mailCall(cfg,'',{from:cfg.from,to:[cfg.to],subject:'M-PESA verified · '+order.plan,
          text:`Paystack confirmed KSh ${order.kes} for ${member.name}. ${order.plan} access was granted for ${order.months} months. Reference ${ref}. No approval needed.`},'verified-'+ref);
      }catch{/* Notification failures must not roll back enrollment. */}
    }
    return changed?'verified':'pending';

  }
  if(close&&member.pending?.ref===ref){
    // Retain the reference so a late success can still be reconciled.
    if(!['failed','abandoned'].includes(tx?.status)||tx.reference!==ref||tx.domain!==order.mode)return 'pending';
    const changed=await changePrivate('members',records=>{
      const u=JSON.parse(records[k]);
      if(u.pending?.ref!==ref)return false;
      u.closed??=[];const {link,...details}=u.pending;u.closed.push(details);
      delete u.pending;u.version=(u.version||0)+1;
      records[k]=JSON.stringify(u);return true;
    });
    return changed?'closed':'pending';
  }
  return ['failed','abandoned'].includes(tx?.status)?'failed':'pending';
}
export function authentic(raw,headers,conf,now=Math.floor(Date.now()/1000)){
  if(!Buffer.isBuffer(raw))return false;
  const digest=createHmac('sha512',conf.secret||conf.key);
  function equal(hex,expected){
    return /^[a-f0-9]{128}$/.test(hex)&&timingSafeEqual(Buffer.from(hex,'hex'),expected);
  }
  if(!conf.secret)return equal(headers.get('x-paystack-signature')||'',digest.update(raw).digest());
  const parts=(headers.get('paystack-signature')||'').split(',').map(s=>s.trim());
  const stamp=parts.find(s=>/^t=\d+$/.test(s))?.slice(2);
  if(!stamp||Math.abs(now-Number(stamp))>300)return false;
  const expected=digest.update(stamp+'.').update(raw).digest();
  return parts.some(s=>/^v1=whk_[^:]+:/.test(s)&&equal(s.slice(s.indexOf(':')+1),expected));
}
export async function webhook(raw,headers,conf,extend){
  if(!authentic(raw,headers,conf))return 401;
  const event=JSON.parse(raw.toString('utf8')),ref=event.data?.reference;
  if(event.event!=='charge.success'||event.data?.status!=='success'||typeof ref!=='string'||!/^rm-[a-f0-9]{40}$/.test(ref))return 200;
  const entries=(await readPrivate('members')).value;
  for(const [k,raw] of Object.entries(entries)){
    const u=JSON.parse(raw);
    if(u.receipts?.some(r=>r.ref===ref))return 200;
    if(find(u,ref))return (await reconcile(conf,k,ref,extend))==='verified'?200:503;
  }
  return 503;
}

export function approveTransfer(user,records,extend,now=Date.now()){
  const {plan,months,method,kes,code,created}=user.request||{};
  if(user.request?.hosted||method!=='mpesa'||!kes||!code||user.pending||user.removed||![1,12,24,36].includes(months))return false;
  const digest=createHash('sha256').update(code).digest('hex');
  if(Object.values(records).some(v=>JSON.parse(v).receipts?.some(r=>r.digest===digest)))return false;
  user.plan=plan;
  user.until=extend(Math.max(now,user.until||user.created+7*86400000),months,'months');
  user.receipts??=[];
  user.receipts.push({ref:'KE-'+randomBytes(8).toString('hex'),digest,plan,months,kes,created,paid:now,mode:'mpesa',until:user.until});
  delete user.request;
  return true;
}

export function mailConfig(cfg){
  const to=cfg.to||process.env.REPORT_TO||'';
  if(!cfg.from||!cfg.resend||createHash('sha256').update(to.trim().toLowerCase()).digest('hex')!=='6e159603447714d48d0776bd12ba05f88fd372d32636c617906e6ecd61146c28')return;
  return {to:to.trim(),from:cfg.from,key:cfg.resend};
}
export async function mailCall(cfg,path,params,key,send=fetch){
  const result=await send('https://api.resend.com/emails'+path,{method:'POST',redirect:'error',
    headers:{Authorization:'Bearer '+cfg.key,'Content-Type':'application/json',...(key?{'Idempotency-Key':key}:{})},
    body:params?JSON.stringify(params):undefined,signal:AbortSignal.timeout(6000)});
  if(!result.ok)throw Error('Email unavailable');
  const {id}=await result.json();if(!id)throw Error('Email unavailable');return id;
}
export async function notifyTransfer(cfg,user,send=fetch){
  const {submitted,plan,months,kes}=user.request;
  const mail=(later)=>mailCall(cfg,'',{
    from:cfg.from,to:[cfg.to],
    subject:(later?'Reminder · ':'')+'M-PESA approval requested · '+user.name,
    text:`${user.name} submitted an M-PESA code for ${plan} · ${months} mo · KSh ${kes}. This is a customer claim, not proof of payment. Check your M-PESA statement and compare the sender, amount and code in Admin → Members → Edit plan. Only approve a match.\n\nhttps://revolvermaps-live-mk.vercel.app/admin\n\nIgnore this message if already resolved.`,
    ...(later?{scheduled_at:new Date(submitted+300000).toISOString()}:{})
  },'transfer-'+user.name+'-'+submitted+'-'+Number(later),send);
  const [first,later]=await Promise.allSettled([mail(false),mail(true)]);
  return {sent:!!first.value,reminder:later.value||null};
}
export async function cancelAlert(cfg,id,send=fetch){
  if(!cfg||!id)return false;
  try{return !!await mailCall(cfg,'/'+encodeURIComponent(id)+'/cancel',null,null,send)}catch{return false}
}

export async function mailSettings(){try{return mailConfig(await serviceSettings())}catch{return null}}
