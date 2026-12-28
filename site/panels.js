const fmt=n=>Number(n).toLocaleString();
const palette=['#1372e5','#0bafa0','#815cda','#f29f38','#e6617f','#548ba9','#909daf'];
function ring(id,rows,caption){
  const box=$(id),disc=document.createElement('div'),legend=document.createElement('div');
  disc.className='ring';legend.className='legend';
  const total=rows.reduce((s,[,v])=>s+v,0);
  let arc=0;
  const stops=rows.map(([name,value],i)=>{
    const start=arc;
    arc+=value*100/total;
    const row=document.createElement('div'),dot=document.createElement('i'),n=document.createElement('strong');
    dot.style.background=palette[i];n.textContent=fmt(value);row.append(dot,name,n);legend.append(row);
    row.title=(arc-start).toFixed(1)+'%';
    return palette[i]+' '+start+'% '+arc+'%';
  });
  if(total)disc.style.background='conic-gradient('+stops.join(',')+')';
  else legend.textContent='No data yet';
  const label=document.createElement('div'),n=document.createElement('strong');n.textContent=fmt(total);label.append(n,caption);disc.append(label);
  box.replaceChildren(disc,legend);
}
function drawAnalytics(data){
  const pairs=[];
  let located=0;
  for(let i=0;i<data.countries.length;i+=2){
    const n=Number(data.countries[i+1]);if(n){pairs.push([data.countries[i],n]);located+=n}
  }
  pairs.sort((a,b)=>b[1]-a[1]);
  const top=pairs.slice(0,5);
  if(pairs.length>5)top.push(['Other',pairs.slice(5).reduce((s,[,n])=>s+n,0)]);
  if(data.total>located)top.push(['Unknown',data.total-located]);
  ring('#countryMix',top,'visits');
  $('#scope').textContent=data.temporary||data.blob?'Live counts on this server only. Visits can reset when the server restarts. Only recorded visits count.':'All map visits, excluding preset city markers.';
  const period=$('#period');
  period.onchange=()=>{
    const hours=+period.value,step=hours===24?1:24,size=hours/step;
    const series=Array(hours).fill(0).concat(data.hours).slice(-hours).map(Number);
    const values=Array.from({length:size},(_,i)=>series.slice(i*step,(i+1)*step).reduce((a,b)=>a+b,0));
    const high=Math.max(2,...values),max=high+(high%2);
    const pos=values.map((v,i)=>[48+i*480/(size-1),185-155*v/max]);
    const line=pos.map(p=>p.join(',')).join(' ');
    const label=i=>i===size-1?'Now':(size-1-i)+(step===1?'h':'d')+' ago';
    const axes=[0,.5,1].map(t=>`<path d="M48 ${185-t*155}h480" stroke="#dae6f4"/><text x="40" y="${190-t*155}" text-anchor="end">${fmt(max*t)}</text>`).join('');
    const dots=pos.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="#1372e5" stroke-width="2.5"><title>${label(i)} · ${fmt(values[i])} visits</title></circle>${i===size-1||i%Math.ceil(size/4)===0&&i<size-2?`<text x="${x}" y="215" text-anchor="middle">${label(i)}</text>`:''}`).join('');
    $('#traffic').innerHTML=`<svg viewBox="0 0 568 228" role="img" aria-label="${hours} hours in ${step}-hour intervals. Visits from oldest to newest, ${values.join(', ')}" fill="#59728e" font-size="14"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#329aff" stop-opacity=".32"/><stop offset="1" stop-color="#329aff" stop-opacity=".02"/></linearGradient></defs>${axes}<polygon points="48,185 ${line} 528,185" fill="url(#fade)"/><polyline points="${line}" stroke="#1372e5" stroke-width="3" fill="none" stroke-linejoin="round"/>${dots}</svg>`;
  };period.onchange();
}
let people=[],editing,loading=0;
const memberStatus=t=>$('#memberStatus').textContent=t;
function showPeople(){
  const filter=$('#filterMember').value,q=$('#findMember').value.toLowerCase().trim();
  const planCounts=new Map();
  for(const user of people)if(!user.removed)planCounts.set(user.plan,1+(planCounts.get(user.plan)||0));
  ring('#memberMix',[...planCounts],'accounts');
  const status=u=>u.state;
  const users=people.filter(u=>(filter==='All'||filter==='Requested'&&u.request||status(u)===filter)&&(u.name+' '+u.email).toLowerCase().includes(q));
  table('#userTable',['Account','Plan','Maps','Access until','Status','Actions'],users.map(u=>{
    const account=document.createElement('strong'),sub=document.createElement('small');
    sub.textContent=u.email||'No email on file';account.append(u.name,sub);
    if(u.request){const r=document.createElement('small');r.className='kicker';r.textContent='Requested '+u.request.plan+' · '+u.request.months+' mo';if(u.request.kes)r.textContent+=' · KSh '+u.request.kes+(u.request.code?' · Verify':'');else if(u.request.method==='mpesa')r.textContent+=' · M-PESA';else if(u.request.quote)r.textContent+=' · USD '+(u.request.quote/100).toFixed(2);account.append(r)}
    const actions=document.createElement('div');actions.className='actions';
    function button(title,fn){
      const b=document.createElement('button');b.className='quiet';b.textContent=title;b.onclick=fn;actions.append(b);
    }
    button('Details',()=>inspectCustomer(u.name));
    if(!u.removed)button('Edit plan',()=>openEditor(u));
    const verb=u.removed?'Restore':'Remove';
    button(verb,()=>{if(confirm(verb+' '+u.name+'? '+(u.removed?'They will be able to sign in again.':'This revokes sign-in access. Installed widgets keep running.')))savePerson({name:u.name,version:u.version,op:u.removed?'restore':'remove'})});
    return [account,u.plan,u.ids.length+' / '+u.limit,new Date(u.trialUntil).toLocaleDateString(),status(u),actions];
  }));
}
async function loadPeople(){
  const request=++loading;
  try{const result=await call('members');if(request===loading){people=result.users;showPeople()}}
  catch(e){memberStatus(e.message)}
}
const manager=$('#manage');
function openEditor(user){
  editing=user;manager.reset();manager.hidden=false;memberStatus('');

  const r=user?.request,ke=r?.method==='mpesa',offer=$('#offer');
  offer.hidden=!r||!!user.pending;
  if(!offer.hidden){
    $('#offerTitle').textContent=user.name+' · '+r.plan+' · '+r.months+' months · '+(ke?'KSh':'USD');
    $('#offerInfo').textContent=r.details||'No project notes';
    const list=EDITION.catalog.tiers.find(p=>p[0]===r.plan)?.[1]*EDITION.catalog.rates[r.months]*r.months;
    if(list)$('#offerInfo').textContent+=' · Published total $'+(list/100).toFixed(2)+' USD';
    $('#estimate').hidden=ke?!!r.kes:r.months<24;
    $('#confirmTransfer').hidden=!r.code;
    $('#matched').checked=false;
    $('#transferInfo').textContent=r.code?'Received for review · '+r.code+' · KSh '+r.kes+(r.alertSent?' · Email accepted':' · Email unconfirmed')+(r.reminderScheduled?' · Reminder requested':' · No reminder confirmed'):'';
    const [total,cost,fee]=['#offerTotal','#offerCost','#offerFee'].map(x=>$(x));
    if(ke||!list)total.removeAttribute('max');else total.max=(list/100).toFixed(2);
    total.value=r.quote?(r.quote/100).toFixed(2):'';total.step=ke?'1':'0.01';cost.value='';fee.value=ke?'1.5':'3.8';
    function profit(){
      const t=total.valueAsNumber,c=cost.valueAsNumber,f=fee.valueAsNumber;
      const gain=t*(1-f/100)-c;
      $('#profit').textContent=t>0&&c>=0&&f>=0&&f<=100?'Estimated profit '+(ke?'KSh ':'USD ')+gain.toFixed(2)+' · '+(gain*100/t).toFixed(1)+'% margin · '+(t/r.months).toFixed(2)+'/mo':'Enter price, costs and processing rate in the same currency for a margin estimate.';
    }
    for(const input of [total,cost,fee])input.oninput=profit;profit();
    const send=(op,values={})=>savePerson({name:user.name,version:user.version,op,...values});
    $('#offerSave').onclick=()=>{
      if(!total.checkValidity()||!(total.valueAsNumber>0))return memberStatus('Enter a positive quote total.');
      if(confirm('Issue this '+(ke?'KSh ':'USD ')+total.value+' quote to '+user.name+'?'))send('quote',ke?{kes:total.valueAsNumber}:{cents:Math.round(100*total.valueAsNumber)});
    };
    $('#enroll').onclick=()=>$('#matched').checked?send('approveTransfer',{checked:true}):memberStatus('Verify the payment against your own M-PESA statement first.');
    $('#decline').onclick=()=>{if(confirm('Reject this code and allow a correction?'))send('rejectTransfer')};
  }
  const f=manager.elements;
  $('#editTitle').textContent=user?'Edit '+user.name:'Add a person';
  for(const input of [f.email,f.password])input.parentNode.hidden=input.disabled=!!user;
  f.name.value=user?.name||'';f.name.readOnly=!!user;
  $('#resolveRow').hidden=!user?.request;
  if(user?.request)$('#editTitle').textContent+=' · Requested '+user.request.plan+' for '+user.request.months+' mo';
  f.plan.value=user?.plan||'Trial';f.amount.value=user?0:7;f.amount.min=user?0:1;
  (user?f.plan:f.name).focus();
}
let saving=false;
async function savePerson(params){
  if(saving)return;
  saving=true;$('#savePerson').disabled=true;memberStatus('Saving…');
  try{
    const result=await call('manage',params);++loading;people=result.users;manager.hidden=true;$("#offer").hidden=true;manager.reset();
    $('#findMember').value='';$('#filterMember').value='All';showPeople();memberStatus('Saved changes for '+params.name+'.'+(result.reminderCanceled===false?' A reminder may still arrive.':''));
  }catch(e){memberStatus(e.message)}
  finally{saving=false;$('#savePerson').disabled=false}
}
manager.onsubmit=e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(manager));
  savePerson({...values,op:editing?'update':'add',version:editing?.version,resolve:manager.elements.resolve.checked,amount:Number(values.amount)});
};
$('#addUser').onclick=()=>openEditor(null);
$('#cancelEdit').onclick=()=>{manager.hidden=true;$('#offer').hidden=true;manager.reset()};
$('#findMember').oninput=showPeople;$('#filterMember').onchange=showPeople;
for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>{
  for(const tab of document.querySelectorAll('[data-panel]'))tab.setAttribute('aria-pressed',String(tab===b));
  for(const section of document.querySelectorAll('#dashboard>.panel'))section.hidden=section.id!==b.dataset.panel;
  if(b.dataset.panel==='conversations')readChats().catch(e=>msg(e.message));
  if(b.dataset.panel==='overview')refreshNotice();
  if(b.dataset.panel==='publishing')loadPosts().catch(e=>msg(e.message));
  if(b.dataset.panel==='activity')loadActivity();
  if(b.dataset.panel==='moderation')loadReviews();
  if(b.dataset.panel==='members')loadPeople();
};

