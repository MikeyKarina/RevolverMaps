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
  const status=u=>u.removed?'Removed':u.active?'Active':'Expired';
  const users=people.filter(u=>(filter==='All'||filter==='Requested'&&u.request||status(u)===filter)&&(u.name+' '+u.email).toLowerCase().includes(q));
  table('#userTable',['Account','Plan','Maps','Access until','Status','Actions'],users.map(u=>{
    const account=document.createElement('strong'),sub=document.createElement('small');
    sub.textContent=u.email||'No email on file';account.append(u.name,sub);
    if(u.request){const r=document.createElement('small');r.className='kicker';r.textContent='Requested '+u.request.plan+' · '+u.request.months+' mo';account.append(r)}
    const actions=document.createElement('div');actions.className='actions';
    function button(title,fn){
      const b=document.createElement('button');b.className='quiet';b.textContent=title;b.onclick=fn;actions.append(b);
    }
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
    const result=await call('manage',params);++loading;people=result.users;manager.hidden=true;manager.reset();
    $('#findMember').value='';$('#filterMember').value='All';showPeople();memberStatus('Saved changes for '+params.name+'.');
  }catch(e){memberStatus(e.message)}
  finally{saving=false;$('#savePerson').disabled=false}
}
manager.onsubmit=e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(manager));
  savePerson({...values,op:editing?'update':'add',version:editing?.version,resolve:manager.elements.resolve.checked,amount:Number(values.amount)});
};
$('#addUser').onclick=()=>openEditor(null);
$('#cancelEdit').onclick=()=>{manager.hidden=true;manager.reset()};
$('#findMember').oninput=showPeople;$('#filterMember').onchange=showPeople;
for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>{
  for(const tab of document.querySelectorAll('[data-panel]'))tab.setAttribute('aria-pressed',String(tab===b));
  for(const section of document.querySelectorAll('#dashboard>.panel'))section.hidden=section.id!==b.dataset.panel;
  if(b.dataset.panel==='moderation')loadReviews();
  if(b.dataset.panel==='members')loadPeople();
};

async function loadReviews(params){
  const host=$('#reviewList'),status=$('#modStatus');
  host.replaceChildren();status.textContent='Loading…';
  try{
    const data=await call(params?'moderate':'listReviews',params||{});
    status.textContent=data.reviews.length?'':'No reviews yet.';
    for(const review of data.reviews){
      const card=document.createElement('article');card.className='reviewCard';
      const head=document.createElement('strong'),copy=document.createElement('p');
      head.textContent=[review.status,review.rating+'/5',review.author,review.share?'public name':'hide name',new Date(review.created).toLocaleString()].join(' · ');
      copy.textContent=review.text;
      card.append(head,copy);
      for(const [action,label] of [['approved','Approve'],['rejected','Reject'],['pending','Return to pending']]){
        if(action===review.status)continue;
        const btn=document.createElement('button');btn.textContent=label;
        btn.onclick=()=>loadReviews({id:review.id,status:action,previous:review.status});card.append(btn);
      }
      host.append(card);
    }
  }catch{status.textContent='Could not refresh. Open Reviews again to retry.'}
}
