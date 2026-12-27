async function account(action,params={}){
  const res=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});
  const data=await res.json();if(!res.ok)throw Error(data.error);return data;
}
if(location.pathname.endsWith('/account.html')){
  const $=sel=>document.querySelector(sel),form=$('form');
  const dest=new URLSearchParams(location.search).get('next');
  let register=false,world;
  function metric(value,label){
    const el=document.createElement('div'),n=document.createElement('strong');
    n.textContent=value;el.append(n,label);$('#usage').append(el);
  }
  function mode(on){
    register=on;
    $('#authTitle').textContent=on?'Create your account':'Welcome back';
    $('#emailRow').hidden=$('#rules').hidden=!on;
    form.elements.email.disabled=!on;form.elements.email.required=on;$('#repeat').hidden=!on;form.elements.confirm.disabled=!on;form.elements.confirm.required=on;
    form.elements.password.autocomplete=on?'new-password':'current-password';
    $('#submit').value=on?'register':'login';$('#submit').textContent=on?'Start 7-day trial':'Sign in';
    $('#switch').textContent=on?'Back to sign in':'Create account';$('#notice').textContent='';
  }
  $('#switch').onclick=()=>mode(!register);mode(new URLSearchParams(location.search).has('register'));
  async function run(action,params){
    try{
      $('#notice').textContent='';
      const {user,temporary,blob}=await account(action,params);
      $('#storage').textContent=blob?'7-day free trial · No card required. Accounts are saved privately. Live visitor totals may reset between servers.':temporary?'Investor preview. Use a unique demo password. Keep this browser’s cookies to recover your latest trial on server restarts. Visitor counts are temporary.':'';
      $('#member').hidden=!user;$('#auth').hidden=form.hidden=!!user;form.reset();
      $('#summary').textContent=user?'Signed in as '+user.name:'Sign in to create and manage your visitor maps.';
      $('#list').replaceChildren();
      if(!user){
        if(action==='logout')mode(false);
        world??=RM.mount($('#miniWorld'),{space:true,seamless:true,labels:false,counter:false,stats:'/?target=stats&i=demo'});
        return
      }
      world?.destroy();world=null;
      $('#summary').textContent+=' · '+(user.email||'Existing account');
      $('#usage').replaceChildren();
      metric(user.plan,'Current plan');metric(user.ids.length+' / '+user.limit,'Maps in use');
      metric(Math.max(0,Math.ceil((user.trialUntil-Date.now())/86400000)),'Days remaining');
      metric(new Date(user.trialUntil).toLocaleDateString(),user.active?'Access until':'Expired');
      $('#create').disabled=!user.active||user.ids.length>=user.limit;
      renderPlans($('#pricing'),user);
      if(['register','login'].includes(action)&&/^(home|setup[a-z0-9]*)$/.test(dest)){location.href='/?target='+dest;return}
      for(const id of user.ids.slice().reverse()){
        const p=document.createElement('div');p.className='mapRow';
        const name=document.createElement('strong');name.textContent='Map '+(user.ids.indexOf(id)+1);
        const code=document.createElement('small');code.textContent=id;name.append(code);p.append(name);
        const copy=document.createElement('button');copy.className='quiet';copy.textContent='Copy embed URL';
        copy.onclick=async()=>{
          const url=location.origin+'/widget.html?i='+id+'&kind=globe';
          try{await navigator.clipboard.writeText(url);copy.textContent='Copied ✓';setTimeout(()=>copy.textContent='Copy embed URL',2500)}
          catch{$('#notice').textContent=url}
        };p.append(copy);
        for(const [label,page] of [['Customize','setupgl'],['Statistics','stats']]){
          const link=document.createElement('a');link.href='/?target='+page+'&i='+id;link.textContent=label;p.append(link);
        }
        $('#list').append(p);
      }
    }catch(e){$('#notice').textContent=e.message}
  }
  form.onsubmit=e=>{e.preventDefault();run(register?'register':'login',Object.fromEntries(new FormData(form)))};
  $('#logout').onclick=()=>run('logout');$('#create').onclick=()=>run('create');run('status');
}