let reviewFilter='pending',moderationBusy=false;
async function loadReviews(params){
  if(moderationBusy)return;
  moderationBusy=true;
  const host=$('#reviewList'),status=$('#modStatus'),filters=$('#reviewFilters');
  filters.replaceChildren();host.replaceChildren();status.textContent='Loading…';
  try{
    const {reviews}=await call(params?'moderate':'listReviews',params||{});
    function draw(message=''){
      filters.replaceChildren();host.replaceChildren();
      for(const [key,label] of [['pending','Pending'],['approved','Approved'],['rejected','Rejected'],['all','All']]){
        const btn=document.createElement('button');btn.type='button';
        btn.textContent=label+' ('+(key==='all'?reviews.length:reviews.filter(r=>r.status===key).length)+')';
        btn.setAttribute('aria-pressed',String(key===reviewFilter));
        btn.onclick=()=>{reviewFilter=key;draw();filters.querySelector('[aria-pressed=true]').focus()};
        filters.append(btn);
      }
      const items=reviews.filter(r=>reviewFilter==='all'||r.status===reviewFilter);
      status.textContent=message||(!items.length?(reviewFilter==='pending'?'No reviews awaiting approval.':'No reviews here yet.'):'');
      for(const review of items){
        const card=document.createElement('article');card.className='reviewCard';
        const head=document.createElement('strong'),copy=document.createElement('p'),stars=document.createElement('span');
        stars.className='reviewStars';stars.textContent='★'.repeat(review.rating);
        stars.setAttribute('aria-label',review.rating+' out of 5 stars');
        head.append(stars,' · '+review.author+' · '+review.status);
        const details=document.createElement('small');
        details.textContent=(review.share?'Username will be visible':'Public name is Member')+' · '+new Date(review.created).toLocaleString();
        copy.textContent=review.text;
        card.append(head,details,copy);
        for(const [action,label] of [['approved','Approve'],['rejected','Reject'],['pending','Return to pending']]){
          if(action===review.status)continue;
          const btn=document.createElement('button');btn.type='button';btn.textContent=label;
          if(action!=='approved')btn.className='quiet';
          btn.onclick=()=>loadReviews({id:review.id,status:action,previous:review.status});card.append(btn);
        }
        host.append(card);
      }
    }
    if(params)try{localStorage.setItem('rm-review-change',String(Date.now()))}catch{}
    draw(params?({approved:'Approved. Allow up to 30 seconds for the homepage to refresh.',rejected:'Rejected. This review is excluded from public results.',pending:'Returned to pending for review.'})[params.status]:'');
  }catch{status.textContent='Could not refresh. Open Reviews again to retry.'}
  finally{moderationBusy=false}
}

