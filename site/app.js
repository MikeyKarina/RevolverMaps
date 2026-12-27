(async () => {
  const $=s=>document.querySelector(s),q=new URLSearchParams(location.search),file=location.protocol==='file:';
  const build=window.EDITION;
  const free=false;
  const serviceName=free?'RevolverMaps - Free 3D Visitor Maps':'RevolverMaps - 3D Visitor Maps';
  const widgets={
    setupgl:['Globe','Standard GL','globe',320,'A rotating visitor globe that fits the width of your page.'],
    setup:['Classic Globe','Standard Classic','globe',320,'A fixed-size globe with a dark blue background.'],
    setupminigl:['Mini Globe','Mini GL','globe',180,'A compact globe for narrow columns.'],
    setupmini:['Classic Mini Globe','Mini Classic','globe',160,'A small globe with a dark background and simple dots.'],
    setupplain:['2D Map','Plain','map',400,'A flat map with all locations in view at once.'],
    setup2d:['Classic 2D Map','Plain Classic','map',320,'A compact map with a visitor counter.'],
    setupbutton:['Button','Button','button',60,'A small globe that opens your public statistics.'],
    setuplink:['Link','Link','link',230,'A text link showing the number of visits.'],
    setup24:['24h Chart','24 Hours Chart','chart',320,'A bar chart showing visits by hour.']
  };
  const about={home:'Home',news:'News',info:'Info / Contact'};
  const gallery={gallery:'Overview',...Object.fromEntries(Object.entries(widgets).map(([k,v])=>[k,v[0]]))};
  const legal={terms:'Terms of Service',privacy:'Privacy Policy',imprint:'Imprint'};
  const other={faq:'FAQ / Help',stats:'Live Statistics',colorpicker:'Color Picker',ip:'My IP Address'};
  const target=q.get('target');
  const page=Object.hasOwn({...about,...gallery,...legal,...other},target)?target:'home';
  const active=Object.hasOwn(gallery,page)?'gallery':Object.hasOwn(about,page)?'home':'faq';
  function nav(entries,selected){
    return Object.entries(entries).map(([k,v])=>`<a href="?target=${k}" ${k===selected?'class="active" aria-current="page"':''}>${v}</a>`).join('');
  }
  $('#main').innerHTML=nav({home:'About',gallery:'Get a Widget',faq:'Help'},active);
  $('#tabs').innerHTML=nav(active==='gallery'?gallery:active==='home'?about:Object.hasOwn(legal,page)?legal:{[page]:other[page]},page);
  if(page==='home'){
    document.body.classList.add('home');
    const header=document.querySelector('header .wrap'),logo=header.querySelector('.brand');
    logo.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 44 44" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.65"><g transform="rotate(-29 22 22)"><circle cx="22" cy="22" r="15.3"/><ellipse cx="22" cy="22" rx="7.4" ry="15.3"/><ellipse cx="22" cy="22" rx="21.7" ry="5.2"/><circle cx="40" cy="19" r="3.8" fill="#fff" stroke="#0c203e"/></g></svg>');
    $('#tabs').hidden=true;
    $('#main').innerHTML=[
      ['?target=home','Home','M3 10 12 3l9 7v10H15v-6H9v6H3Z'],
      ['?target=gallery','Widgets','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
      ['#pricing','Pricing','M3 3h9l9 9-9 9-9-9Z M8 8h.01'],
      ['?target=news','News','M4 4h13v16H4z M17 9h4v9q0 2-2 2h-2 M8 9h5M8 14h5'],
      ['?target=faq','Help','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1M12 17h.01'],
      ['?target=info','Contact','M2 5h20v14H2z M2 6l10 8 10-8']
    ].map(([url,name,d])=>`<a href="${url}"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>${name}</a>`).join('');
    const selectTab=()=>{
      for(const tab of $('#main').children){
        const selected=tab.getAttribute('href')===(location.hash==='#pricing'?'#pricing':'?target=home');
        tab.classList.toggle('active',selected);
        if(selected)tab.setAttribute('aria-current',location.hash==='#pricing'?'location':'page');
        else tab.removeAttribute('aria-current');
      }
    };
    selectTab();window.addEventListener('hashchange',selectTab);
  }
  const stamp=new Date(build.time).toLocaleString('en-GB',{timeZone:'UTC',dateStyle:'medium',timeStyle:'short'})+' UTC';
  $('#edition').textContent='Updated '+stamp;
  const headline=(title,summary='')=>{
    $('h1').textContent=title;$('#summary').innerHTML=summary;
    document.title=title+' | '+serviceName;
  };
  const main=$('main');
  const setup=Object.hasOwn(widgets,page);
  let member=null;
  if(!file){
    const profile=document.createElement('a');profile.href='/account.html';profile.textContent='My account';
    if(page==='home'){
      profile.className='profileLink';
      profile.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></svg>');
      document.querySelector('header .wrap').append(profile);
    }else $('#main').append(profile);
    if(page==='home'||setup){
      try{member=(await account('status')).user}catch{}
    }
  }
  const signed=file||!!member?.active;
  const signIn=member&&!member.active?'<a href="/account.html">Access expired · See plans</a>':'<a class="button" href="/account.html?next='+page+'">Sign in or create an account</a>';
  let id=file?Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join(''):member?.ids.at(-1);
  if(member?.ids.includes(q.get('i')))id=q.get('i');
  function setId(next){if(file||member?.ids.includes(next))id=next}
  if(setup&&!signed){
    headline('Get a Widget','Sign in to manage your maps.');
    main.innerHTML='<h2>Save your visitor map</h2><p>Your account keeps your widgets together. Readers can see your globe without an account.</p>'+signIn+'<p><a href="/demo.html">Try a live demonstration</a></p>';
    return;
  }
  const embed=more=>`<div class="embed"><div><label for="code">Install on your site</label><br>
    <select id="format" aria-label="Embed format"><option value="script">JavaScript · HTML block</option><option value="frame">Iframe · HTML block</option><option value="link">Link · URL embed block</option></select> <a target="_blank" rel="noopener" id="openMap">Preview ↗</a>
    <textarea id="code" readonly spellcheck="false"></textarea>
    <span class="note">By copying the code you agree to the <a href="?target=terms">Terms of Service</a>.</span>
    <button id="copy">copy to clipboard</button></div>
    ${more?'<div>Or:<br><a class="button" href="?target=setupgl">see more options</a></div>':''}</div>
    <p class="note" id="install"></p>`;
  function snippet(o){
    const params=new URLSearchParams({i:id,m:'7',c:o.color.slice(1),kind:o.kind,s:o.width,rs:o.speed,dot:o.dot,
      labels:+o.labels,counter:+o.counter,theme:o.theme});
    if(o.responsive)params.set('s','0');
    if(o.sample===false)params.set('sample','0');
    if(o.space===false)params.set('sky','0');
    for(const k of ['label','font','zoom','tilt','brightness','intensity','halo','blur','land','sea','recent','radius','pulse'])if(o[k]!=null)params.set(k,String(o[k]));
    if(o.bg)params.set('bg',o.bg.slice(1));
    $('#code').value=`<script type="text/javascript" referrerpolicy="origin" src="${file?'https://revolvermaps-live-mk.vercel.app':location.origin}/widget.js?${params.toString().replaceAll('&','&amp;')}" async="async"></script>`;
    const script=$('#code').value;
    const url=(file?'https://revolvermaps-live-mk.vercel.app':location.origin)+'/widget.html?'+params;
    const css='display:block;border:0;margin:auto;max-width:100%;width:'+(o.responsive?'100%':o.width+'px')+';'+(o.kind==='link'?'height:30px':'aspect-ratio:'+(['map','chart'].includes(o.kind)?'2':'1')+';height:auto');
    const frame=`<iframe title="RevolverMaps visitor statistics" referrerpolicy="origin" style="${css}" src="${url.replaceAll('&','&amp;')}"></iframe>`;
    $('#openMap').href=url;
    const format=$('#format');
    format.onchange=()=>{$('#code').value=({script,frame,link:url})[format.value]};
    format.onchange();
    $('#install').textContent=file?'Offline preview. Copy the working code from your deployed site.':'Use a custom HTML block for the script or iframe. For a URL embed block, select Link. A regular text link opens the map separately.';
  }
  function copyReady(){
    $('#code').onclick=e=>e.target.select();
    $('#copy').onclick=async()=>{
      const btn=$('#copy'),code=$('#code');code.focus();code.select();
      let copied;
      try{await navigator.clipboard.writeText(code.value);copied=true}catch{copied=document.execCommand('copy')}
      btn.textContent=copied?'Copied!':'Select and copy the code';
      setTimeout(()=>btn.textContent='copy to clipboard',2500);
    };
  }
  function installTour(){
    const steps=[
      ['Choose a widget','Sign in, open Widgets and select Globe.','Widget gallery','<div class="tourChoices"><b><em>◎</em>Globe</b><b><em>▤</em>2D Map</b><b><em>▥</em>Chart</b></div>'],
      ['Set the dot size','Drag the Dot size slider. Check the flags, colors and rotation in the preview.','Globe settings','<div class="tourSlider">Dot size <b></b><span></span></div><div class="miniEarth"></div>'],
      ['Copy your code','Choose JavaScript for a custom HTML block. Select Copy to clipboard.','Install on your site','<div class="tourCode"><code>&lt;script src="…/widget.js"&gt;<br>&lt;/script&gt;</code><b>Copy to clipboard</b></div>'],
      ['Paste and publish','Paste into an HTML block, publish your page and open it to check the globe.','Your website','<div class="tourStory"><b>My travel journal</b><span></span><span></span><small>✓ Published</small></div><div class="miniEarth"></div>']
    ];
    const scene=$('#scene'),button=$('#playTour'),tour=$('#tour'),progress=$('#tourProgress');
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let playing=false,elapsed=0,last=0,frame,step=-1;
    const controls=steps.map(([title],i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=i+1;
      b.setAttribute('aria-label','Step '+(i+1)+' · '+title);
      b.onclick=()=>{elapsed=i*4000;draw();setPlay(false)};
      $('#tourSteps').append(b);return b;
    });
    function draw(){
      const n=Math.min(3,Math.floor(elapsed/4000));
      if(n!==step){
        step=n;
        const [title,caption,screen,html]=steps[n];
        $('#stepName').textContent=(n+1)+'. '+title;$('#stepText').textContent=caption;
        $('#screenTitle').textContent=screen;
        scene.dataset.step=String(n);scene.innerHTML=html+'<svg class="tourPointer" width="23" height="27" viewBox="0 0 23 27"><path d="M2 2 21 15 12 16 8 25Z" fill="#fff" stroke="#143656" stroke-width="1.8"/></svg>';
        controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===step)));
      }
      const phase=reduce ? .8 : Math.min(1,(elapsed%4000)/2600);
      scene.style.setProperty('--move',String(elapsed>=16000?1:phase));
      progress.style.width=elapsed/160+'%';
    }
    function tick(t){
      if(!playing)return;
      elapsed=Math.min(16000,elapsed+Math.max(0,t-last));last=t;draw();
      if(elapsed>=16000)setPlay(false);else frame=requestAnimationFrame(tick);
    }
    function setPlay(next){
      playing=next;if(frame)cancelAnimationFrame(frame);
      if(playing){
        if(elapsed>=16000){elapsed=0;draw()}
        last=performance.now();frame=requestAnimationFrame(tick);
      }
      button.textContent=playing?'Ⅱ Pause':elapsed>=16000?'↻ Replay':elapsed?'▶ Resume':'▶ Play guide';
      tour.classList.toggle('playing',playing);
    }
    button.onclick=()=>setPlay(!playing);
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)setPlay(false)});
    draw();
  }
  function preset(k){
    const [,name,kind,width]=widgets[k],classic=name.includes('Classic');
    return {kind,width,responsive:feature('size')&&k==='setupgl',color:'#fa181b',speed:3,dot:3,labels:true,counter:kind!=='globe',theme:'earth',bg:classic?'#002442':''};
  }
  const path=i=>'?target=stats&i='+i;
  if(page==='home'){
    headline('Welcome to RevolverMaps','<ul><li>'+(free?'Free.':'<a style="color:inherit" href="#pricing">7-day trial & pricing</a>')+'</li><li>Customizable.</li><li>Easy installation.</li></ul>');
    document.body.classList.add('home');
    main.innerHTML=`<section class="skyline">
      <div class="intro"><span class="eyebrow">Interactive visitor maps</span>
      <h1>See where your <span>visitors</span> are.</h1>
      <p>Watch your audience arrive on a rotating 3D globe. Add it to your website or blog with a single embed.</p>
      <div class="actions"><a class="button" href="${signed?'?target=setupgl':member?'/account.html':'/account.html?register'}">${signed?'Customize your globe':member?'My account':'Start free trial'} ↗</a><a href="#pricing">View pricing</a></div>
      <small>${signed?'Customize the colors, rotation and labels.':'7 days free · No credit card required'}</small></div>
      <figure><div id="sample"></div><figcaption><span id="mode">City preview</span><label class="dotControl">Dot size <input id="homeDots" type="range" min="1" max="10" value="3" aria-label="Globe dot size"><output for="homeDots" id="homeSize">3 px</output></label></figcaption></figure>
      </section>
      <section class="tour" id="tour" aria-label="Animated installation guide">
        <div class="lesson">
          <span class="tourTag">QUICK GUIDE &nbsp; / &nbsp; 16 SEC</span>
          <h2>How to add your globe</h2>
          <strong id="stepName"></strong><p id="stepText"></p>
          <div class="tourBar"><button id="playTour" type="button">▶ Play guide</button><div id="tourSteps" role="group" aria-label="Guide steps"></div></div>
        </div>
        <div class="screen" aria-hidden="true">
          <div class="screenTop"><i></i><i></i><i></i><span id="screenTitle"></span></div>
          <div id="scene"></div><div class="tourTrack"><div id="tourProgress"></div></div>
        </div>
      </section>
      <div class="sectionTitle"><h2>Choose your widget</h2><a href="?target=gallery">View gallery →</a></div>
      <div class="catalog">${['setupgl','setupminigl','setupplain','setupbutton','setuplink','setup24'].map((k,i)=>`<a href="?target=${k}"><span class="glyph" aria-hidden="true">${['◎','◉','▤','⊙','↗','▥'][i]}</span>${widgets[k][0]}<small>${widgets[k][4]}</small></a>`).join('')}</div>
      <h2>Install your visitor map</h2>
      <p id="instructions">Paste the code into an HTML block on your website. New embeds show 1,000 city markers alongside real visits. Only real visits count. Turn off city markers in the widget settings for a live-only map.</p>
      ${signed?embed(true):signIn}`;
    const pricing=document.createElement('section');pricing.id='pricing';
    renderPlans(pricing,member);
    main.append(pricing);
    if(!file){const demo=document.createElement('a');demo.href='demo.html';demo.textContent='Try the live visitor demo';pricing.append(' · ',demo)}
    // The landing globe never subscribes to a visitor feed or records a load.
    const cities=RM.demo.places.filter((_,i)=>i%4===0);
    const map=RM.mount($('#sample'),{stats:path('demo'),counter:false,space:true,seamless:true},{...RM.demo,places:cities,total:cities.length});
    $('#sample a').title='Explore example statistics';
    $('#sample a').setAttribute('aria-label','Explore example statistics');
    const homePreset=preset('setupgl'),dots=$('#homeDots');
    dots.oninput=()=>{
      homePreset.dot=Number(dots.value);
      map.setDotSize(homePreset.dot);$('#homeSize').textContent=dots.value+' px';
      if(signed)snippet(homePreset);
    };
    installTour();
    if(signed){snippet(homePreset);copyReady()}else $('#instructions').textContent='Sign in to get a personal widget code for your website.';
  }else if(page==='gallery'){
    headline('Widget Gallery','Choose a '+(free?'free ':'')+'widget and customize its appearance.<p><b>Shared features</b></p><ul><li>HTTPS support</li><li>Asynchronous JavaScript</li><li>No tracking cookies</li><li>City and country labels</li></ul>');
    for(const [k,[,name,kind,,desc]] of Object.entries(widgets)){
      const row=document.createElement('section');row.className='row';
      row.innerHTML=`<div style="width:${kind==='button'?60:200}px"></div><div><h2>RevolverMaps ${name}</h2><p>${desc}</p><a href="?target=${k}">Get RevolverMaps ${name}</a></div>`;
      main.append(row);RM.mount(row.firstChild,{...preset(k),static:true,stats:'?target='+k});
    }
  }else if(Object.hasOwn(widgets,page)){
    const opt=preset(page),globe=opt.kind==='globe'||opt.kind==='button',map=opt.kind==='map';
    headline('RevolverMaps '+widgets[page][1],widgets[page][4]);
    main.innerHTML=`<h2 style="color:#b42600">Setup</h2><div class="setup"><form>
    <h3>1. Widget Settings</h3>
    ${feature('size')&&opt.kind==='globe'?`<label>Size <select name="sizeMode"><option value="auto" ${opt.responsive?'selected':''}>Responsive</option><option value="320">Large · 320px</option><option value="270">Medium · 270px</option><option value="220">Small · 220px</option><option value="custom" ${!opt.responsive?'selected':''}>Custom</option></select></label>`:''}
    <label>Width in pixels <input name="width" type="number" min="40" max="900" value="${opt.width}"></label>
    <label>Widget ID <input name="key" readonly maxlength="24" pattern="[a-f0-9]{24}" value="${id}"></label>
    <button type="button" id="create">new map</button>
    <p class="note">Keep the same ID to share counts or update a widget. Save your code before starting a new map.</p>
    ${opt.kind!=='link'?`<h3>2. Appearance</h3>
    ${globe?`<label>Texture <select name="theme"><option value="earth">Blue Marble</option><option value="blue">Atlantic blue</option><option value="silver">Silver</option></select></label>
    <label>Rotation speed <input type="range" min="-15" max="15" value="3" name="speed"></label>`:''}
    ${(map||opt.kind==='globe')?'<label>Show 1,000 city markers <input type="checkbox" name="sample" checked></label>':''}
    ${opt.kind==='globe'?'<label>Starry sky <input type="checkbox" name="sky" checked></label>':''}
    <label>Background <input type="color" name="bg" value="${opt.bg||'#ffffff'}"></label>
    <label>Transparent <input type="checkbox" name="transparent" ${!opt.bg?'checked':''}></label>
    ${opt.kind!=='button'?'<label>Visitor counter <input type="checkbox" name="counter" '+(opt.counter?'checked':'')+'></label>':''}
    <h3>3. ${globe||map?'Dot Properties':'Chart Properties'}</h3>
    <label>Color <input type="color" name="color" value="${opt.color}"></label>
    ${(map||opt.kind==='globe')?`<label>Dot size <input id="mapDots" name="dot" type="range" min="1" max="10" value="3"><output id="mapSize" for="mapDots">3 px</output></label>
    <label>Recent location labels <input name="labels" type="checkbox" ${opt.labels?'checked':''}></label>`:''}`:''}
    ${archiveFields(globe,opt.kind)}
    </form><div><h3>Preview</h3><div id="preview"></div><p class="note"><span id="previewMode">Design preview</span> · <a id="mystats">Open your live statistics</a></p></div></div>
    <h2>Copy the Code to Your Site</h2>${embed(false)}`;
    const form=$('form'),f=form.elements;
    let preview;
    function sync(){
      if(f.sizeMode)f.width.disabled=f.sizeMode.value!=='custom';
      if(!form.checkValidity()){$('#code').value='';$('#copy').disabled=true;return}
      $('#copy').disabled=false;
      setId(f.key.value);
      opt.responsive=f.sizeMode?.value==='auto';
      if(f.sizeMode){
        f.width.disabled=f.sizeMode.value!=='custom';
        if(/^\d+$/.test(f.sizeMode.value))f.width.value=f.sizeMode.value;
      }
      opt.width=Number(f.width.value);
      for(const k of ['label','font','halo','recent'])if(f[k])opt[k]=f[k].value;
      for(const k of ['zoom','tilt','brightness','intensity','blur','radius','pulse'])if(f[k])opt[k]=Number(f[k].value);
      for(const k of ['land','sea'])opt[k]=f.custom?.checked?f[k].value:null;
      for(const key of ['speed','dot'])if(f[key])opt[key]=Number(f[key].value);
      if(f.dot)$('#mapSize').textContent=opt.dot+' px';
      for(const key of ['color','theme'])if(f[key])opt[key]=f[key].value;
      for(const key of ['labels','counter'])if(f[key])opt[key]=f[key].checked;
      opt.sample=f.sample?.checked!==false;
      opt.space=f.sky?.checked!==false;
      opt.bg=f.transparent&&!f.transparent.checked?f.bg.value:'';
      $('#preview').style.width=opt.responsive?'100%':opt.width+'px';
      $('#mystats').href=path(id);
      preview?.destroy?.();preview=RM.mount($('#preview'),opt,opt.sample?RM.demo:RM.empty());
      $('#previewMode').textContent=f.sample?(opt.sample?'1,000 city markers · excluded from live totals':'Live only · empty preview'):'Design preview';
      snippet(opt);
    }
    form.oninput=e=>{
      if(e.target===f.dot&&preview?.setDotSize&&form.checkValidity()){
        opt.dot=Number(f.dot.value);$('#mapSize').textContent=opt.dot+' px';preview.setDotSize(opt.dot);snippet(opt);return;
      }
      if(e.target===f.sea||e.target===f.land)f.custom.checked=true;if(e.target===f.bg)f.transparent.checked=false;sync()};
    form.onsubmit=e=>e.preventDefault();
    $('#create').onclick=async()=>{
      if(file)return;
      try{
        member=(await account('create')).user;
        f.key.value=member.ids.at(-1);sync();
      }catch(e){$('#install').textContent=e.message}
    };
    $('#create').hidden=file;
    if(signed&&!file){
      const mine=document.createElement('a');mine.href='/account.html';mine.textContent='My saved maps';$('#create').after(' · ',mine);
    }
    sync();copyReady();
  }else if(page==='stats'){
    const key=/^([a-f0-9]{24}|home|demo)$/.test(q.get('i'))?q.get('i'):'home';
    headline('Live Statistics','<span id="count" aria-live="polite">Loading…</span>');
    main.innerHTML='<div class="stats"><div><div id="world"></div><div id="graph"></div></div><div><h2>Visitor locations</h2><p id="status"></p><table><thead><tr><th>City</th><th>Country</th><th>Visits</th></tr></thead><tbody></tbody></table></div></div>';
    const globe=RM.mount($('#world'),{stats:path(key)},RM.empty()),chart=RM.mount($('#graph'),{kind:'chart',stats:path(key)},RM.empty());
    const extra=document.createElement('div'),ranking=document.createElement('p'),filter=document.createElement('select');
    filter.setAttribute('aria-label','Filter by country');
    const panel=$('table').parentElement;panel.insertBefore(ranking,$('table'));if(build.stage>=5)panel.insertBefore(filter,$('table'));
    main.append(extra);
    RM.subscribe(key,false,data=>{
      globe.update(data);chart.update(data);
      $('#count').textContent=data.offline?'Storage unavailable':data.total.toLocaleString()+' visits'+(data.sample?' · demonstration':data.temporary?' · temporary':'');
      $('#status').textContent=data.sample?'Example locations':data.offline?'Connect visitor storage to see live data.':data.stale?'Reconnecting · showing the last known counts':(data.places.length?'Most recent locations first':'No located visits yet')+' · Updated '+new Date(data.receivedAt).toLocaleTimeString()+' · refreshes about every 5 seconds';
      if(build.approved)runInsight(extra,build.approved.code,data);
      const totals={};for(const p of data.places)totals[p.country]=(totals[p.country]||0)+p.count;
      const codes=Object.keys(totals).filter(Boolean).sort((a,b)=>totals[b]-totals[a]);
      if(build.stage>=1&&codes.length)ranking.textContent='Leading countries by displayed visits: '+codes.slice(0,5).map(c=>c+' ('+totals[c]+')').join(', ');
      const old=filter.value;filter.replaceChildren(new Option('All countries',''),...codes.map(c=>new Option(c,c)));if(codes.includes(old))filter.value=old;
      function draw(){
      $('.stats tbody').replaceChildren();
      for(const p of data.places){
        if(filter.value&&filter.value!==p.country)continue;
        const row=$('.stats tbody').insertRow();
        for(const item of [p.city,p.country,p.count])row.insertCell().textContent=item;
      }}filter.onchange=draw;draw();
    });
  }else if(page==='faq'){
    headline('Frequently Asked Questions / Help');
    main.innerHTML=[
      ['Where should I paste the code?','Open Get a Widget, choose a design and copy the script into your page body. In Blogger, use an HTML/JavaScript gadget. In WordPress, use a Custom HTML block on a site that permits scripts.'],
      ['How do I rotate or zoom the globe?','Drag horizontally or vertically. Double-click to zoom in or out. Use the pause button to stop rotation or resume it.'],
      ['How are visits counted?','Each widget load counts once. Reloading a page creates another visit. Polling an open map does not add visits. The chart groups loads into the current UTC hour and the 23 previous hours.'],
      ['How do I keep my visitors when changing widgets?','Enter the 24-character ID after i= in your existing script into Widget ID. Use the same ID across widgets to share statistics.'],
      ['Why is my map empty?','Check that scripts and iframes are allowed, your snippet uses the production URL, and visitor storage is connected. A visit without location information still increases the counter.'],
      ['Why is a city different from my actual location?','Locations are estimates from the network. A mobile carrier, VPN or internet provider can place you in a different city.'],
      ['Can I embed a map without JavaScript?','The interactive globe requires JavaScript. You can also link directly to the public statistics page from the preview.']
    ].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('');
  }else if(page==='news'){
    headline('News','Last rebuild<br>'+stamp);
    main.innerHTML='<h2>Visitor report</h2><div id="history"></div><h2>Widget updates</h2><p>The gallery includes nine widget options. Each map has its own statistics page and can share a counter with other widgets.</p>';
    for(const line of build.notes){const p=document.createElement('p');p.textContent=line;$('#history').append(p)}
    if(build.tracking){const chart=document.createElement('div');$('#history').append(chart);const graph=RM.mount(chart,{kind:'chart',stats:path('home')},{...RM.empty(),hours:build.hours,total:build.total});RM.subscribe('home',false,graph.update)}
  }else if(page==='colorpicker'){
    headline('Color Picker');main.innerHTML='<label>Choose a color <input type="color" id="picker" value="#fa181b"></label><p>HTML color code <output>#fa181b</output></p>';
    $('#picker').oninput=e=>$('output').textContent=e.target.value;
  }else if(page==='ip'){
    headline('My IP Address');main.textContent='Checking your network address…';
    fetch('/api/ip').then(r=>r.json()).then(d=>main.textContent=d.ip||'Address unavailable').catch(()=>main.textContent='Available on the deployed site.');
  }else{
    headline(about[page]||legal[page]);
    const credit=`<h2>About this project</h2><p>This independent reconstruction follows the <a href="https://web.archive.org/web/20241002032830/https://www.revolvermaps.com/">October 2024 archive</a> of RevolverMaps. The original design and wordmark are credited to Karma Implementor. Recreated by Michael Karina. © 2026 Michael Karina for the reconstruction and original additions. This preview uses temporary storage and is unaffiliated with the original operator.</p><p>Earth texture from <a href="https://svs.gsfc.nasa.gov/2915/">NASA Blue Marble</a>. Country flags from <a href="https://github.com/lipis/flag-icons">flag-icons</a>.</p>`;
    main.innerHTML=({info:credit,imprint:credit,terms:'<h2>Using the widgets</h2><p>Install widgets only on sites you manage. Explain location statistics to your visitors and obtain any required consent before loading the widget. Statistics are public estimates and may include automated traffic.</p>',privacy:'<h2>Visitor data</h2><p>Vercel processes requests and supplies approximate network locations. The map stores aggregate counts by city, region and country with rounded coordinates. The latest 1,000 locations per map are public. In preview, counts reset after 12 inactive hours or whenever the server recycles. With persistent storage, inactive maps expire after 365 days. The operator can see aggregate widget loads by embedding hostname. The counter does not retain IP addresses, full referring URLs or persistent user identifiers. A random identifier for each load expires after three minutes to prevent duplicate retries. The IP tool returns your address only on request.</p><p>A login cookie keeps account holders signed in for up to eight hours. Accounts store usernames, email addresses, salted password hashes and associated widget IDs. The preview stores trial accounts in private storage, uses an encrypted cookie to recover sessions and holds visit counts in temporary server memory. Embedded maps do not use tracking cookies. The homepage globe uses preset cities and does not record your location. Embedded widgets count actual loads separately from illustrative city markers.</p>'})[page];
    if(build.contact){const a=document.createElement('a');a.href='mailto:'+build.contact;a.textContent='Contact the operator';main.append(a)}
  }
  applyArchive(page,main,widgets);
})();
