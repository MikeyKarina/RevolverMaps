import test from 'node:test';
import assert from 'node:assert/strict';
import {settings,start,settle,authentic,webhook,approveTransfer,notifyTransfer,cancelAlert,mailConfig} from '../lib/billing.js';
import {extend,profile,referrals} from '../api/account.js';

const who={email:'test@example.org',created:Date.UTC(2026,0,1)},body={plan:'Pro',months:12,cents:11400};
const live={cards:true,origin:'https://merchant.example',mode:'live'},link='https://checkout.paystack.com/example';
test('checkout requires explicit approval, durable storage and proper environment',async()=>{
 const env={PAYSTACK_SECRET_KEY:'sk_live_'+'example',PAYSTACK_USD_ENABLED:'yes',CHECKOUT_ORIGIN:live.origin,CHECKOUT_MODE:'live',VERCEL_ENV:'production'};
 assert.equal(settings(env,true),undefined);
 env.CHECKOUT_APPROVED='USD-4-19-39-annual80-v1';
 assert.equal(settings(env,true),undefined);
 env.CHECKOUT_APPROVED='PAYSTACK-USD-5-10-20-100-95-90-80-v3';
 assert.equal(settings(env,false),undefined);
 const conf=settings(env,true);assert.equal(conf.mode,'live');
 assert.equal(await webhook(Buffer.alloc(0),new Headers(),conf,extend),401);
 env.CHECKOUT_MODE='test';assert.equal(settings(env,true),undefined);
});
test('no checkout on changed total, incorrect term, unsupported host or pending payment',async()=>{
 const never=()=>{throw Error('Should not send')};
 for(const props of [{months:24},{plan:'Trial'},{cents:1},{months:'1'}])assert.equal(await start(live,who,{...body,...props},never),undefined);
 assert.equal(await start(live,{...who,pending:{}},body,never),undefined);
 await assert.rejects(start(live,who,body,()=>({link:'https://checkout.paystack.com.example'})));
 const order=await start(live,{...who,request:{plan:'Pro',months:24,quote:20000}},{...body,months:24,cents:20000},(_,path,p)=>({authorization_url:link,reference:p.reference}));
 assert.equal(order.cents,20000);
});
test('each published total is enforced in USD, including discounts',async()=>{
 for(const [plan,amounts] of Object.entries({Starter:[5,57,108,144],Pro:[10,114,216,288],Agency:[20,228,432,576]})){
  for(const [idx,months] of [1,12,24,36].entries()){
   const cents=amounts[idx]*100;
   const order=await start(live,who,{plan,months,cents},(conf,path,payload)=>{
    assert.equal(payload.amount,String(cents));assert.equal(payload.currency,'USD');return {authorization_url:link,reference:payload.reference};
   });
   assert.equal(order.cents,cents);
   assert.equal(await start(live,who,{plan,months,cents:cents-1},()=>assert.fail('underpayment')),undefined);
  }
 }
});
test('only exact server-verified card transactions enroll members, once',async()=>{
 const pending=await start(live,who,body,(c,path,p)=>{
   assert.equal(path,'transaction/initialize');assert.deepEqual(p.channels,['card']);assert.equal(p.amount,'11400');assert.equal(p.currency,'USD');return {authorization_url:link,reference:p.reference};
 });
 const tx={reference:pending.ref,status:'success',domain:'live',currency:'USD',id:42,amount:11400,channel:'card',customer:{email:who.email}};
 const u={...who,pending},now=Date.UTC(2026,0,2);
 for(const change of [{reference:'bad'},{channel:'bank'},{customer:{}},{currency:'KES'},{amount:11399},{status:'pending'},{status:'failed'},{id:null}])assert.equal(settle(u,pending.ref,{...tx,...change},extend,now),false);
 assert.equal(u.plan,undefined);
 assert.equal(settle(u,pending.ref,tx,extend,now),true);assert.equal(u.plan,'Pro');assert.equal(u.until,Date.UTC(2027,0,8));
 assert.equal(settle(u,pending.ref,tx,extend,now),false);assert.equal(u.receipts.length,1);
 const sandbox={...who,pending:{...pending,mode:'test'}};assert.ok(settle(sandbox,pending.ref,{...tx,domain:'test'},extend,now));assert.equal(sandbox.plan,undefined);
});

test('M-PESA requires an approved quote and unused transaction code',()=>{
 const req={created:who.created,plan:'Starter',months:1,method:'mpesa',kes:600};
 const u={...who,request:{...req}};
 assert.equal(approveTransfer(u,{},extend),false);
 u.request.code='T123456789';
 const other=structuredClone(u);
 assert.equal(approveTransfer(u,{},extend),true);assert.equal(u.plan,'Starter');
 assert.equal(approveTransfer(other,{u:JSON.stringify(u)},extend),false);
 assert.equal(other.plan,undefined);
});