let recentEvents=[],activityLoading=false;
function filterActivity(){
  const query=$('#activityUser').value.trim().toLowerCase(),type=$('#activityType').value,days=Number($('#activityDays').value);
  const since=days?Date.now()-days*86400000:0;
  const entries=recentEvents.filter(e=>e.time>=since&&(!type||e.type===type)&&e.who.toLowerCase().includes(query));
  $('#activityStatus').textContent=entries.length+' of '+recentEvents.length+' recent events · up to 500 shown';
  table('#activityTable',['Local time','Username','Event','Details'],entries.map(e=>{
    const badge=document.createElement('span');badge.className='eventBadge';badge.textContent=e.type;
    return [new Date(e.time).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}),e.who,badge,e.message];
  }));
}
for(const field of document.querySelectorAll('.eventFilters input,.eventFilters select'))field.oninput=filterActivity;
async function loadActivity(){
  if(activityLoading)return;
  activityLoading=true;
  $('#activityStatus').textContent='Updating…';
  try{
    const {counts,events,reviewsOnly}=await call('activity');
    const stats=$('#activityStats');stats.replaceChildren();
    if(reviewsOnly)$('#activityNote').textContent='Only review activity is available with this storage configuration.';
    for(const [key,label] of Object.entries({accounts:'Accounts',trials:'Active trials',requests:'Plan requests',reviews:'Pending reviews'})){
      if(reviewsOnly&&key!=='reviews')continue;
      const card=document.createElement('div'),num=document.createElement('strong');
      num.textContent=counts[key];card.append(num,label);stats.append(card);
    }
    recentEvents=events;filterActivity();
  }catch(e){$('#activityStatus').textContent=e.message}
  finally{activityLoading=false}
}

