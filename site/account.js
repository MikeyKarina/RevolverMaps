let billingMode=null,kenyaMode=false,hostedKenya=false;
async function account(action,params={}){
  const res=await fetch('/api/account',{credentials:'same-origin',cache:'no-store',method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});
  const data=await res.json();if(!res.ok)throw Error(data.error);
  if(action==='status'&&!Object.hasOwn(data,'user'))throw Error('Could not check your session.');
  return data;
}
if(location.pathname.endsWith('/account.html')){
  const $=sel=>document.querySelector(sel),form=$('form');
  const dest=new URLSearchParams(location.search).get('next');
  let register=false,world;
  function metric(value,label){
    const el=document.createElement('div'),n=document.createElement('strong');
    n.textContent=value;el.append(n,label);$('#usage').append(el);
  }
  function identity(){
    const company=$('#type').value==='company';
    $('#identity').hidden=$('#network').hidden=!register;
    $('.namePair').hidden=company;$('#org').hidden=!company;
    $('#emailRow label').textContent=company?'Company email':'Email address';
    for(const k of ['first','surname','company']){
      const field=form.elements[k];field.required=register&&(k==='company'?company:!company);field.disabled=!field.required;
    }
    for(const field of $('#network').querySelectorAll('input'))field.disabled=!register;
  }
  $('#type').onchange=identity;
  let proof='',challengeWidget;
  async function verify(){
    const el=$('#challenge');
    try{
      const d=await account('challenge');
      if(d.site){
        if(challengeWidget!==undefined){turnstile.reset(challengeWidget);return}
        const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        await new Promise((resolve,reject)=>{s.onload=resolve;s.onerror=reject;document.head.append(s)});
        challengeWidget=turnstile.render(el,{sitekey:d.site,action:'account',size:'flexible'});return;
      }
      proof=d.proof;
      el.innerHTML='<label for="answer">Quick check <b></b></label><input id="answer" name="answer" inputmode="numeric" pattern="[0-9]{1,2}" maxlength="2" autocomplete="off" required placeholder="Answer"><button type="button" aria-label="New question">↻</button>';
      el.querySelector('b').textContent=d.question+' = ?';el.querySelector('button').onclick=verify;
    }catch{el.textContent='Verification failed to load. Reload to try again.'}
  }
  function mode(on){
    register=on;identity();
    $('#authIntro').textContent=on?'Start your seven-day trial. No card needed.':'Sign in to manage your visitor maps.';
    $('#loginMode').setAttribute('aria-pressed',String(!on));
    $('#registerMode').setAttribute('aria-pressed',String(on));
    $('#switchHint').textContent=on?'Already registered?':'New here?';
    $('#authError').textContent='';form.elements.confirm.setCustomValidity('');
    for(const toggle of form.querySelectorAll('.reveal[aria-pressed=true]'))toggle.click();
    $('#authTitle').textContent=on?'Create your account':'Welcome back';
    $('#emailRow').hidden=$('#rules').hidden=!on;
    form.elements.email.disabled=!on;form.elements.email.required=on;$('#repeat').hidden=!on;form.elements.confirm.disabled=!on;form.elements.confirm.required=on;
    form.elements.password.autocomplete=on?'new-password':'current-password';
    $('#submit').value=on?'register':'login';$('#submit').textContent=on?'Start 7-day trial':'Sign in';
    $('#switch').textContent=on?'Back to sign in':'Create account';$('#notice').textContent='';
  }
  for(const input of [form.elements.password,form.elements.confirm]){
    const toggle=document.createElement('button');toggle.type='button';toggle.className='reveal';
    toggle.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round"><path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3l18 18"/></svg>';
    toggle.setAttribute('aria-pressed','false');
    const field=input.name==='password'?'password':'confirmation password';
    toggle.setAttribute('aria-label','Show '+field);
    toggle.onclick=()=>{
      const show=input.type==='password';input.type=show?'text':'password';
      toggle.setAttribute('aria-label',(show?'Hide ':'Show ')+field);toggle.setAttribute('aria-pressed',String(show));
    };
    input.after(toggle);
    input.oninput=()=>form.elements.confirm.setCustomValidity(register&&form.elements.confirm.value&&form.elements.confirm.value!==form.elements.password.value?'The passwords do not match.':'');
  }
  $('#loginMode').onclick=()=>mode(false);$('#registerMode').onclick=()=>mode(true);
  $('#switch').onclick=()=>mode(!register);mode(new URLSearchParams(location.search).has('register'));
  let refreshAt,refreshTimer,owner;
  const dateText=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  function subscription(user){
    const {term,state,trialUntil:end,pauseAt,now}=user;
    const period=term.days?term.days+' day'+(term.days===1?'':'s'):term.years?term.years+' yr':term.months?
      ({1:'1 month',12:'1 year',24:'2 years',36:'3 years'}[term.months]||term.months+' months'):'Custom access';
    const area=$('#renewal'),label=document.createElement('strong'),dates=document.createElement('span'),details=document.createElement('span');
    area.classList.toggle('due',state!=='Active');
    label.textContent=user.plan+' · '+period+' · '+state;
    dates.textContent='Started '+dateText(term.start)+' · Renewal due '+dateText(end);
    details.textContent=state==='Paused'?'Your maps paused on '+dateText(pauseAt)+'. Renew to resume tracking with the same map IDs.':
      state==='Renewal due'?'Your renewal is due. Renew before '+dateText(pauseAt)+' to keep your maps online.':
      'No automatic charges. Maps pause three days after the renewal deadline if you haven’t paid.';
    const renew=document.createElement('a');renew.className='button';renew.href='#pricing';renew.textContent=user.plan==='Trial'?'Choose a plan':'Renew plan';
    area.replaceChildren(label,dates,details,renew);
    const next=Math.min(...[end,pauseAt,end-(Math.ceil((end-now)/86400000)-1)*86400000].filter(t=>t>now&&t<=pauseAt));
    if(Number.isFinite(next)&&user.active){
      refreshAt=Date.now()+next-now;
      refreshTimer=setTimeout(()=>run('status'),Math.min(2147483000,next-now+300));
    }
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&refreshAt&&Date.now()>=refreshAt)run('status')});
  async function showInvites(name){
    try{
      const data=await account('referrals');
      if(owner!==name)return;
      const {code,signups,sales,pending,rate}=data;
      const input=$('#referralLink');
      input.value=location.origin+'/account.html?register&invite='+code;
      $('#referrals').hidden=false;
      $('#referralPolicy').textContent=rate?'New referrals earn '+rate+'% of the first payment, subject to review. Payouts are pending approval.':'Referral tracking is open. Commissions are off for signups made before a rate is announced.';
      $('#referralStats').textContent=signups+' signups · '+sales+' first purchases'+(pending.USD||pending.KES?' · Pending review · USD '+(pending.USD/100).toFixed(2)+' · KES '+(pending.KES/100).toFixed(2):'');
      $('#copyInvite').onclick=async()=>{
        try{await navigator.clipboard.writeText(input.value);$('#inviteStatus').textContent='Referral link copied. Ready to share!'}
        catch{input.select();$('#inviteStatus').textContent='Copy the selected link to share it.'}
      };
    }catch{}
  }
  async function run(action,params){
    try{
      $('#notice').textContent='';
      const {user,temporary,blob,checkout,cardCheckout,kenya,recipient,hostedMpesa}=await account(action,params);
      if(['register','login','logout'].includes(action)){
        try{localStorage.setItem('rm-session-change',String(Date.now()))}catch{}
      }
      if(user?.active&&['status','register','login'].includes(action)&&/^(home|setup[a-z0-9]*)$/.test(dest)){
        const mapId=new URLSearchParams(location.search).get('i');
        const params=new URLSearchParams({target:dest});
        if(user.ids.includes(mapId))params.set('i',mapId);
        location.replace('/?'+params);return;
      }
      billingMode=cardCheckout;kenyaMode=kenya;hostedKenya=hostedMpesa;
      $('#payments').replaceChildren();$('#payments').hidden=true;
      if(!user&&new URLSearchParams(location.search).has('reference'))$('#notice').textContent='Sign in with the account used at checkout to check payment status.';
      $('#storage').textContent=blob?'Visitor totals are temporary during preview.':temporary?'Preview only. Use a unique password. Your account and visits may reset.':'';
      document.body.classList.toggle('signedOut',!user);
      $('.accountBadge span').textContent=user?'Dashboard':'My account';
      $('.accountBadge').classList.toggle('connected',!!user);
      $('#member').hidden=!user;$('#auth').hidden=form.hidden=!!user;form.reset();identity();if(!user)verify();
      $('#summary').textContent=user?'Signed in as '+user.name:'Sign in to create and manage your visitor maps.';
      $('#list').replaceChildren();$('#mapTools').replaceChildren();
      clearTimeout(refreshTimer);refreshAt=null;owner=user?.name;
      $('#referrals').hidden=true;$('#referralLink').value='';$('#inviteStatus').textContent='';
      memberTools(user);
      if(!user){
        $('#reviews').replaceChildren();delete $('#reviews').dataset.owner;
        if(action==='logout')mode(false);
        world??=RM.mount($('#miniWorld'),{space:true,seamless:true,labels:true,counter:false,stats:'/?target=stats&i=demo'},{...RM.demo,places:RM.demo.places.slice(0,32)});
        return
      }
      world?.destroy();world=null;
      $('#summary').textContent+=' · '+(user.email||'Existing account');
      $('#usage').replaceChildren();
      if(user.owner){
        metric('Administrator','Full access');metric(user.ids.length,'Maps');metric('Unlimited','Designs');metric('No expiry','Renewal');
      }else{
      metric(user.plan,'Current plan');metric(user.ids.length+' / '+user.limit,'Maps in use');
      metric(Math.max(0,Math.ceil((user.trialUntil-user.now)/86400000)),'Days remaining');
      metric(new Date(user.trialUntil).toLocaleDateString(),'Renewal date');
      }
      for(const id of ['pricing','renewal','reviews'])$('#'+id).hidden=!!user.owner;
      $('#logout').hidden=!!user.owner;
      $('#create').disabled=!user.active||user.ids.length>=user.limit;
      if(!user.owner){renderPlans($('#pricing'),user);
      subscription(user);showInvites(user.name);
      showBilling(user,recipient,action,checkout);
      const writer=$('#reviews');
      if(writer.dataset.owner!==user.name){
        writer.dataset.owner=user.name;writer.replaceChildren();reviewForm(writer);
        account('reviewStatus').then(r=>{
          if(r.submitted&&writer.dataset.owner===user.name)writer.textContent=r.status==='approved'?'Thank you. Your review is published.':r.status==='pending'?'Thank you. Your review is awaiting moderation.':'Thank you for sharing your feedback.';
        }).catch(()=>{});
        if(dest==='reviews'){writer.querySelector('details').open=true;writer.scrollIntoView()}
      }
      }

      const tools=$('#mapTools'),note=document.createElement('span');
      note.textContent=!user.active?'Renew to edit your maps.':user.agency?'Custom names, client groups and CSV export':user.custom?'Give your maps private names to keep them organized.':'Upgrade to Pro to name maps and manage multiple sites.';
      tools.append(note);
      if(user.agency){
        const groups=document.createElement('select');groups.setAttribute('aria-label','Filter by client');
        groups.add(new Option('All clients',''));
        for(const client of new Set(Object.values(user.labels).map(l=>l.client).filter(Boolean)))groups.add(new Option(client,client));
        groups.onchange=()=>{for(const row of document.querySelectorAll('.mapRow'))row.hidden=!!groups.value&&row.dataset.client!==groups.value};
        const download=document.createElement('button');download.className='quiet';download.textContent='Export maps · CSV';
        download.onclick=async()=>{
          try{
            const {maps}=await account('mapExport');
            const rows=[['Client','Map','ID','Widget URL'],...maps.map(m=>[m.client,m.title,m.id,location.origin+'/widget.html?i='+m.id+'&kind=globe'])];
            const csv=rows.map(row=>row.map(s=>'"'+s.replace(/^[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"').join(',')).join('\r\n');
            const link=document.createElement('a');link.download='revolvermaps.csv';link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
          }catch(e){$('#notice').textContent=e.message}
        };
        tools.append(groups,download);
      }
      for(const id of user.ids.slice().reverse()){
        const p=document.createElement('div');p.className='mapRow';
        const name=document.createElement('strong');const label=user.labels[id]||{};p.dataset.client=label.client||'';
        name.textContent=(user.agency&&label.client?label.client+' · ':'')+(label.title||'Map '+(user.ids.indexOf(id)+1));
        const code=document.createElement('small');code.textContent=id;name.append(code);p.append(name);
        const copy=document.createElement('button');copy.className='quiet';copy.textContent='Copy embed URL';
        copy.disabled=!user.active;
        copy.onclick=async()=>{
          const url=location.origin+'/widget.html?i='+id+'&kind=globe';
          try{await navigator.clipboard.writeText(url);copy.textContent='Copied ✓';if(!user.owner)inviteReview(copy,user);setTimeout(()=>copy.textContent='Copy embed URL',2500)}
          catch{$('#notice').textContent=url}
        };p.append(copy);
        if(user.active){
          const download=document.createElement('button');download.className='quiet';download.textContent='Statistics CSV';
          download.onclick=()=>exportStats(id).catch(e=>$('#notice').textContent=e.message);p.append(download);
        }
        for(const [label,page] of [['Customize','setupgl'],['Statistics','stats']]){
          if(!user.active)continue;
          const link=document.createElement('a');link.href='/?target='+page+'&i='+id;link.textContent=label;p.append(link);
        }
        if(user.custom){
          const editor=document.createElement('details');editor.className='mapLabel';
          editor.innerHTML='<summary>Organize</summary><form><label>Map name<input name="title" maxlength="60"></label>'+(user.agency?'<label>Client group<input name="client" maxlength="60"></label>':'')+'<button>Save</button></form>';
          const edit=editor.querySelector('form');edit.elements.namedItem('title').value=label.title||'';
          if(user.agency)edit.elements.client.value=label.client||'';
          edit.onsubmit=e=>{e.preventDefault();run('labelMap',{id,...Object.fromEntries(new FormData(edit))})};
          p.append(editor);
        }
        $('#list').append(p);
      }
    }catch(e){
      if(!$('#auth').hidden){$('#authError').textContent=e.message;form.hidden=false}
      else $('#notice').textContent=e.message;
    }
  }

  function showBilling(user,recipient,action,checkout){
    const box=$('#payments'),{pending,receipt,request:r}=user;
    const returning=new URLSearchParams(location.search).get('reference');
    if(returning)history.replaceState({},'',location.pathname);
    const amount=p=>p.kes?'KSh '+p.kes.toLocaleString('en-KE'):'$'+(p.cents/100).toFixed(2)+' USD';
    function line(tag,text){
      box.hidden=false;
      const el=document.createElement(tag);el.textContent=text;box.append(el);return el;
    }
    if(receipt){
      line('h3',receipt.mode==='test'?'Test verified · No access change':'Payment verified · '+receipt.plan);
      line('p',amount(receipt)+' · '+receipt.months+' mo · '+new Date(receipt.paid).toLocaleDateString()+(receipt.until?' · Access granted through '+new Date(receipt.until).toLocaleDateString():''));
      line('small','Reference '+receipt.ref);
    }
    if(returning&&returning!==pending?.ref&&returning!==receipt?.ref)line('p','No matching payment in this account. Check your sign-in and contact support before paying again.');
    if(pending){
      line('h3',pending.plan+' · '+amount(pending)+(pending.kes?' · M-PESA checkout':' · Card checkout'));
      line('small',pending.ref);
      const status=line('p','Waiting for confirmation. If you already paid, check the payment before continuing.');
      const check=line('button','Check payment'),resume=line('button','Resume checkout'),close=line('button','Close unpaid checkout');
      close.className='quiet';
      let attempts=0,timer;
      async function resolve(type){
        clearTimeout(timer);if(!check.isConnected||check.disabled)return;
        check.disabled=resume.disabled=close.disabled=true;
        status.textContent='Checking with Paystack…';
        try{
          const result=await account(type,{ref:pending.ref});
          if(result.link){location.assign(result.link);return}
          if(['verified','closed'].includes(result.state)){
            await run('status');
            if(result.state==='closed')$('#notice').textContent='Unpaid checkout closed. You can choose a new plan.';
            return;
          }
          status.textContent=({review:'Payment details need review. Contact support with this reference. Do not pay again.',failed:'Payment did not complete. Check your statement before retrying.',unknown:'This reference could not be confirmed.'})[result.state]||'No payment confirmed yet. Check again shortly. If charged, do not pay again.';
          if(result.state==='pending'&&++attempts<7)timer=setTimeout(()=>resolve('checkPayment'),Math.min(15000,2500*attempts));
          if(result.state==='review')resume.hidden=close.hidden=true;
        }catch(e){status.textContent=e.message}
        finally{check.disabled=resume.disabled=close.disabled=false}
      }
      check.onclick=()=>resolve('checkPayment');resume.onclick=()=>resolve('checkout');
      close.onclick=()=>{if(confirm('Close this unpaid checkout? Discard the old Paystack link. If you paid, use Check payment instead.'))resolve('closePayment')};
      if(checkout&&(returning||['login','status'].includes(action)))check.click();
    }
    if(!r||pending)return;
    if(r.method==='mpesa'){
      line('h3','M-PESA · '+r.plan+' · '+r.months+' mo');

      if(r.hosted&&r.kes){
        line('strong',amount(r)+' · '+r.months+' mo');
        if(!hostedKenya){line('p','M-PESA checkout is temporarily unavailable. Please try again later.');return}
        const message=line('p','Pay through Paystack and confirm on your phone. Your plan activates as soon as payment is verified. Never share your PIN or send a second payment.');
        const pay=line('button',checkout==='test'?'Test M-PESA checkout':'Pay '+amount(r)+' with M-PESA');
        pay.type='button';
        pay.onclick=async()=>{
          pay.disabled=true;message.textContent='Opening secure M-PESA checkout…';
          try{
            const {link}=await account('checkout',{method:'mpesa',plan:r.plan,months:r.months,kes:r.kes,created:r.created});
            location.assign(link);
          }catch(e){pay.disabled=false;message.textContent=e.message}
        };
        return;
      }
      if(!r.kes||!recipient){line('p','KSh quote requested. Check back here for the approved total and payment instructions. Please wait before sending money.');return}
      if(r.code){line('p','Transfer submitted for verification · '+amount(r)+'. No further payment is needed.');return}
      if(r.rejected)line('p','We couldn’t match the code. Check your M-PESA record or contact support. Do not send another payment.');
      line('strong',amount(r)+' → '+recipient);
      line('p','Use M-PESA → Send Money. Confirm the recipient is Michael Karina before sending. Stop if the name differs. Check any fees in M-PESA. Access starts after manual verification.');
      const form=line('form','');
      form.innerHTML='<label>M-PESA transaction code <input name="code" required pattern="[a-zA-Z0-9]{10}" maxlength="10" autocomplete="off"></label><small>Enter only the code. Never share your PIN or SMS.</small><button>Submit for verification</button><p role="status"></p>';
      form.onsubmit=async e=>{
        e.preventDefault();const b=form.querySelector('button');b.disabled=true;
        try{await account('transfer',{created:r.created,kes:r.kes,code:form.elements.code.value});await run('status')}
        catch(err){form.querySelector('p').textContent=err.message;b.disabled=false}
      };
    }else if(r.quote){
      line('h3','Your '+r.plan+' quote is ready');
      const listPrice=EDITION.catalog.tiers.find(p=>p[0]===r.plan)?.[1]*EDITION.catalog.rates[r.months]*r.months;
      line('p',amount({cents:Math.min(r.quote,listPrice||r.quote)})+' · '+r.months+' months · One payment');
      line('a','Review quote →').href='/account.html?plan='+r.plan+'&months='+r.months+'#pricing';
    }
  }
  form.onsubmit=async e=>{
    e.preventDefault();if($('#submit').disabled)return;
    $('#authError').textContent='';$('#submit').disabled=true;form.setAttribute('aria-busy','true');
    try{await run(register?'register':'login',{...Object.fromEntries(new FormData(form)),proof,response:form.elements['cf-turnstile-response']?.value,invite:new URLSearchParams(location.search).get('invite')})}
    finally{if(!form.hidden)verify();$('#submit').disabled=false;form.removeAttribute('aria-busy')}
  };
  $('#logout').onclick=()=>run('logout');$('#create').onclick=()=>run('create');run('status');
}

function renderPlans(container,member){
  const {tiers:plans,rates}=EDITION.catalog,params=new URLSearchParams(location.search);
  let n=Number(params.get('months')),selected=plans.find(p=>p[0]===params.get('plan'));
  if(!Object.hasOwn(rates,n))n=1;
  const money=cents=>'$'+(cents/100).toFixed(2),monthly=p=>p[1]*rates[n],known=()=>rates[n]!=null;
  container.innerHTML=`<div class="priceTitle"><span class="kicker">Plans & pricing</span>
    <h2>Choose your plan</h2>
    <p>Try all 12 widgets free for 7 days. ${billingMode?'USD · Pay once for your term.':'Prices in USD.'} No automatic renewals. Maps pause three days after your term ends if you haven’t renewed.</p>
    <div class="periods" role="group" aria-label="Billing period">${[1,12,24,36].map(v=>`<button data-months="${v}" type="button">${v===1?'Monthly':v===12?'1 year':v/12+' years'}${rates[v]!=null&&rates[v]<100?` <span>−${100-rates[v]}%</span>`:''}</button>`).join('')}</div></div>
    <div class="plans"></div>
    <p class="hint priceNote">${billingMode?'Card payments open in Paystack.':'Card payments are not yet enabled.'} ${kenyaMode?'In Kenya, sign in to request a KSh price for M-PESA payment.':''} Your trial stays free.</p>
    <p class="hint priceNote">One map ID keeps a separate count. Use the same ID across designs. Each load counts, including refreshes. Temporary counts can reset.</p>
    <p class="termNote" aria-live="polite"></p>
    <div class="order" hidden></div>
    <div class="paySteps"><h3>How to get started</h3>
    <ol><li>${member?'<b>Open your dashboard</b>Choose Customize next to your map.':'<b>Start a trial</b>Register or sign in. No card is needed for the trial.'}</li><li><b>Choose a widget</b>Select a map, then set the style and size.</li><li><b>Publish your map</b>Paste the code into an HTML block and open the page.</li></ol>
    ${member?'':'<a class="button" href="/account.html?register">Start free trial ↗</a>'}</div>`;
  const order=container.querySelector('.order'),cards=container.querySelector('.plans');
  function review(scroll){
    if(!selected){order.hidden=true;return}
    order.hidden=false;

    const [name,price]=selected;
    const req=member?.request,same=req?.plan===name&&req.months===n;
    const regular=known()?monthly(selected)*n:null;
    const cents=same&&req.quote&&n>=24?Math.min(regular??req.quote,req.quote):regular;
    const payable=billingMode&&cents,blocked=member?.pending||req?.kes;
    const long=!known();
    const cardReady=!!(payable&&member?.email&&!blocked);
    order.innerHTML=`<div class="stepTrack"><b>1 · Plan</b><b>2 · ${member?"Account ✓":"Account"}</b><b>3 · Card payment</b></div><div class="invoice"><span class="kicker">${long?'Long-term pricing':'Review your selection'}</span>
    <h3>${name} · ${n} month${n===1?'':'s'}</h3>
    ${cents?`<p>${money(Math.round(cents/n))} / mo equivalent${cents<n*price*100?' · Save '+money(n*price*100-cents):''}</p>
    <div class="invoiceLine">Standard price <b>${money(n*price*100)}</b></div><div class="invoiceLine">Term savings <b>${n*price*100>cents?"−":""}${money(n*price*100-cents)}</b></div><strong>${money(cents)} USD</strong>`:'<strong>Price unavailable</strong>'}
    <small>${selected[3]} map ID${selected[3]>1?'s':''} · ${name==='Starter'?5:12} widget designs</small>
    <small>One payment · No auto-renewal</small>
    </div><form>
    <div class="method"><svg width="26" height="26" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h5"/></svg>
    ${billingMode==='test'?'Card checkout · Test mode':'Pay by card'}</div>
    <p>${blocked?'Check the open payment in your account before starting a new one.':member&&!member.email?'Contact support to add your billing email before checkout.':!payable?'Card payments are temporarily unavailable. No charge has been made.':billingMode==='test'?'Use a Paystack test card only. No real payment will be taken.':'Enter your card details on Paystack. Your plan starts once we verify payment.'}</p>
    <div class="actions">${!member?`<a class="button" href="/account.html?register&plan=${name}&months=${n}">Create account</a><a href="/account.html?plan=${name}&months=${n}">Sign in</a>`:
    blocked?'<a href="/account.html">My account ↗</a>':`
    <button type="submit" value="card" ${cardReady?'':'disabled'}>${billingMode==='test'?'Test card checkout':cents?'Pay '+money(cents)+' by card':'Payment unavailable'}</button>
    ${kenyaMode&&member.email&&!(same&&req.method==='mpesa')?'<button type="submit" value="mpesa" class="kes">Request M-PESA price</button>':''}`}
    <button type="button" class="quiet">Change plan</button></div>
    <small>${member?(cardReady?'Card details are entered only on Paystack.':''):'Sign in to keep this selection in checkout.'}</small><p role="status"></p></form>`;
    order.querySelector('.quiet').onclick=()=>{selected=null;draw();cards.querySelector('[data-plan="'+name+'"] button')?.focus()};
    const form=order.querySelector('form');
    form.onsubmit=async e=>{
      e.preventDefault();
      const submit=e.submitter||form.querySelector('[type=submit]');if(!submit||submit.disabled)return;
      const method=submit.value,buttons=form.querySelectorAll('button'),status=form.querySelector('[role=status]');
      const locked=b=>buttons.forEach(el=>el.disabled=b||(el.value==='card'&&!cardReady));locked(true);
      try{
        if(method==='card'){
          if(!cardReady){locked(false);return}
          status.textContent='Opening secure card checkout…';
          const result=await account('checkout',{plan:name,months:n,cents});
          location.assign(result.link);return;
        }
        if(method!=='mpesa'||!kenyaMode){locked(false);return}
        const result=await account('requestPlan',{plan:name,months:n,method});
        member=result.user;updateStatus();draw();order.querySelector('[role=status]').textContent='KSh quote requested. Check My account before paying.';
        if(location.pathname.endsWith('/account.html'))document.querySelector('#payments').hidden=true;
      }catch(error){status.textContent=error.message;locked(false)}
    };
    if(scroll){
      order.tabIndex=-1;
      order.setAttribute('aria-label',name+' card checkout');
      order.focus({preventScroll:true});
      order.scrollIntoView?.({block:'center'});
    }
  }
  function draw(scroll=false){
    for(const b of container.querySelectorAll('[data-months]')){
      b.setAttribute('aria-pressed',String(Number(b.dataset.months)===n));
      b.onclick=()=>{n=Number(b.dataset.months);draw()};
    }
    container.querySelector('.termNote').textContent=known()?(rates[n]<100?'Save '+(100-rates[n])+'% with one payment for the full term.':'Save 5% for one year, 10% for two years or 20% for three years.'):'This billing period is unavailable. Please select a different term.';
    cards.innerHTML=plans.map(p=>{
      const [name,price,who,maps]=p;

      const badge=name==='Pro'?'Recommended':name==='Agency'?'For agencies':'';
      return `<article data-plan="${name}" class="${p===selected?'chosen':''}">
        ${badge?`<span class="planRibbon">${badge}</span>`:''}
        <h3>${name}</h3><small>${who}</small>
        ${known()?`<div><strong>${money(monthly(p))}</strong> / mo</div>
        <small>${money(monthly(p)*n)} total · ${n===1?'1 month':n/12+' year'+(n>12?'s':'')}${rates[n]===100?'':' · '+(100-rates[n])+'% off'}</small>`:`<strong>Custom quote</strong><small>${n/12} years · One price for the full term</small>`}
        <ul>${[maps+' map ID'+(maps>1?'s':''),name==='Starter'?'5 designs · Globe, Classic Globe, Stats Card and both counters':'All 12 widget designs','Statistics CSV download','10 globe styles and custom colors','Visit and flag counters','Hourly visitor statistics','Script, iframe and link',...(name==='Starter'?[]:['Private map names']),...(name==='Agency'?['Client groups','Map directory CSV export']:[])].map(x=>`<li>${x}</li>`).join('')}</ul>
        <button aria-pressed="${p===selected}">${known()?'Proceed to card':'Unavailable'} <span aria-hidden="true">→</span></button></article>`;
    }).join('');
    cards.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{selected=plans[i];draw(true)});
    review(scroll);
  }
  const updateStatus=()=>{
    let el=container.querySelector('.pendingPlan');
    if(!member?.request)return;
    if(!el){el=document.createElement('p');el.className='pendingPlan';container.prepend(el)}
    el.textContent=(member.request.quote?'Quote ready · ':member.request.kes?'M-PESA · ':member.request.method==='mpesa'?'KSh quote requested · ':'Pending request · ')+member.request.plan+' · '+member.request.months+' month'+(member.request.months===1?'':'s')+(member.request.code?' · Under review':'');
  };
  draw(!!selected&&!member?.pending&&!member?.request?.kes);updateStatus();
}

function reviews(host,user,offline){
  if(offline)return;
  let last='',near=false,busy=false,timer,limit=3;
  const anchor=document.createElement('div');
  anchor.setAttribute('aria-hidden','true');
  host.before(anchor);
  function render(items){
    host.replaceChildren();
    host.hidden=!items.length;
    if(host.hidden)return;
    const score=items.reduce((sum,r)=>sum+r.rating,0)/items.length;
    host.innerHTML='<h2>Customer reviews</h2><div class="published"></div><div class="reviewGrid"></div>';
    const list=host.querySelector('.reviewGrid');
    const info=host.querySelector('.published');
    info.textContent=score.toFixed(1)+' / 5 · '+items.length+' review'+(items.length===1?'':'s');
    const distribution=document.createElement('small');
    distribution.textContent=[5,4,3,2,1].map(n=>n+'★ '+items.filter(r=>r.rating===n).length).join('   ·   ');
    info.append(distribution);
    const more=document.createElement('button');more.textContent='More reviews';more.className='quiet';
    let start=0;
    function next(){
      for(const r of items.slice(start,limit)){
        const card=document.createElement('article');card.className='reviewCard';
        card.style.setProperty('--delay',(start++%3)*90+'ms');
        const title=document.createElement('strong'),copy=document.createElement('p');
        const stars=document.createElement('span');stars.className='reviewStars';stars.textContent='★'.repeat(r.rating);
        stars.setAttribute('aria-label',r.rating+' out of 5');
        title.textContent=r.name+' · '+new Date(r.created).toLocaleDateString();
        copy.textContent=r.text;card.append(stars,copy,title);list.append(card);
      }
      more.hidden=start>=items.length;
    }
    more.onclick=()=>{limit+=3;next()};next();
    host.append(more);

  }
  async function refresh(){
    clearTimeout(timer);
    if(!near||document.hidden||busy||!host.isConnected)return;
    busy=true;
    try{
      const {reviews:items}=await account('reviews');
      const key=JSON.stringify(items);
      if(last!==key){render(items);last=key}
    }catch{host.hidden=true;last=''}
    finally{busy=false;if(near&&!document.hidden)timer=setTimeout(refresh,20000)}
  }
  const observer=new IntersectionObserver(entries=>{
    for(const item of entries)item.target.dataset.near=String(item.isIntersecting);
    near=[anchor,host].some(el=>el.dataset.near==='true');refresh();
  },{rootMargin:'160px'});
  observer.observe(anchor);observer.observe(host);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',e=>{if(e.key==='rm-review-change')refresh()});
}
function reviewForm(host){
  host.insertAdjacentHTML('beforeend',`<details class="writeBox"><summary>Write a review</summary><form>
    <fieldset class="ratingStars"><legend>How was your experience?</legend>${[1,2,3,4,5].map(n=>`<label><input required name="rating" type="radio" value="${n}" aria-label="${n} out of 5 stars"><span aria-hidden="true">★</span></label>`).join('')}<output class="starTitle" aria-live="polite">Select 1 to 5 stars</output></fieldset>
    <label>Your review · 10–500 characters<textarea name="text" placeholder="What worked well? What could we improve?" rows="4" required minlength="10" maxlength="500"></textarea></label>
    <input type="text" name="website" tabindex="-1" hidden autocomplete="off">
    <label><input name="share" type="checkbox"> Display my username publicly</label>
    <p>One review per account. Approved reviews appear on the homepage with the date. Leave out links and personal information.</p>
    <button>Submit for review</button></form><p role="status"></p></details>`);
  const form=host.querySelector('form');
  const stars=form.querySelector('.ratingStars');
  const paint=n=>{
    stars.querySelectorAll('label').forEach((el,i)=>el.classList.toggle('lit',i<n));
    stars.querySelector('output').textContent=['Select 1 to 5 stars','Poor','Fair','Good','Very good','Excellent'][Number(n)];
  };
  stars.onchange=()=>paint(form.elements.rating.value);
  stars.onpointerleave=stars.onpointercancel=stars.onfocusout=stars.onchange;
  for(const el of stars.querySelectorAll('input'))el.onpointerenter=()=>paint(el.value);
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

async function inviteReview(button,user){
  if(!user||document.querySelector('.reviewInvite'))return;
  const key='rm-invited:'+user.name;
  try{
    if(sessionStorage.getItem(key)||button.closest('main')===null)return;
    const info=await account('reviewStatus');
    if(info.submitted||!button.isConnected||document.querySelector('.reviewInvite'))return;
    const invite=document.createElement('aside');invite.className='reviewInvite';
    invite.innerHTML='<span>Enjoying your map?</span><a href="/account.html?next=reviews">Leave a review</a><button type="button" class="quiet">Not now</button>';
    invite.querySelector('button').onclick=()=>invite.remove();
    (button.closest('.mapRow,.embed')||button).after(invite);
    sessionStorage.setItem(key,'1');
  }catch{}
}

async function exportStats(id){
  const r=await fetch('/api/visits?i='+encodeURIComponent(id),{cache:'no-store'});
  if(!r.ok)throw Error('Statistics are unavailable. Try again later.');
  const d=await r.json();
  if(d.paused||!Number.isFinite(d.total))throw Error('Statistics are currently unavailable.');
  const rows=[['Map',id],['Exported UTC',new Date().toISOString()],['Total loads',d.total],[],['City','Country','Visits'],...d.places.map(p=>[p.city,p.country,p.count]),[],['Hours ago','Visits'],...d.hours.map((n,i)=>[d.hours.length-1-i,n])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"').join(',')).join('\r\n');
  const link=document.createElement('a');link.download='visits-'+id+'.csv';link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function rmText(tag,text,cls){
  const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;
}
function memberTools(user){
  const old=document.getElementById('inbox');
  if(old&&user&&old.dataset.user===user.name)return;
  if(old){clearInterval(old.poll);old.remove()}
  if(!user)return;
  const box=rmText('section','');box.id='inbox';box.dataset.user=user.name;
  document.getElementById('summary').after(box);
  if(user.owner){box.innerHTML='<a class="button" href="/admin">Admin dashboard · Manage or sign out</a> <a class="button" href="/">Open homepage</a>';return}
  box.innerHTML='<div class="inboxTop"><strong></strong><button type="button" aria-expanded="false" aria-controls="correspondence">Notifications <b></b> · Feedback</button></div><div id="correspondence" hidden><h3>Messages & updates</h3><div class="thread" aria-live="polite"></div><form><label>Your message to Michael<textarea required maxlength="1200" rows="3" placeholder="Share feedback or ask for help. Keep passwords and payment details private."></textarea></label><button>Send feedback</button></form><p role="status"></p></div>';
  const q=s=>box.querySelector(s),panel=q('#correspondence'),toggle=q('button'),form=q('form'),badge=q('b'),history=q('.thread');
  q('strong').textContent='Welcome, '+(user.identity?.first||user.identity?.company||user.name);
  let busy=false;
  async function update(action='inbox',values={}){
    if(busy||!box.isConnected)return;
    busy=true;
    try{
      let data=await account(action,values);
      if(action==='message'){q('textarea').value='';q('p').textContent='Sent to Michael. Replies appear here.'}
      const entries=[...data.items,...data.updates.map(n=>({...n,admin:true,news:true}))].sort((a,b)=>a.at-b.at);
      const incoming=entries.filter(m=>m.admin&&m.at>data.read);
      if(!panel.hidden&&incoming.length)await account('markRead',{through:incoming.at(-1).at});
      badge.hidden=!panel.hidden||!incoming.length;badge.textContent=badge.hidden?'':incoming.length;
      const end=history.scrollHeight-history.scrollTop-history.clientHeight<40;
      history.replaceChildren();
      for(const m of entries){
        const node=rmText('div','',m.admin?'replyBubble':'ownBubble');
        node.append(rmText('small',(m.news?m.title:m.admin?'Michael':'You')+' · '+new Date(m.at).toLocaleString()),rmText('p',m.text));history.append(node);
      }
      if(!entries.length)history.textContent='No messages yet. Start a conversation below.';
      if(end||action==='message')history.scrollTop=history.scrollHeight;
    }catch(e){q('p').textContent=e.message}
    finally{busy=false}
  }
  toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)update()};
  form.onsubmit=e=>{e.preventDefault();update('message',{text:q('textarea').value})};
  if(new URLSearchParams(location.search).get('next')==='feedback'){panel.hidden=false;toggle.setAttribute('aria-expanded','true');box.scrollIntoView()}
  update();box.poll=setInterval(()=>{if(!document.hidden)update()},45000);
}
async function publicTools(page,main,user){
  try{
    const d=await account('posts');
    let closed;
    try{closed=sessionStorage.getItem('rm-notice')}catch{}
    if(d.banner&&closed!==String(d.banner.at)){
      const bar=rmText('aside','','promo '+d.banner.kind);
      bar.setAttribute('aria-label','Announcement');
      const body=rmText('div','','promoCopy');
      body.append(rmText('strong',d.banner.title),rmText('span',d.banner.text));
      const icon=rmText('div','','promoIcon');
      const art={sale:'M4 4h8l9 9-8 8-9-9z M9 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0',friday:'M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C2 8 5 -3 12 8C19 -3 22 8 12 8',notice:'M12 8v5m0 3v.3 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',release:'M3 10v5h4l12 5V4L7 10H3z M7 15l2 6h3l-2-5 M22 10v4'};
      icon.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+art[d.banner.kind]+'"/></svg>';
      const close=rmText('button','','dismissPromo');close.type='button';close.setAttribute('aria-label','Dismiss announcement');
      close.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
      close.onclick=()=>{
        sizes.disconnect();
        try{sessionStorage.setItem('rm-notice',String(d.banner.at))}catch{}
        if(!bar.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return bar.remove();
        bar.style.overflow='hidden';
        bar.animate([{height:bar.offsetHeight+'px'},{opacity:0,height:0,paddingBlock:0,minHeight:0}],{duration:200,easing:'ease-out',fill:'forwards'}).onfinish=()=>bar.remove();
      };
      const view=rmText('div','','tickerViewport'),track=rmText('div','','tickerTrack'),unit=rmText('div','','tickerUnit');
      unit.append(icon,body);track.append(unit);view.append(track);
      view.tabIndex=0;
      view.setAttribute('role','group');
      view.setAttribute('aria-label','Announcement text. Focus to pause scrolling.');
      bar.append(view,close);
      document.querySelector('header').after(bar);
      function fillTrack(){
        const w=unit.getBoundingClientRect().width;
        if(w<1)return;
        const count=Math.min(40,Math.ceil(view.clientWidth/w)+1);
        while(track.children.length<count){
          const copy=unit.cloneNode(true);copy.setAttribute('aria-hidden','true');track.append(copy);
        }
        while(track.children.length>count)track.lastChild.remove();
        track.style.setProperty('--shift',-w+'px');
        track.style.setProperty('--cycle',Math.max(6,w/57)+'s');
      }
      const sizes=new ResizeObserver(fillTrack);sizes.observe(view);sizes.observe(unit);fillTrack();
    }
    if(page==='news'&&d.news?.length){
      const news=rmText('section','','newsFeed');
      for(const n of d.news){const item=rmText('article','');item.append(rmText('small',new Date(n.at).toLocaleDateString()),rmText('h2',n.title),rmText('p',n.text));news.append(item)}
      main.prepend(news);
    }
    const edit=d.pages?.[page];
    if(edit){
      const title=page==='home'?main.querySelector('.intro h1'):document.querySelector('h1');
      if(title)title.textContent=edit.title;
      else main.prepend(rmText('h2',edit.title));
      const intro=page==='home'?main.querySelector('.intro p'):null;
      if(intro)intro.textContent=edit.text;else (title||main.firstChild).after(rmText('p',edit.text,'pageNote'));
    }
  }catch{}
}
function nish(){
  if(location.protocol==='file:')return;
  const help=rmText('aside','','nish');help.setAttribute('aria-label','Nish B product help');
  help.innerHTML='<button class="askNish" aria-label="Ask Nish B" aria-expanded="false"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><path d="M4 18a10 9 0 1 1 5 2L3 22z"/><path d="M7 10h10M7 14h6"/></svg><span> Ask Nish B</span></button><section hidden><div class="nishTop"><b>Nish B</b> · Product guide<button aria-label="Close help">×</button></div><div class="thread" aria-live="polite"></div><div class="topics"></div><form><input autocomplete="off" required aria-label="Question for Nish B" placeholder="Ask about RevolverMaps…" maxlength="350"><button>Ask</button></form><a href="/account.html?next=feedback">Message Michael →</a></section>';
  document.body.append(help);
  const q=s=>help.querySelector(s),talk=q('.thread'),panel=q('section'),btn=q('.askNish');
  btn.onclick=q('.nishTop button').onclick=()=>{panel.hidden=!panel.hidden;btn.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)q('input').focus()};
  const knowledge=[
    [/michael|built|build it|founder|creator|developer|owner|created (you|this)|made (you|this)/,'Michael Karina built this version of RevolverMaps. He’s a computer science graduate with an eye for design. His attention to small details shows in the city labels, glowing markers and interactive globe.','/contact.html'],
    [/who are you|your name|nish/,'I’m Nish B, a virtual guide. I answer from built-in help topics. I can’t see private accounts or take payments.'],
    [/mpesa|m.pesa|mobile money|shilling|kenya/,'Choose a plan and request a KSh price while signed in. Check the approved amount in My account. Use only the payment instructions shown there. Never share a PIN.','/pricing.html'],
    [/renew|cancel|expire|paused|trial/,'The trial lasts seven days. Check your exact renewal date in the dashboard. There’s no auto-charge. Three days after the deadline, your maps pause until renewal.','/account.html'],
    [/price|pricing|plan|starter|pro\b|agency|cost/,'Starter is $5 per month for five designs. Pro is $10 and Agency is $20 for all twelve. Save 5%, 10% or 20% with one, two or three years prepaid.','/pricing.html'],
    [/pay|card|checkout|refund/,'Choose your plan and term, then choose Proceed to card to review the total. Only enter card details on Paystack when payments are enabled. For billing questions, message Michael.','/pricing.html'],
    [/review|rating|star/,'Sign in and select Write a review, pick one to five stars and write at least ten characters. Michael moderates submissions before publication.','/account.html?next=reviews'],
    [/invite|refer|commission/,'Open Invite a friend in your dashboard. Share your personal link before signup. Check the displayed terms there. Only the first verified purchase can qualify.','/account.html'],
    [/password|login|account|sign|register|bot/,'Use Sign up for an individual or company. Pick a unique username and a password of at least ten characters. Complete the check. Returning users sign in with their username.','/account.html'],
    [/csv|download|export|statistic/,'In My widgets, find your map and choose Statistics CSV. It includes totals, city counts and the available hourly breakdown.','/account.html'],
    [/privacy|location|accur|ip address/,'Locations are approximate. VPNs and mobile networks may show a nearby city. Your signup details are separate from public widget data.','/privacy.html'],
    [/empty|not work|blank|broken|missing|stuck/,'Open the widget URL directly. Check the map ID and renewal date. If your editor removes scripts, try an iframe in a custom HTML block.','/help.html'],
    [/style|color|custom|size|speed|pulse|dot/,'Choose Customize next to your map. Try a texture and change the color, dot size or speed, then copy the updated code.','/visitor-globe.html'],
    [/install|embed|iframe|copy|wordpress|html|add|website/,'Sign in, select Customize, choose a format and copy the code. Paste it in an HTML block, save and publish. A plain link counts only when opened.','/installation.html'],
    [/what is|visitor|map|globe|widget|flag/,'RevolverMaps displays website visits on a globe, a flat map or a compact counter. The homepage globe uses preset locations. Your embed counts actual loads.','/widgets.html'],
    [/feedback|message|chat|notification|support|contact/,'Open Notifications in your account to send feedback and read replies from Michael.','/account.html?next=feedback']
  ];
  function say(text,own=false,url){
    const bubble=rmText('div',text,own?'ownBubble':'replyBubble');
    if(url){const link=rmText('a',' Open page →');link.href=url;bubble.append(link)}
    talk.append(bubble);talk.scrollTop=talk.scrollHeight;
  }
  const ask=text=>{say(text,true);const [,answer,url]=knowledge.find(([pattern])=>pattern.test(text.toLowerCase()))||[null,'I don’t have an answer for that yet. Send Michael a private message in your dashboard.','/account.html?next=feedback'];say(answer,false,url)};
  say('Hi, I’m Nish B. I can guide you through setup, pricing and your dashboard. What would you like to do?');
  for(const t of ['Install a globe','Pricing','Download stats','Who built this?']){const b=rmText('button',t);b.onclick=()=>ask(t);q('.topics').append(b)}
  q('form').onsubmit=e=>{e.preventDefault();const input=q('input');if(input.value.trim())ask(input.value.trim());input.value=''};
}
document.addEventListener('DOMContentLoaded',()=>{nish();if(document.body.classList.contains('account'))publicTools('account',document.querySelector('main'))});