test('hosted M-PESA only activates the approved KES quote on a matching verified transaction',async()=>{
 const request={plan:'Pro',months:12,method:'mpesa',kes:23000,created:17,hosted:true};
 const user={...who,request},conf={...live,mpesa:true};
 const never=()=>{throw Error('Unexpected checkout')};
 for(const change of [{kes:5},{created:16},{months:1},{plan:'Starter'}])assert.equal(await start(conf,user,{...request,...change},never),undefined);
 assert.equal(await start(live,user,request,never),undefined);
 assert.equal(await start(conf,user,body,never),undefined);
 const pending=await start(conf,user,request,(_c,path,p)=>{
   assert.equal(path,'transaction/initialize');assert.deepEqual(p.channels,['mobile_money']);assert.equal(p.amount,'2300000');assert.equal(p.currency,'KES');return {authorization_url:link,reference:p.reference};
 });
 const tx={reference:pending.ref,status:'success',domain:'live',currency:'KES',amount:2300000,channel:'mobile_money',id:456,customer:{email:who.email}};
 user.pending=pending;
 for(const change of [{customer:{email:'other@example.org'}},{currency:'USD'},{amount:2299999},{domain:'test'},{channel:'card'},{status:'pending'},{reference:'wrong'}])assert.equal(settle(user,pending.ref,{...tx,...change},extend),false);
 assert.equal(settle(user,pending.ref,tx,extend),true);assert.equal(user.plan,'Pro');assert.equal(user.receipts[0].kes,23000);assert.equal(user.request,undefined);
 assert.equal(settle(user,pending.ref,tx,extend),false);
});
test('direct transfers need verification and schedule a cancelable five minute reminder',async()=>{
 const submitted=Date.now(),calls=[],cfg={to:'test@example.org',from:'from@example.org',key:'mock'};
 assert.equal(mailConfig({...cfg,resend:'mock'}),undefined);
 const send=async(url,opt)=>{calls.push({url,opt});return {ok:true,json:async()=>({id:'message-'+calls.length})}};
 const r=await notifyTransfer(cfg,{name:'tester',request:{...body,kes:1100,submitted,code:'NOTSHARED1'}},send);
 assert.equal(r.sent,true);assert.equal(calls.length,2);
 assert.equal(JSON.parse(calls[0].opt.body).scheduled_at,undefined);
 assert.equal(Date.parse(JSON.parse(calls[1].opt.body).scheduled_at)-submitted,300000);
 assert.ok(!JSON.stringify(calls).includes('NOTSHARED1'));
 assert.equal(await cancelAlert(cfg,r.reminder,send),true);
 assert.equal(calls[2].url,'https://api.resend.com/emails/'+r.reminder+'/cancel');
 assert.equal(calls[2].opt.method,'POST');
 assert.deepEqual(await notifyTransfer(cfg,{request:{submitted}},async()=>({ok:false})),{sent:false,reminder:null});
});

import {createHmac} from 'node:crypto';
test('Paystack signatures bind original bytes and reject stale events or a legacy downgrade',()=>{
 const raw=Buffer.from('{ "event" : "charge.success" }');
 const key='local-only',secret='whsec_local-only',now=1700000000;
 const legacy=createHmac('sha512',key).update(raw).digest('hex');
 const signed=createHmac('sha512',secret).update(now+'.').update(raw).digest('hex');
 const h=new Headers({'x-paystack-signature':legacy});
 assert.ok(authentic(raw,h,{key}));
 assert.equal(authentic(raw,h,{key,secret},now),false);
 h.set('paystack-signature','t='+now+',v1=whk_old:no,v1=whk_current:'+signed);
 assert.ok(authentic(raw,h,{key,secret},now));
 assert.equal(authentic(raw,h,{key,secret},now+301),false);
 assert.equal(authentic(Buffer.from('{}'),h,{key,secret},now),false);
});
test('M-PESA-only accounts cannot initialize a USD charge',async()=>{
 assert.equal(await start({...live,cards:false,mpesa:true},who,body,()=>assert.fail('unexpected charge')),undefined);
 await assert.rejects(start(live,who,body,()=>({authorization_url:link,reference:'another'})));
});

test('renewal date, 72-hour grace, pause and restoration for all terms',()=>{
  const now=Date.now(),day=86400000;
  const u={created:now-7*day,ids:['trial']};
  assert.equal(profile(u).state,'Renewal due');
  assert.equal(profile(u).pauseAt,u.created+10*day);
  assert.equal(profile(u).active,true);
  for(const months of [1,12,24,36]){
    const term={...u,plan:'Pro',until:now-3*day};
    term.receipts=[{plan:'Pro',months,paid:now-months*31*day,mode:'live',until:term.until}];
    assert.equal(profile(term).term.months,months);
    assert.equal(profile(term).state,'Paused');
    assert.equal(profile(term).custom,false);
    term.until=extend(now,months,'months');
    assert.equal(profile(term).state,'Active');
    assert.equal(profile(term).custom,true);
  }
});
test('first verified purchase alone contributes to referral totals',()=>{
  const owner={name:'first',email:'first@example.org',created:1,ids:['id0']};
  const code=referrals(owner,[]).code;
  const guest={name:'second',email:'second@example.org',invitedBy:code,rewardRate:5,receipts:[
    {mode:'test',cents:5000},{mode:'live',cents:1000},{mode:'mpesa',kes:700}
  ]};
  const report=referrals(owner,[guest,{...guest,email:owner.email},{...guest,invitedBy:'unrelated'}]);
  assert.equal(report.sales,1);
  assert.deepEqual(report.pending,{USD:50,KES:0});
  assert.ok(!JSON.stringify(report).includes('second'));
});