const customerDialog=$('#customer');
$('#closeCustomer').onclick=()=>customerDialog.close();
customerDialog.onclose=()=>$('#customerBody').replaceChildren();
async function inspectCustomer(name){
  memberStatus('Opening account…');
  try{
    const {customer:u,referral,receipts,mapCreated,review}=await call('customer',{name});
    memberStatus('');
    const area=$('#customerBody'),buttons=[...document.querySelectorAll('#customerTabs button')];
    const date=t=>t?new Date(t).toLocaleString():'Unavailable';
    const money=p=>p.kes?'KES '+fmt(p.kes):Number.isFinite(p.cents??p.quote)?'USD '+((p.cents??p.quote)/100).toFixed(2):'Awaiting quote';
    const term=p=>p.plan+' · '+p.months+' mo';
    const group=(heading,rows)=>{
      const h=document.createElement('h3'),dl=document.createElement('dl');h.textContent=heading;
      for(const [title,value] of rows){
        const dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=title;dd.append(value instanceof Node?value:document.createTextNode(String(value||'—')));dl.append(dt,dd);
      }
      area.append(h,dl);
    };
    $('#customerName').textContent=u.name;
    $('#editCustomer').hidden=u.removed;
    $('#editCustomer').onclick=()=>{customerDialog.close();openEditor(u)};
    $('#customerEvents').onclick=()=>{
      customerDialog.close();$('#activityUser').value=u.name;$('#activityType').value='';$('#activityDays').value='0';
      $('[data-panel=activity]').click();
    };
    for(const b of buttons)b.onclick=()=>{
      for(const el of buttons)el.setAttribute('aria-pressed',String(b===el));
      area.replaceChildren();area.scrollTop=0;
      if(b.textContent==='Profile'){
        group('Contact',[['Username',u.name],['Email',u.email||'No email on file'],['Registered',date(u.created)]]);
        group('Account details',Object.entries(u.identity||{}).map(([k,v])=>[k,k==='consentedAt'?date(v):v]).concat([['Last login',date(u.lastLogin)]]));
        const save=document.createElement('button');save.textContent='Download customer record';
        save.onclick=()=>saveRecord(u.name,{profile:u,receipts,mapCreated,review,referral});area.append(save);
        group('Subscription',[['Access',u.state],['Plan',u.plan],['Term started',date(u.term.start)],['Renewal due',date(u.trialUntil)],['Pause deadline',date(u.pauseAt)],['Maps',u.ids.length+' of '+u.limit],['Plan request',u.request?term(u.request):'None']]);
      }else if(b.textContent==='Maps'){
        u.ids.forEach((id,i)=>{
          const link=document.createElement('a');link.href='/?target=stats&i='+encodeURIComponent(id);link.textContent='View statistics ↗';link.target='_blank';link.rel='noopener';
          const created=i?mapCreated.find(m=>m.number===i+1)?.at:u.created;
          group(u.labels[id]?.title||'Map '+(i+1),[['Client group',u.labels[id]?.client],['Map ID',id],['Created',date(created)],['Traffic',link]]);
        });
      }else if(b.textContent==='Billing'){
        const r=u.request,p=u.pending;
        if(r)group('Current request',[['Plan',term(r)],['Received',date(r.created)],['Method',r.method==='mpesa'?'M-PESA':'Card'],['Quote',r.quote||r.kes?money(r):'No custom quote'],['Customer notes',r.details]]);
        if(p)group('Awaiting verification',[['Plan',term(p)],['Created',date(p.created)],['Amount',money(p)],['Reference',p.ref]]);
        group('Referrals',[['Invited by',referral.inviter||'Direct signup'],['Agreed rate at signup',(referral.percent||0)+'%'],['Signups',String(referral.signups)],['First purchases',String(referral.sales)],['Pending review','USD '+(referral.pending.USD/100).toFixed(2)+' · KES '+(referral.pending.KES/100).toFixed(2)]]);
        if(!receipts.length)area.append('No payments recorded.');
        for(const item of receipts.slice().reverse()){
          group(item.mode==='test'?'Test payment':item.mode==='mpesa'?'Manual M-PESA approval':'Verified payment',[['Date',date(item.paid)],['Plan',term(item)],['Amount',money(item)],['Reference',item.ref],['Access until',item.until?date(item.until):'Unchanged']]);
        }
      }else if(review){
        group('Customer review',[['Submitted',date(review.created)],['Moderation',review.status],['Rating','★'.repeat(review.rating)],['Public name',review.share?u.name:'Member'],['Feedback',review.text]]);
      }else area.append('No review submitted.');
    };
    buttons[0].click();customerDialog.showModal();
  }catch(e){memberStatus(e.message)}
}