function renderPlans(container,member){
  const plans=[
    ['Starter',4,'Personal blogs','1 site','25,000','Rotating globe','Live country flags'],
    ['Plus',9,'Growing websites','5 sites','150,000','All widget designs','30 days of history'],
    ['Pro',19,'Publishers','15 sites','750,000','CSV exports','90 days of history'],
    ['Studio',39,'Agencies','50 sites','2 million','Team access','1 year of history']
  ];
  const rates={1:100,3:95,6:90,12:80},params=new URLSearchParams(location.search);
  let n=Number(params.get('months')),selected=plans.find(p=>p[0]===params.get('plan'));
  if(!Object.hasOwn(rates,n))n=1;
  const money=cents=>'$'+(cents/100).toFixed(2),monthly=p=>p[1]*rates[n];
  container.innerHTML=`<div class="priceTitle"><span class="kicker">Plans & pricing</span>
    <h2>Choose a plan for your audience</h2>
    <p>Try up to 10 maps free for 7 days. No card required.</p>
    <div class="periods" role="group" aria-label="Billing period">${[1,3,6,12].map(v=>`<button data-months="${v}" type="button">${v===1?'Monthly':v===12?'Yearly':v+' months'}${v>1?` <span>−${100-rates[v]}%</span>`:''}</button>`).join('')}</div></div>
    <div class="plans"></div>
    <p class="hint priceNote">Proposed launch plans in USD. The preview accepts requests only. Payments and paid features are not yet active.</p>
    <div class="order" hidden></div>
    <div class="paySteps"><h3>How to get started</h3>
    <ol><li><b>Choose your plan</b>Pick a billing period and check the total.</li><li><b>Sign in and request</b>Send your selection to the administrator. Your free trial remains unchanged.</li><li><b>Pay at launch</b>When checkout opens, review the final price and confirm payment before activation.</li></ol>
    ${member?'':'<a class="button" href="/account.html?register">Start free trial ↗</a>'}</div>`;
  const order=container.querySelector('.order'),cards=container.querySelector('.plans');
  function review(scroll){
    if(!selected){order.hidden=true;return}
    order.hidden=false;
    const [name,price]=selected;
    const same=member?.request?.plan===name&&member.request.months===n;
    order.innerHTML=`<div><span class="kicker">Review your selection</span><h3>${name} · ${n} month${n===1?'':'s'}</h3>
    <p>${money(monthly(selected))} × ${n} month${n===1?'':'s'}${n===1?'':' · Save '+money(n*(price*100-monthly(selected)))}</p>
    <strong>${money(monthly(selected)*n)} USD</strong><small>Due today $0.00</small></div>
    <form><p>${same?'Request received. You can check its status in My account.':member?'Send this selection to the administrator for review. No payment details are needed.':'Create an account or sign in to send your request. Your selection will be saved through sign-in.'}</p>
    ${member&&!member.email?'<label>Contact email<input type="email" name="email" autocomplete="email" maxlength="254" required></label>':''}
    <div class="actions">${member?same?'<a href="/account.html">My account ↗</a>':`<button type="submit">${member.request?'Replace plan request':'Request this plan'}</button>`:`<a class="button" href="/account.html?register&plan=${name}&months=${n}">Create account</a><a href="/account.html?plan=${name}&months=${n}">Sign in</a>`}
    <button type="button" class="quiet">Close</button></div><p role="status"></p></form>`;
    order.querySelector('.quiet').onclick=()=>{selected=null;draw()};
    const form=order.querySelector('form');
    form.onsubmit=async e=>{
      e.preventDefault();
      const submit=form.querySelector('[type=submit]');if(!submit||submit.disabled)return;
      submit.disabled=true;
      try{
        const result=await account('requestPlan',{plan:name,months:n,email:form.elements.email?.value});
        member=result.user;updateStatus();draw();order.querySelector('[role=status]').textContent='Request sent. No payment was taken.';
      }catch(error){form.querySelector('[role=status]').textContent=error.message;submit.disabled=false}
    };
    if(scroll)order.scrollIntoView?.({block:'nearest'});
  }
  function draw(scroll=false){
    for(const b of container.querySelectorAll('[data-months]')){
      b.setAttribute('aria-pressed',String(Number(b.dataset.months)===n));
      b.onclick=()=>{n=Number(b.dataset.months);draw()};
    }
    cards.innerHTML=plans.map(p=>{
      const [name,price,who,sites,loads,a,b]=p;
      return `<article class="${p===selected?'chosen':''}"><small>${who}</small><h3>${name}</h3>
        <div><strong>${money(monthly(p))}</strong> / mo</div>
        <small>${money(monthly(p)*n)} billed ${n===1?'monthly':n===12?'yearly':'every '+n+' months'}</small>
        <ul>${[sites,loads+' loads / mo',a,b].map(x=>`<li>${x}</li>`).join('')}</ul>
        <button aria-pressed="${p===selected}">${p===selected?'Selected ✓':'Choose '+name}</button></article>`;
    }).join('');
    cards.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{selected=plans[i];draw(true)});
    review(scroll);
  }
  const updateStatus=()=>{
    let el=container.querySelector('.pendingPlan');
    if(!member?.request)return;
    if(!el){el=document.createElement('p');el.className='pendingPlan';container.prepend(el)}
    el.textContent='Pending request · '+member.request.plan+' · '+member.request.months+' month'+(member.request.months===1?'':'s')+' · No charge';
  };
  draw(!!selected);updateStatus();
}
