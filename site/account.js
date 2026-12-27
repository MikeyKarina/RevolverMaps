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
      if(dest==='reviews'){location.href='/#reviews';return}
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
  const {tiers:plans,rates}=EDITION.catalog,params=new URLSearchParams(location.search);
  let n=Number(params.get('months')),selected=plans.find(p=>p[0]===params.get('plan'));
  if(!Object.hasOwn(rates,n))n=1;
  const money=cents=>'$'+(cents/100).toFixed(2),monthly=p=>p[1]*rates[n],known=()=>rates[n]!=null;
  container.innerHTML=`<div class="priceTitle"><span class="kicker">Plans & pricing</span>
    <h2>How many maps do you need?</h2>
    <p>Start with 10 map IDs for 7 days. Proposed prices in USD. No charges or automatic renewals.</p>
    <div class="periods" role="group" aria-label="Billing period">${[1,12,24,36].map(v=>`<button data-months="${v}" type="button">${v===1?'Monthly':v===12?'1 year':v/12+' years'}${v>1&&rates[v]!=null?` <span>−${100-rates[v]}%</span>`:''}</button>`).join('')}</div></div>
    <div class="plans"></div>
    <p class="hint priceNote">These are plan requests only. There is no subscription to cancel. Longer terms without an approved price require a quote. No payment details are collected.</p>
    <details class="matrix"><summary>Compare features and limits</summary><div class="scroller"><table><thead><tr><th>Feature</th>${plans.map(([name])=>'<th>'+name+'</th>').join('')}</tr></thead><tbody>
    ${[['Map IDs',...plans.map(p=>p[3])],['Proposed monthly loads¹',...plans.map(p=>p[4])],['Websites','No separate domain cap'],['Widgets','Nine formats per map ID'],['Globe styles','All nine textures'],['Customization','Colors, sizes and labels by widget'],['Statistics','Public totals and recent locations'],['History','Up to 24 hours of hourly counts'],['Data export','Unavailable'],['Installation','Script, iframe or URL'],['Support','Online guides and FAQ'],['Account','Individual login']].map(([title,...cells])=>'<tr><th scope="row">'+title+'</th>'+cells.map(v=>'<td colspan="'+(cells.length===1?3:1)+'">'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
    <p>¹ Planning figures from the preview, not enforced visitor limits. Each widget load counts, including reloads. Map IDs are the enforced creation limit. Temporary counts can reset. <a href="/?target=install">Installation guide →</a></p></details>
    <div class="order" hidden></div>
    <div class="paySteps"><h3>How to get started</h3>
    <ol><li><b>Start a trial</b>Register or sign in. Plan requests are optional.</li><li><b>Choose a widget</b>Select a map, then set the style and size.</li><li><b>Publish your map</b>Paste the code into an HTML block and open the page.</li></ol>
    ${member?'':'<a class="button" href="/account.html?register">Start free trial ↗</a>'}</div>`;
  const order=container.querySelector('.order'),cards=container.querySelector('.plans');
  function review(scroll){
    if(!selected){order.hidden=true;return}
    order.hidden=false;
    const [name,price]=selected;
    const same=member?.request?.plan===name&&member.request.months===n;
    order.innerHTML=`<div><span class="kicker">Review your selection</span><h3>${name} · ${n} month${n===1?'':'s'}</h3>
    ${known()?`<p>${money(monthly(selected))} × ${n} month${n===1?'':'s'}${n===1?'':' · Save '+money(n*(price*100-monthly(selected)))}</p>
    <strong>${money(monthly(selected)*n)} USD proposed</strong>`:'<strong>Quote on request</strong>'}<small>Due today $0.00</small></div>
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
      const [name,price,who,maps]=p;
      return `<article class="${p===selected?'chosen':''}"><small>${name==='Pro'?'Recommended · ':''}${who}</small><h3>${name}</h3>
        ${known()?`<div><strong>${money(monthly(p))}</strong> / mo</div>
        <small>${money(monthly(p)*n)} total · ${n===1?'1 month':n/12+' year'+(n>12?'s':'')} · ${100-rates[n]}% off</small>`:`<strong>On request</strong><small>${n/12} years · rates pending</small>`}
        <ul>${[maps+' map ID'+(maps>1?'s':''),'All nine widget formats','Globe and map controls','Hourly statistics'].map(x=>`<li>${x}</li>`).join('')}</ul>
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

function reviews(host,user,offline){
  host.innerHTML=`<h2>Customer reviews</h2><div class="published" aria-live="polite">Loading reviews…</div>`;
  const list=host.lastChild;
  if(offline){list.textContent='Reviews are available on the hosted site.';return}
  async function read(){
    try{
      const {reviews:items}=await account('reviews');
      if(!items?.length){list.textContent='No published reviews yet.';return}
      const score=items.reduce((sum,r)=>sum+r.rating,0)/items.length;
      list.textContent=score.toFixed(1)+' / 5 · '+items.length+' approved review'+(items.length===1?'':'s');
      const distribution=document.createElement('p');distribution.className='note';
      distribution.textContent=[5,4,3,2,1].map(n=>n+'★ '+items.filter(r=>r.rating===n).length).join('   ·   ');
      list.append(distribution);
      const more=document.createElement('button');more.textContent='More reviews';more.className='quiet';
      let start=0;
      function next(){
        more.remove();
        for(const r of items.slice(start,start+3)){
          const card=document.createElement('article');card.className='reviewCard';
          const title=document.createElement('strong'),copy=document.createElement('p');
          title.textContent='★'.repeat(r.rating)+' · '+r.name+' · '+new Date(r.created).toLocaleDateString();
          copy.textContent=r.text;card.append(title,copy);list.append(card);
        }
        start+=3;if(start<items.length)list.append(more);
      }
      more.onclick=next;next();
    }catch{list.textContent='Reviews are unavailable. Please try again later.'}
  }
  const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){observer.disconnect();read()}},{rootMargin:'350px'});observer.observe(host);
  if(!user){host.insertAdjacentHTML('beforeend','<a href="/account.html?next=reviews">Sign in to write a review →</a>');return}
  host.insertAdjacentHTML('beforeend',`<details><summary>Write a review</summary><form>
    <fieldset><legend>Rate your experience</legend>${[1,2,3,4,5].map(n=>`<label><input required name="rating" type="radio" value="${n}">${n} ★</label>`).join('')}</fieldset>
    <label>Your review · 10–500 characters<textarea name="text" required minlength="10" maxlength="500"></textarea></label>
    <input type="text" name="website" tabindex="-1" hidden autocomplete="off">
    <label><input name="share" type="checkbox"> Display my username publicly</label>
    <p>One review per account. Approved reviews appear here with the date. Leave out links and personal information.</p>
    <button>Submit for review</button></form><p role="status"></p></details>`);
  const form=host.querySelector('form');
  form.onsubmit=async event=>{
    event.preventDefault();const fields=form.elements,status=form.nextElementSibling,btn=form.querySelector('button');
    if(btn.disabled)return;
    btn.disabled=true;
    try{
      await account('submitReview',{rating:Number(fields.rating.value),text:fields.text.value,share:fields.share.checked,website:fields.website.value});
      form.hidden=true;status.textContent='Thank you. Your review is awaiting moderation.';
    }catch(error){status.textContent=error.message;btn.disabled=false}
  };
}