function saveRecord(title,data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download='revolvermaps-'+title+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
}
function nodeFor(tag,text,cls){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el}
$('#exportProfiles').onclick=async()=>{try{saveRecord('customers',(await call('members')).users)}catch(e){msg(e.message)}};
$('#exportChats').onclick=async()=>{try{saveRecord('feedback',(await call('threads')).threads)}catch(e){msg(e.message)}};
async function briefing(d){
  if(!$('#overview').hidden)refreshNotice();
  const h=new Date().getHours(),bars=$('#hourBars'),values=d.hours.slice(-24),peak=Math.max(...values,1);
  bars.replaceChildren();
  values.forEach((n,i)=>{
    const b=nodeFor('span','');b.style.setProperty('--bar',Math.max(1,100*n/peak)+'%');b.style.animationDelay=i*24+'ms';
    b.title=(23-i)+'h ago · '+n+' loads';b.setAttribute('role','img');b.setAttribute('aria-label',b.title);bars.append(b);
  });
  $('#greet').textContent='Good '+(h<12?'morning':h<18?'afternoon':'evening')+', Michael';
  const [{counts,events},data]=await Promise.all([call('activity'),call('threads')]);
  const waiting=data.threads.filter(t=>!t.items.at(-1)?.admin&&t.items.length).length;
  $('#messageCount').textContent=waiting||'';
  const day=events.filter(e=>Date.now()-e.time<86400000);
  const metric=(n,label)=>Number(n).toLocaleString('en-US')+' '+label+(Number(n)===1?'':'s');
  const summary=[metric(values.reduce((s,n)=>s+n,0),'widget load'),metric(day.filter(e=>e.type==='Account').length,'new account'),metric(day.filter(e=>e.type==='Payment'&&!e.message.startsWith('Test')).length,'payment record')];
  const pending=[[waiting,'conversation'],[counts.reviews,'review'],[counts.requests,'plan request']].filter(([n])=>n>0).map(([n,label])=>metric(n,label));
  $('#report').textContent='Last 24 hours · '+summary.join(' · ')+'. '+(pending.length?'Awaiting your attention · '+pending.join(' · ')+'.':'Your inbox and review queue are clear.');
  if(!$('#conversations').hidden)renderThreads(data.threads);
}
let currentChat='';
async function readChats(){renderThreads((await call('threads')).threads)}
function renderThreads(rows){
  rows=rows.filter(t=>t.items.length);
  const people=$('#peopleList'),messages=$('#messages');
  people.replaceChildren();
  if(!rows.length){people.textContent='No feedback yet.';return}
  if(!rows.some(t=>t.name===currentChat))currentChat=rows[0].name;
  for(const t of rows){
    const item=nodeFor('button',t.name+(!t.items.at(-1).admin?' · New':''),'quiet');
    item.setAttribute('aria-pressed',String(t.name===currentChat));people.append(item);
    item.onclick=()=>{if(currentChat!==t.name&&$('#respond textarea').value&&!confirm('Discard the unsent reply?'))return;$('#respond').reset();$('#sent').textContent='';currentChat=t.name;renderThreads(rows)};
    if(t.name!==currentChat)continue;
    $('#recipient').textContent=t.name;messages.replaceChildren();
    for(const m of t.items){
      const bubble=nodeFor('div','',m.admin?'ownBubble':'replyBubble');
      bubble.append(nodeFor('small',(m.admin?'You':t.name)+' · '+new Date(m.at).toLocaleString()),nodeFor('p',m.text));messages.append(bubble);
    }
    $('#respond').hidden=false;messages.scrollTop=messages.scrollHeight;
  }
  $('#messageCount').textContent=rows.filter(t=>!t.items.at(-1).admin).length||'';
}
$('#respond').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,b=form.querySelector('button'),name=currentChat;b.disabled=true;
  try{await call('respond',{name,text:form.elements.text.value});if(name===currentChat){form.reset();$('#sent').textContent='Reply delivered to '+name}await readChats()}
  catch(err){$('#sent').textContent=err.message}finally{b.disabled=false}
};
const postForm=$('#publisher'),fields=postForm.elements;
let bulletin={},noticeVersion=0;
function showNotice(banner){
  const box=$('#activeNotice'),copy=nodeFor('div',''),edit=nodeFor('button',banner?'Edit announcement':'Create announcement');
  box.hidden=false;
  copy.append(nodeFor('small',banner?'Homepage announcement · Published':'Homepage announcement'),
    nodeFor('h3',banner?.title||'No announcement is live'));
  if(banner)copy.append(nodeFor('p',banner.text));
  edit.type='button';edit.onclick=()=>$('[data-panel=publishing]').click();
  box.replaceChildren(copy,edit);
}
async function refreshNotice(){
  const version=++noticeVersion;
  try{
    const d=await call('posts');
    if(version===noticeVersion)showNotice(d.banner);
  }catch(err){msg('Could not load the current announcement. '+err.message)}
}
for(const [key,v] of Object.entries(EDITION.pages))fields.page.add(new Option(v[1]||key,key));
function updatePreview(){
  const box=$('#postPreview');box.className='promo '+fields.kind.value;
  box.replaceChildren(nodeFor('strong',fields.title.value||'Your headline'),nodeFor('span',fields.text.value||'Your announcement will appear here.'));
}
function setEditor(){
  const page=fields.kind.value==='page';$('#pageTarget').hidden=$('#revertPage').hidden=!page;
  const saved=page?bulletin.pages?.[fields.page.value]:fields.kind.value===bulletin.banner?.kind?bulletin.banner:null;
  fields.title.value=saved?.title||'';fields.text.value=saved?.text||'';updatePreview();
}
fields.kind.onchange=fields.page.onchange=setEditor;postForm.oninput=updatePreview;
async function loadPosts(values){
  const area=$('#posted');
  const version=++noticeVersion;
  const data=await call(values?'publish':'posts',values||{});
  if(version!==noticeVersion&&!values)return;
  bulletin=data;
  showNotice(bulletin.banner);
  if(!values){
    fields.kind.value=bulletin.banner?.kind||'release';
    $('#postStatus').textContent=bulletin.banner?'Editing the published announcement. Publish to replace it.':'';
  }
  area.replaceChildren();
  if(values)$('#postStatus').textContent='Saved. Reload the public page in 30 seconds to check the change.';
  for(const n of [bulletin.banner,...(bulletin.news||[])].filter(Boolean)){
    const item=nodeFor('article',''),remove=nodeFor('button',n.kind?'Remove banner':'Remove article','quiet');
    item.append(nodeFor('h3',n.title),nodeFor('p',n.text));
    if(n.kind){
      const edit=nodeFor('button','Edit announcement');edit.type='button';
      edit.onclick=()=>{fields.kind.value=n.kind;setEditor();fields.title.focus()};
      item.append(edit);
    }
    item.append(remove);area.append(item);
    remove.onclick=()=>{if(confirm('Remove this public item?'))loadPosts({kind:n.kind?'clear':'delete',at:n.at}).catch(e=>msg(e.message))};
  }
  setEditor();
}
postForm.onsubmit=async e=>{
  e.preventDefault();const b=postForm.querySelector('button');b.disabled=true;
  try{await loadPosts(Object.fromEntries(new FormData(postForm)))}catch(err){$('#postStatus').textContent=err.message}finally{b.disabled=false}
};
$('#revertPage').onclick=()=>loadPosts({kind:'reset',page:fields.page.value}).catch(e=>msg(e.message));
