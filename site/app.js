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
    setupcard:['Stats Card','Stats Card','card',300,'Show total visits, this hour and the last 24 hours in a compact dashboard.'],
    setupcounter:['Visit Counter','Visit Counter','counter',280,'Add a single glowing visit count to your blog, sidebar or footer.'],
    setupflags:['Flag Counter','Flag Counter','flags',300,'Rank the top countries in your recorded locations with flags and visit counts.'],
    setup24:['24h Chart','24 Hours Chart','chart',320,'A bar chart showing visits by hour.']
  };
  const about={home:'Home',news:'News',info:'Info / Contact'};
  const gallery={gallery:'Overview',...Object.fromEntries(Object.entries(widgets).map(([k,v])=>[k,v[0]]))};
  const legal={terms:'Terms of Service',privacy:'Privacy Policy',imprint:'Imprint'};
  const other={styles:'Globe styles',install:'Installation',pricing:'Pricing',faq:'FAQ / Help',stats:'Live Statistics',colorpicker:'Color Picker',ip:'My IP Address'};
  const target=q.get('target')||document.body.dataset.page;
  const page=Object.hasOwn({...about,...gallery,...legal,...other},target)?target:'home';
  const active=Object.hasOwn(gallery,page)?'gallery':Object.hasOwn(about,page)?'home':page;
  function nav(entries,selected){
    return Object.entries(entries).map(([k,v])=>`<a href="?target=${k}" ${k===selected?'class="active" aria-current="page"':''}>${v}</a>`).join('');
  }
  $('#main').innerHTML=nav({home:'About',gallery:'Widgets',styles:'Styles',install:'Install',pricing:'Pricing',faq:'Help'},active);
  if(page==='home'){
    document.body.classList.add('home');
    const header=document.querySelector('header .wrap');
    $('#main').innerHTML=[
      ['?target=home','Home','M3 13 12 3l9 10-3 1v6h-4v-5h-4v5H6v-6z'],
      ['?target=gallery','Widgets','M12 2 2 7l10 5 10-5z M2 12l10 5 10-5M2 17l10 5 10-5'],
      ['#pricing','Pricing','M2 10l10 11 10-11 M2 10l5-7h10l5 7H2m6 0 4-7 4 7-4 10z'],
      ['?target=news','News','M3 10 18 4v15L3 14zM6 15l2 6h4l-2-5M21 9v5'],
      ['?target=faq','Help','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 8l-2 6-6 2 2-6z'],
      ['?target=info','Contact','M2 10 22 2l-8 20-4-8zm8 4L22 2']
    ].map(([url,name,d])=>`<a href="${url}"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>${name}</a>`).join('');
    const selectTab=()=>{
      for(const tab of $('#main').children){
        const selected=tab.getAttribute('href')===(location.hash==='#pricing'?'#pricing':tab.getAttribute('href')==='/'?'/':'?target=home');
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
    document.title=build.pages?.[page]?.[1]?build.pages[page][1]+' | RevolverMaps':title+' | '+serviceName;
  };
  const main=$('main');
  const setup=Object.hasOwn(widgets,page);
  let member=null,sessionError=false;
  const profile=document.createElement('a');
  profile.href=(file?build.publicOrigin||'https://revolvermaps-live-mk.vercel.app':'')+'/account.html';
  profile.className='profileLink accountBadge';
  profile.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1c0-4 3-6 8-6s8 2 8 6v1"/></svg><span>My account</span>';
  profile.setAttribute('aria-label','My account · Sign in or create an account');
  profile.title='Sign in or create an account';
  document.querySelector('header .wrap').append(profile);
  if(!file){
    const needsSession=setup||['home','gallery','pricing','install','styles'].includes(page);
    const getSession=async()=>{
      try{return await account('status')}
      catch{
        await new Promise(resolve=>setTimeout(resolve,450));
        return account('status');
      }
    };
    const check=async()=>{
      try{
        const data=await getSession();
        member=data.user;billingMode=data.cardCheckout;kenyaMode=data.kenya;hostedKenya=data.hostedMpesa;
        if(member){
          profile.classList.add('connected');profile.title='Open dashboard · '+member.name;
          profile.setAttribute('aria-label',profile.title);profile.querySelector('span').textContent='Dashboard';
        }else profile.querySelector('span').textContent='Sign in';
      }catch{
        sessionError=true;
        profile.title='Check your account';
        profile.setAttribute('aria-label',profile.title);
      }
    };
    if(needsSession)await check();else check();
    // Recheck the server after tab changes. Never store account data in the browser.
    let checking=false,queued=false;
    const recheck=async()=>{
      if(checking){queued=true;return}
      checking=true;
      try{
        const {user}=await account('status');
        if(sessionError||user?.name!==member?.name||user?.plan!==member?.plan||user?.active!==member?.active)location.reload();
      }catch{}finally{checking=false;if(queued){queued=false;recheck()}}
    };
    window.addEventListener('pageshow',e=>{if(e.persisted)recheck()});
    window.addEventListener('storage',e=>{if(e.key==='rm-session-change')recheck()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&needsSession)recheck()});
  }
  main.replaceChildren();
  const locked=setup&&member?.plan==='Starter'&&!['setupgl','setup','setupcard','setupcounter','setupflags'].includes(page);
  const signed=file||!!member?.active&&!locked;
  const returnTo=new URLSearchParams({next:page});
  if(/^[a-f0-9]{24}$/.test(q.get('i')))returnTo.set('i',q.get('i'));
  const signIn=sessionError?'<button type="button" id="retrySession">Retry account check</button>':locked?'<a class="button" href="/pricing.html">See Pro plans</a>':member&&!member.active?'<a href="/account.html">Maps paused · See plans</a>':'<a class="button" href="/account.html?'+returnTo+'">Sign in or create an account</a>';
  let id=file?Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join(''):member?.ids.at(-1);
  if(member?.ids.includes(q.get('i')))id=q.get('i');
  function setId(next){if(file||member?.ids.includes(next))id=next}
  const embed=more=>`<div class="embed"><div><label for="code">Install on your site</label><br>
    <select id="format" aria-label="Embed format"><option value="script">JavaScript · HTML block</option><option value="frame">Iframe · HTML block</option><option value="link">Link · URL embed block</option></select> <a target="_blank" rel="noopener" id="openMap">Preview ↗</a>
    <textarea id="code" readonly spellcheck="false"></textarea>
    <span class="note">By copying the code you agree to the <a href="?target=terms">Terms of Service</a>.</span>
    <button id="copy">copy to clipboard</button></div>
    ${more?'<div>Or:<br><a class="button" href="?target=setupgl">see more options</a></div>':''}</div>
    <p class="note" id="install" role="status"></p>`;
  function snippet(o){
    const params=new URLSearchParams({i:id,design:page==='home'?'setupgl':page,m:'7',c:o.color.slice(1),kind:o.kind,s:o.width,rs:o.speed,dot:o.dot,
      labels:+o.labels,counter:+o.counter,theme:o.theme});
    if(o.responsive)params.set('s','0');
    if(o.sample===false)params.set('sample','0');
    if(o.space===false)params.set('sky','0');
    for(const k of ['label','font','zoom','tilt','brightness','intensity','halo','blur','land','sea','recent','radius','pulse'])if(o[k]!=null)params.set(k,String(o[k]));
    if(!o.bg&&['card','counter','flags'].includes(o.kind))params.set('transparent','1');
    if(o.bg)params.set('bg',o.bg.slice(1));
    $('#code').value=`<script type="text/javascript" referrerpolicy="origin" src="${file?'https://revolvermaps-live-mk.vercel.app':location.origin}/widget.js?${params.toString().replaceAll('&','&amp;')}" async="async"></script>`;
    const script=$('#code').value;
    const url=(file?'https://revolvermaps-live-mk.vercel.app':location.origin)+'/widget.html?'+params;
    const css='display:block;border:0;margin:auto;max-width:100%;width:'+(o.responsive?'100%':o.width+'px')+';'+(o.kind==='link'?'height:30px':o.kind==='counter'?'height:100px':['card','flags'].includes(o.kind)?'height:240px':'aspect-ratio:'+(['map','chart'].includes(o.kind)?'2':'1')+';height:auto');
    const frame=`<iframe title="RevolverMaps visitor statistics" referrerpolicy="origin" style="${css}" src="${url.replaceAll('&','&amp;')}"></iframe>`;
    $('#openMap').href=url;
    const format=$('#format');
    const instructions={
      script:'Paste the script into a custom HTML block where the widget should appear. If your editor removes scripts, choose Iframe or Link.',
      frame:'Paste the iframe into a custom HTML block where the widget should appear. If your editor blocks frames, try Link in a URL embed block.',
      link:'Paste this URL into a URL embed block. A regular hyperlink opens the map separately and only counts a visit when the map loads.'
    };
    format.setAttribute('aria-describedby','install');
    format.onchange=()=>{
      $('#code').value=({script,frame,link:url})[format.value];
      $('#install').textContent=file?'Offline preview. Copy the working code from your deployed site.':instructions[format.value];
    };
    format.onchange();
  }
  function copyReady(){
    $('#code').onclick=e=>e.target.select();
    $('#copy').onclick=async()=>{
      const btn=$('#copy'),code=$('#code');code.focus();code.select();
      let copied;
      try{await navigator.clipboard.writeText(code.value);copied=true}catch{copied=document.execCommand('copy')}
      if(copied&&member)inviteReview(btn,member);
      btn.textContent=copied?'Copied!':'Select and copy the code';
      setTimeout(()=>btn.textContent='copy to clipboard',2500);
    };
  }

  function palette(host,map,change,initial='earth'){
    const tones=['#58a7ed','#1965ae','#ced8e8','#526fba','#485162','#f074bf','#ffbe62','#51edde','#71d794','#e54b40'];
    Object.entries(RM.textures).forEach(([key,title],i)=>{
      const button=document.createElement('button');
      button.style.setProperty('--tone',tones[i]);button.textContent=title;
      button.setAttribute('aria-pressed',String(key===initial));
      button.onclick=()=>{
        for(const control of host.children)control.setAttribute('aria-pressed',String(button===control));
        map.appearance(key);change?.(key);
      };
      host.append(button);
    });

  }
  function installation(host,key){
    const [title,,kind,width]=widgets[key];
    const audience={
      setupgl:'For a responsive blog or homepage. Choose Responsive to fill the column or set a fixed width.',
      setup:'For fixed layouts. Start with a dark blue background and set the exact width.',
      setupmini:'For narrow, dark sidebars. Start at 160 px and hide labels if space is tight.',
      setupminigl:'For small sidebars. Start at 180 px and adjust the zoom or rotation.',
      setup2d:'For compact layouts where a count matters. Leave the counter on and give the map twice as much width as height.',
      setupplain:'For a worldwide overview without rotation. Choose a wide column so city labels have room.',
      setupbutton:'For a small shortcut to statistics. Set the width, globe texture, rotation, background and dot color.',
      setuplink:'For text-first pages. Choose a width that fits the visit count. The text opens statistics. There are no texture settings.',
      setupcard:'For a compact traffic overview. The bars cover 24 hourly buckets in UTC, including the current hour. Peak hour shows the busiest bucket’s visit count.',
      setupcounter:'For a small footer or sidebar. Each widget load, including a refresh, adds one visit. This is not a unique visitor count.',
      setupflags:'For an international audience. Up to ten countries appear, ranked by visits in the retained locations. Visits without location information still count towards the total.',
      setup24:'For spotting busy hours. Set the bar color, background, width and counter. Bars use UTC, covering this hour and the previous 23.'
    };
    const config=kind==='globe'?'Choose a texture, speed and dot size. Adjust labels, tilt, light, pulse and colors in the settings. Turn off Starry sky to see your own background.':kind==='map'?'Adjust marker size, pulse, labels, background and counter.':['counter','card','flags'].includes(kind)?'Set width, background and accent color. Use a dark background for light text. Select the widget to open its statistics.':'';
    const area=document.createElement('section');area.className='manual';
    area.innerHTML=`<h2>${title} installation</h2><p>${audience[key]} ${config}</p>
      <ol><li>${setup&&signed?'Check your widget ID above. To switch maps, open <a href="/account.html">My saved maps</a> and choose <b>Customize</b>.':member?'Choose a map in <a href="/account.html">your dashboard</a> and select <b>Customize</b>.':'Open your account and choose <b>Customize</b> beside a map.'}</li><li>Adjust the preview. ${['globe','map'].includes(kind)?'Turn off preset cities to see visitor locations alone. ':''}Select a format below the preview, then copy it.</li><li>Paste it into the appropriate block, publish and open the page. Check Statistics from your account. Use just one counting widget per page for one count per load.</li></ol>
      <details><summary>Try a working example with preset data</summary><p>These examples use the demo ID and count no visits. Copy your personal code from the configurator for real traffic.</p></details>
      <p><b>Nothing appears?</b> Open the link directly, enable JavaScript and check the editor saved your code. Allow frames from this domain. If scripts are stripped, try the iframe. ${kind==='link'?'Give the frame at least 30 px of height.':'Check the block height and canvas support.'}</p>
      <a href="?target=${key}">Configure ${title} →</a> · <a href="?target=faq">Troubleshooting</a>`;
    const origin=file?'https://revolvermaps-live-mk.vercel.app':location.origin;
    const args='?i=demo&kind='+kind+'&s='+width;
    const link=origin+'/widget.html'+args;
    for(const [name,hint,code] of [
      ['JavaScript','Paste in a Custom HTML block that accepts scripts. It creates and sizes a frame.',`<script async src="${origin}/widget.js${args.replaceAll('&','&amp;')}"><\/script>`],
      ['Iframe','Use an HTML block that allows frames. The widget runs inside it.',`<iframe title="Visitor ${kind}" width="${width}" height="${kind==='link'?30:kind==='counter'?100:['card','flags'].includes(kind)?240:['chart','map'].includes(kind)?width/2:width}" style="max-width:100%;border:0" src="${link.replaceAll('&','&amp;')}"></iframe>`],
      ['Link','Use a URL block that supports external frames. A normal link opens a separate page.',link]
    ]){
      const el=document.createElement('div');el.innerHTML=`<h3>${name}</h3><p>${hint}</p><textarea readonly aria-label="${name} example"></textarea><button>Copy ${name}</button>`;
      const codeBox=el.querySelector('textarea');codeBox.value=code;
      el.lastChild.onclick=async()=>{try{await navigator.clipboard.writeText(code);el.lastChild.textContent='Copied ✓'}catch{codeBox.select();el.lastChild.textContent='Select and copy'}};
      area.querySelector('details').append(el);
    }
    host.append(area);
  }

  function tour(host,start=0){
    const lessons=[
      ['Customize','Design your globe','Open Appearance, choose a texture and change the marker color. The preview updates as you work.','setupgl'],
      ['Copy link','Share a widget URL','Set the size, choose Link, then copy the URL into an editor that supports embedded links.','install'],
      ['Iframe','Install a frame','Copy the iframe, paste it into the HTML editor and save. Check the published page.','install'],
      ['HTML block','Add a Custom HTML block','Copy the JavaScript snippet. Add a Custom HTML block, paste, then publish.','install'],
      ['Textures','Explore globe styles','Switch textures while keeping your cities and labels in place.','styles'],
      ['Statistics','Read your map','Open Statistics to see recent cities and visits by hour. This example uses preset cities.','stats&i=demo'],
      ['Devices','Fit a responsive layout','Choose Responsive. The globe follows the width of its container on desktop, tablet and phone.','setupgl'],
      ['Markers','Make visits stand out','Increase the dot size and pick a color that contrasts with the ocean.','colorpicker']
    ];
    const section=document.createElement('section');section.className='studio';
    section.innerHTML=`<span class="kicker">Product tour</span><h2>See How It Works</h2>
      <div class="chapters">${lessons.map(([tab])=>`<button>${tab}</button>`).join('')}</div>
      <div class="theater"><div class="lesson"><small></small><h3></h3><p></p><a></a>
      <div class="playback"><button class="quiet"></button> <button class="quiet">Next step →</button></div></div>
      <div class="stage" aria-hidden="true" inert><div class="browser"><div class="chrome"><i></i><i></i><i></i><span></span></div><div class="desk"></div>
      <svg class="cursor" viewBox="0 0 30 34"><path fill="#0b2852" stroke="white" stroke-width="2" d="M2 2L25 17L15 19L21 30L15 33L10 21L3 28Z"/></svg></div></div></div>`;
    host.append(section);
    const find=s=>section.querySelector(s),desk=find('.desk'),pointer=find('.cursor'),browser=find('.browser');
    const pause=find('.playback button'),buttons=[...section.querySelectorAll('.chapters button')];
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let playing=!reduced.matches,visible=false,index=start,step=-1,elapsed=0,timer,globe,steps,draw,prepared=false;
    const url=(file?'https://revolvermaps-live-mk.vercel.app':location.origin)+'/widget.html?i=demo&kind=globe&s=320';
    const code=html=>html?`<script async src="${url.replace('.html','.js')}"><\/script>`:`<iframe title="Visitor map" width="320" height="320" src="${url}"></iframe>`;
    function prepare(){
      prepared=true;globe?.destroy();step=-1;elapsed=0;
      const stats=index===5,device=index===6,editor=index===2||index===3,html=index===3,styles=index===4;
      const labels=[
        ['Appearance','Blue Marble','Aqua','Marker color','Amber'],
        ['Globe','320 px','Link','Copy link'],
        ['Iframe','Copy code','HTML editor','Paste','Save'],
        ['JavaScript','Copy code','+ Custom HTML','Paste','Publish'],
        Object.values(RM.textures),
        ['Statistics','All countries','Last 24 hours','Recent cities'],
        ['Responsive','Desktop','Tablet','Mobile'],
        ['Dot size','3 px','6 px','9 px','Marker color']
      ][index];
      const keys=Object.keys(RM.textures);
      steps=[[0,1,2,3,4,1],[0,1,2,3,3,0],[0,1,2,3,4,4,0],[0,1,2,3,4,4,0],keys.map((_,i)=>i).concat(0),[0,1,2,3,1,0],[0,1,2,3,2,1,0],[0,1,2,3,4,1]][index];
      if(steps.at(-1)===0)steps.pop();
      desk.className='desk'+(styles?' textures':'');
      desk.innerHTML=`<div class="tray">${labels.map(label=>`<b>${label}</b>`).join('')}</div>
      <div class="viewport"><div class="orb"></div><div class="paste"><code></code><strong></strong></div><div class="readout"></div></div>`;
      const chips=[...desk.querySelectorAll('b')],pane=find('.viewport'),paste=find('.paste'),info=find('.readout');
      const examples=RM.demo.places.slice(0,24);
      globe=RM.mount(find('.orb'),{counter:false,space:!stats,static:true,kind:stats?'chart':'globe',zoom:103,labels:false,color:stats?'#186ada':'#ff2626'},
        stats?RM.demo:{...RM.demo,places:examples});
      if(stats){
        pane.classList.add('report');
        for(const p of examples.slice(0,5)){
          const line=document.createElement('div');line.textContent=p.country+'   ·   '+p.city;info.append(line);
        }
      }
      draw=n=>{
        const k=steps[n],last=n===steps.length-1,base=last||!n;
        const target=chips[k];chips.forEach((el,j)=>el.classList.toggle('selected',j===k));
        const theme=styles?keys[k]:index===0&&k>=2?(k===4?'amber':'aqua'):'earth';
        const dot=index===7?[3,3,6,9,9][k]:3;
        const color=(index===0&&k===3||index===7&&k===4)?'#ffd451':'#ff2626';
        globe.appearance(theme,dot,stats?'#186ada':color);
        desk.style.setProperty('--marker',color);
        find('.chrome span').textContent=stats?'Example statistics · UTC':editor&&k>=2?(k===4?'Published page':'Website editor'):device?labels[k]:'RevolverMaps · '+lessons[index][0];
        pane.style.width=device?['64%','64%','46%','29%'][k]:'64%';
        paste.classList.toggle('show',editor?k<4:index===1&&k>=2);
        find('.paste code').textContent=editor?(k===2?'Paste HTML here…':code(html)):url;
        find('.paste strong').textContent=editor?['Embed code','Copied ✓','New block','Code added',''][k]:k===3?'Link copied ✓':'Widget URL';
        if(editor)chips[1].textContent=k===1?'Copied ✓':'Copy code';
        if(index===1)chips[3].textContent=k===3?'Copied ✓':'Copy link';
        if(stats)pane.dataset.view=k;
        desk.dataset.step=n;
        const a=target.getBoundingClientRect(),b=browser.getBoundingClientRect();
        pointer.style.left=((a.left-b.left+a.width*.72)*100/b.width)+'%';pointer.style.top=((a.top-b.top+a.height*.55)*100/b.height)+'%';
        if(!reduced.matches){
          pointer.animate?.([{transform:'scale(1)'},{transform:'scale(.68)'},{transform:'scale(1)'}],{duration:275,delay:440});
          target.animate?.([{transform:'scale(1)'},{transform:'scale(.94)'},{transform:'scale(1)'}],{duration:300,delay:440});
        }
        browser.classList.toggle('focus',!base&&k>1);
      };
      draw(step=0);
    }
    let lastTime=0;
    function tick(now){
      if(!playing||!visible)return;
      if(lastTime)elapsed+=Math.min(80,now-lastTime);
      lastTime=now;
      const next=Math.floor(elapsed/1460)%steps.length;
      if(next!==step)draw(step=next);
      timer=requestAnimationFrame(tick);
    }
    function sync(){
      cancelAnimationFrame(timer);lastTime=0;
      pause.textContent=playing?'Ⅱ  Pause':'▶  Play';
      if(visible&&!prepared)prepare();
      if(visible&&playing)timer=requestAnimationFrame(tick);
    }
    function select(i){
      index=i;prepared=false;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      const [,title,text,route]=lessons[i];
      find('.lesson small').textContent='0'+(i+1)+'   /   08';
      find('.lesson h3').textContent=title;find('.lesson p').textContent=text;
      find('.lesson a').textContent=['Open settings','Read the guide','Read the guide','Read the guide','Explore textures','Explore example','Open settings','Try color picker'][i]+' →';
      find('.lesson a').href='?target='+route;
      sync();
    }
    buttons.forEach((b,i)=>b.onclick=()=>select(i));
    pause.onclick=()=>{playing=!playing;sync()};
    pause.nextElementSibling.onclick=()=>{playing=false;visible=true;sync();draw(step=(step+1)%steps.length);elapsed=step*1460};
    reduced.addEventListener?.('change',()=>{playing=!reduced.matches;sync()});
    select(start);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(section);
  }
  function preset(k){
    const [,name,kind,width]=widgets[k],classic=name.includes('Classic');
    if(['card','counter','flags'].includes(kind))return {kind,width,color:'#56f0ac',bg:'#101830',speed:0,dot:3,theme:'earth',labels:false,counter:true};
    return {kind,width,responsive:feature('size')&&k==='setupgl',color:'#fa181b',speed:3,dot:3,labels:true,counter:kind!=='globe',theme:'earth',bg:classic?'#002442':''};
  }


  function showcase(all=false){
    const keys=['setupgl','setupcard','setupcounter','setupflags'];
    if(all)keys.push(...Object.keys(widgets).filter(k=>!keys.includes(k)));
    const tags={globe:'10 globe styles',counter:'Compact display',flags:'Top 10 countries',card:'24-hour overview',map:'World view',button:'Miniature',link:'Text only',chart:'Hourly activity'};
    return `<section class="widgetShelf${all?' fullGallery':''}">${all?'':'<h2>Four ways to show <span>your visitors.</span></h2><p>Hover over a widget or tap Preview to see it in action.</p>'}
      <div class="widgetGrid">${keys.map(k=>{
        const [name,,kind,width,desc]=widgets[k];
        return `<article><div class="displayCase is-${kind}"><div data-preset="${k}" style="width:${Math.min(width,kind==='globe'?244:360)}px"></div><button type="button" class="previewBadge" aria-label="Preview ${name}" aria-pressed="false">Preview</button></div>
        <b>${tags[kind]}</b><h3>${k==='setupgl'?'3D Visitor Globe':name}</h3><p>${desc}</p>
        <a class="button" href="?target=${k}">Set up ${name.toLowerCase()} <span aria-hidden="true">→</span></a></article>`;
      }).join('')}</div>${all?'':'<a href="?target=gallery">Explore all 12 widget designs →</a>'}</section>`;
  }
  function startPreviews(){
    // Every preview uses a private copy. No subscriptions or visit requests.
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const mounted=new Map();
    let active;
    const mount=el=>{
      const k=el.dataset.preset,opt=preset(k),kind=opt.kind;
      const card=el.closest('article'),stage=el.parentElement,badge=stage.querySelector('.previewBadge');
      const href=!file&&build.pages?.[k]?'/'+build.pages[k][0]+'.html':'?target='+k;
      const motion=['globe','button','map'].includes(kind);
      const original=RM.demo;
      const model=()=>({...original,places:original.places.map(p=>({...p})),hours:[...original.hours]});
      let data=model(),index=0,timer;
      const widget=RM.mount(el,{...opt,static:true,preview:true,speed:18,space:kind==='globe'&&!opt.bg,stats:href},data);
      function advance(){
        const n=++index;
        if(kind==='chart'){
          // Compress an hour into one step so the full day scrolls by.
          const next=Math.max(1,Math.round(original.total/24*(1+.56*Math.sin(n*1.27)+.26*Math.sin(n*.6))));
          data.total+=next-data.hours.shift();
          data.hours.push(next);
        }else{
          data.total++;
          data.hours[23]++;
          if(kind==='flags'&&data.places.length)data.places[(n-1)%Math.min(6,data.places.length)].count++;
        }
        widget.update(data);
      }
      function stop(){
        if(active!==stop)return;
        active=null;clearInterval(timer);
        badge.setAttribute('aria-pressed','false');
        card.classList.remove('previewing');
        if(motion)widget.setPreview(false);
        else{index=0;data=model();widget.update(data)}
      }
      function play(){
        if(active===stop||document.hidden)return;
        active?.();active=stop;
        badge.setAttribute('aria-pressed','true');
        card.classList.add('previewing');
        if(motion)widget.setPreview(true);
        else{advance();timer=setInterval(advance,kind==='counter'?230:kind==='flags'?680:440)}
      }
      mounted.set(el,stop);
      let touch=false;
      card.addEventListener('pointerenter',event=>{
        touch=event.pointerType==='touch';
        if(!touch&&!reduce.matches)play();
      });
      card.addEventListener('pointerleave',event=>{if(event.pointerType!=='touch')stop()});
      card.addEventListener('focusin',event=>{if(!reduce.matches&&event.target.matches(':focus-visible'))play()});
      card.addEventListener('focusout',event=>{if(!card.contains(event.relatedTarget))stop()});
      card.addEventListener('keydown',event=>{if(event.key==='Escape')stop()});
      stage.addEventListener('click',event=>{
        if(!badge.contains(event.target)&&!(touch&&event.detail))return;
        event.preventDefault();
        if(active===stop)stop();else play();
      });
      if(!reduce.matches&&card.matches(':hover')&&matchMedia('(hover:hover)').matches)play();
    };
    const lazy='IntersectionObserver' in window&&new IntersectionObserver(entries=>{
      for(const e of entries){
        if(e.isIntersecting){if(!mounted.has(e.target))mount(e.target)}
        else mounted.get(e.target)?.();
      }
    });
    for(const el of main.querySelectorAll('[data-preset]'))lazy?lazy.observe(el):mount(el);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)active?.()});
    document.addEventListener('pointerdown',event=>{if(!event.target.closest('.widgetGrid .previewing'))active?.()});
    reduce.addEventListener('change',()=>active?.());
  }
  const path=i=>'?target=stats&i='+i;

  if(page==='home'){
    document.querySelector('.hero').hidden=true;
    document.querySelector('.hero h1').remove();
    main.innerHTML=`<section class="skyline">
      <div class="intro"><span class="eyebrow">3D visitor maps</span>
      <h1>See where your<br><span>visitors are.</span></h1>
      <p>Add a 3D visitor map to your website. Watch visits appear as flags, city names and pulsing dots on a rotating globe.</p>
      <div class="actions"><a class="button" href="${signed?'?target=setupgl':member?'/account.html':'/account.html?register'}">${signed?'Customize your globe':member?'My account':'Start free trial'} ↗</a><a href="#tour">See how it works ↓</a></div>
      <small>${signed?'Use your own map ID to start counting.':'7 days free · No credit card required'}</small><a class="saveLink" href="#pricing"><b>Save 20%</b> See three-year plans →</a></div>
      <figure id="globePreview"><button type="button" id="expandGlobe" aria-label="Expand globe" title="Expand globe" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg></button><div id="sample"></div><figcaption><span id="mode">City preview</span><label class="dotControl">Dot size <input id="homeDots" type="range" min="1" max="10" value="3" aria-label="Globe dot size"><output for="homeDots" id="homeSize">3 px</output></label></figcaption></figure>
      <div class="swatches" aria-label="Globe styles"></div>
    </section>
    ${showcase()}
    <div id="tour"></div>
    ${signed?`<details class="installGlobe"><summary>Install this globe on your site</summary><p id="instructions">Preset cities add context. Only real widget loads count. Switch off city markers in settings for a live-only map.</p>${embed(true)}</details>`:''}
    <section id="pricing"></section>
    <section id="reviews" hidden></section>
    <section class="answers"><h2>Common questions</h2>
    <details><summary>What is RevolverMaps?</summary><p>RevolverMaps shows website visits on a rotating 3D globe or a flat world map. This independent edition by Michael Karina also includes a flag counter and visitor stats cards. <a href="?target=gallery">Explore the widgets</a>.</p></details>
    <details><summary>Does this preview show my location?</summary><p>No. The homepage globe uses preset cities. On your site, clear “Show 1,000 city markers” to show only locations from widget loads.</p></details>
    <details><summary>Can I use this with my site builder?</summary><p>Use a Custom HTML block that accepts scripts or iframes. A plain link opens the map separately. <a href="?target=install">See installation examples</a>.</p></details>
    <details><summary>Does a visit mean a new person?</summary><p>Each widget load counts, including reloads. To count once per page load, place one counting widget on the page. <a href="?target=setupcounter">Try the website hit counter</a>.</p></details>
    <details><summary>Will my statistics be saved?</summary><p>${build.tracking?'Inactive maps expire after 365 days.':'Visit totals are temporary and may reset on server restarts or after 12 idle hours.'} The chart covers up to 24 hours. <a href="?target=faq">More answers →</a></p></details></section>`;
    startPreviews();
    renderPlans($('#pricing'),member);
    reviews($('#reviews'),member,file);
    if(!file&&!member?.owner){
      const write=document.createElement('section');write.className='homeWrite';$('#reviews').after(write);
      if(member){
        reviewForm(write);
        account('reviewStatus').then(r=>{if(r.submitted)write.textContent=r.status==='approved'?'Your review is published. Thank you!':'Your review was received. Thank you!'}).catch(()=>{});
      }else write.innerHTML='<a class="writeLink" href="/account.html?next=reviews"><span>★★★★★</span> Write a review →</a>';
    }
    const africanCountries=new Set('AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW'.split(' '));
    const cities=RM.demo.places.filter((p,i)=>i%2===0||africanCountries.has(p.country));
    const initialGlobe='earth';
    const map=RM.mount($('#sample'),{theme:initialGlobe,stats:path('demo'),counter:false,space:true,seamless:true},{...RM.demo,places:cities,total:cities.length});
    $('#sample a').title='Explore example statistics';
    $('#sample a').setAttribute('aria-label','Explore example statistics');

    const expand=$('#expandGlobe'),figure=expand.parentNode;
    const focusGlobe=on=>{
      figure.classList.toggle('expanded',on);
      expand.setAttribute('aria-pressed',String(on));
      expand.setAttribute('aria-label',expand.title=on?'Close expanded globe':'Expand globe');
      expand.querySelector('path').setAttribute('d',on?'M5 5l14 14M19 5 5 19':'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6');
      for(const e of document.querySelectorAll('header,footer,.end,main > :not(.skyline),.intro,.skyline .swatches'))e.inert=on;
      document.body.classList.toggle('focusedGlobe',on);
      expand.focus({preventScroll:true});
      window.dispatchEvent(new Event('resize'));
    };
    expand.onclick=()=>focusGlobe(!figure.classList.contains('expanded'));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&figure.classList.contains('expanded'))focusGlobe(false)});
    const homePreset=preset('setupgl'),dots=$('#homeDots');
    dots.oninput=()=>{
      homePreset.dot=Number(dots.value);
      map.setDotSize(homePreset.dot);$('#homeSize').textContent=dots.value+' px';
      if(signed)snippet(homePreset);
    };
    homePreset.theme=initialGlobe;palette($('.swatches'),map,t=>{homePreset.theme=t;if(signed)snippet(homePreset)},initialGlobe);
    if(signed){snippet(homePreset);copyReady()}
    tour($('#tour'));
  }else if(page==='styles'){

    headline('Globe styles','Try all ten textures on the rotating globe. Every style is included in the trial and all three plans.');
    main.innerHTML='<section class="textureLab"><div></div><div class="swatches"></div></section><p>Choose a texture under Appearance. Custom land and ocean colors override the selected texture. <a href="?target=setupgl">Customize your globe →</a></p>';
    const box=$('.textureLab');
    palette(box.lastChild,RM.mount(box.firstChild,{counter:false,space:true}),null,'earth');
    tour(main,4);
  }else if(page==='install'){
    headline('How to add a visitor map','Choose an installation method your site editor accepts.');
    main.innerHTML='<section class="manual"><h2>Adding a visitor map to a blog</h2><p>In WordPress, add a Custom HTML block to the page or sidebar, then paste your iframe. If your editor strips the embed when you save, use a regular link. Open the published page in a new tab to check it.</p><h3>Replacing an old RevolverMaps embed</h3><p>Remove the old code first. Create a map in this independent edition and install the new snippet. Old map IDs and visit totals do not transfer.</p><p><a href="?target=setupflags">Install a flag counter</a> · <a href="?target=setupcounter">Add a hit counter</a> · <a href="?target=setupcard">Show hourly statistics</a></p></section>';
    installation(main,'setupgl');
    tour(main,2);
  }else if(page==='pricing'){
    headline('Plans and pricing','Choose a map allowance. No card is needed for the trial.');
    main.innerHTML='<section id="pricing"></section>';
    renderPlans($('#pricing'),member);tour(main,1);
  }else if(page==='gallery'){
    headline('Website visitor widgets','Hover over a widget or tap Preview to see it in action with preset data. Choose a design to customize and install it.');
    main.innerHTML=showcase(true);
    startPreviews();
    tour(main,7);
  }else if(setup&&!signed){
    headline(widgets[page][0],widgets[page][4]);
    main.innerHTML='<div class="row"><div style="width:200px"></div><div><h2>Preview with preset data</h2><p>'+(sessionError?'We couldn’t verify your session. Check your connection and try again.':member&&!member.active?'Your plan is paused. Renew it to continue customizing your maps.':locked?'This design is available on Pro and Agency. Starter includes Globe, Classic Globe, Stats Card and both counters.':'Sign in to customize a map and generate a personal widget link.')+'</p>'+signIn+'</div></div>';
    if(sessionError)$('#retrySession').onclick=()=>location.reload();
    RM.mount($('.row').firstChild,{...preset(page),stats:path('demo')});
    installation(main,page);tour(main,widgets[page][2]==='globe'?0:3);
  }else if(Object.hasOwn(widgets,page)){
    const opt=preset(page),globe=opt.kind==='globe'||opt.kind==='button',map=opt.kind==='map',metric=['card','flags','counter'].includes(opt.kind);
    headline('RevolverMaps '+widgets[page][1],widgets[page][4]);
    main.innerHTML=`<div class="setup"><form>
    <h3>1. Widget Settings</h3>
    ${feature('size')&&opt.kind==='globe'?`<label>Size <select name="sizeMode"><option value="auto" ${opt.responsive?'selected':''}>Responsive</option><option value="320">Large · 320px</option><option value="270">Medium · 270px</option><option value="220">Small · 220px</option><option value="custom" ${!opt.responsive?'selected':''}>Custom</option></select></label>`:''}
    <label>Width in pixels <input name="width" type="number" min="${metric?180:40}" max="900" value="${opt.width}"></label>
    <label>Widget ID <input name="key" readonly maxlength="24" pattern="[a-f0-9]{24}" value="${id}"></label>
    <button type="button" id="create">new map</button>
    <p class="note">Keep the same ID to share counts or update a widget. Save your code before starting a new map.</p>
    ${opt.kind!=='link'?`<h3>2. Appearance</h3>
    ${globe?`<label>Texture <select name="theme">${Object.entries(RM.textures).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></label>
    <label>Rotation speed <input type="range" min="-15" max="15" value="3" name="speed"></label>`:''}
    ${(map||opt.kind==='globe')?'<label>Show 1,000 city markers <input type="checkbox" name="sample" checked></label>':''}
    ${opt.kind==='globe'?'<label>Starry sky <input type="checkbox" name="sky" checked></label>':''}
    <label>Background <input type="color" name="bg" value="${opt.bg||'#ffffff'}"></label>
    <label>Transparent <input type="checkbox" name="transparent" ${!opt.bg?'checked':''}></label>
    ${!metric&&opt.kind!=='button'?'<label>Visitor counter <input type="checkbox" name="counter" '+(opt.counter?'checked':'')+'></label>':''}
    <h3>3. ${globe||map?'Dot Properties':metric?'Accent color':'Chart Properties'}</h3>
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
    sync();copyReady();installation(main,page);tour(main,1);
  }else if(page==='stats'){
    const key=/^([a-f0-9]{24}|home|demo)$/.test(q.get('i'))?q.get('i'):'home';
    headline('Live Statistics','<span id="count" aria-live="polite">Loading…</span>');
    main.innerHTML='<div class="stats"><div><div id="world"></div><div id="graph"></div></div><div><h2>Visitor locations</h2><p id="status"></p><table><thead><tr><th>City</th><th>Country</th><th>Visits</th></tr></thead><tbody></tbody></table></div></div>';
    main.insertAdjacentHTML('beforeend','<p>Each load counts, including reloads. The chart groups the last 24 hourly buckets in UTC. Country totals reflect the locations displayed here. VPNs and mobile networks can shift a city, and some visits have no location.</p>');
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
      ['Can I show a visitor map on Facebook, Instagram or YouTube?','Install your visitor map on a website you control. Share the page in a Facebook post, Instagram bio or YouTube description where links are supported. Only visits that load your widget on the linked page appear on your map.'],
      ['How does the referral link work?','In My account, choose Copy referral link. A new customer must register through your link. Only their first verified payment can qualify for commission. Your dashboard shows the current terms and totals.'],
      ['When do I renew?','Check the renewal date in My account. A red notice appears when payment is due. Your widgets pause 72 hours later if the plan remains unpaid. Sign in and renew to resume tracking.'],
      ['Do I pay when I register?','No. Your trial lasts seven days. Select a term and choose Proceed to card to review your total. For M-PESA, wait for an approved KSh total in My account. Paystack payments activate automatically after verification. Direct phone transfers require a statement check. Card checkout is available only when enabled.'],
      ['How do I get a live-only globe?','Turn off Show 1,000 city markers and replace the snippet. Preset cities never add to your visit count.'],
      ['Where should I paste the code?','Open Get a Widget, choose a design and copy the script into your page body. In Blogger, use an HTML/JavaScript gadget. In WordPress, use a Custom HTML block on a site that permits scripts.'],
      ['How do I rotate or zoom the globe?','Drag horizontally or vertically. Double-click to zoom in or out. Use the pause button to stop rotation or resume it.'],
      ['How are visits counted?','Each widget load counts once. Reloading a page creates another visit. Polling an open map does not add visits. The chart groups loads into the current UTC hour and the 23 previous hours.'],
      ['How do I keep my visitors when changing widgets?','Choose Customize beside the original map in My account. Use the same ID across widgets to share statistics.'],
      ['Why is my map empty?','Check that scripts and iframes are allowed, your snippet uses the production URL, and visitor storage is connected. A visit without location information still increases the counter.'],
      ['Why is a city different from my actual location?','Locations are estimates from the network. A mobile carrier, VPN or internet provider can place you in a different city.'],
      ['What if my site removes script tags?','Choose Iframe for a custom HTML block or Link for a URL embed block. Publish the page and check that the map appears. The globe runs JavaScript inside the frame. If your site only allows ordinary links, visitors must open the link to load the map and register a visit.']
    ].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('');
    tour(main,3);
  }else if(page==='news'){
    headline('News','Last rebuild<br>'+stamp);
    main.innerHTML='<h2>Service status</h2><div id="history"></div><h2>Widget updates</h2><p>The gallery includes 12 widget designs. Each map has its own statistics page and can share a counter with other widgets.</p>';
    for(const line of build.notes){const p=document.createElement('p');p.textContent=line;$('#history').append(p)}
    if(build.tracking){const chart=document.createElement('div');$('#history').append(chart);const graph=RM.mount(chart,{kind:'chart',stats:path('home')},{...RM.empty(),hours:build.hours,total:build.total});RM.subscribe('home',false,graph.update)}
  }else if(page==='colorpicker'){
    headline('Color Picker','Choose a dot color or enter a six-digit hex value. Copy it into the color field in your widget settings.');main.innerHTML='<label>Choose a color <input type="color" id="picker" value="#fa181b"></label><p>HTML color code <output>#fa181b</output></p>';
    $('#picker').oninput=e=>$('output').textContent=e.target.value;
  }else if(page==='ip'){
    headline('My IP Address','Your public IP identifies a network connection. A VPN or mobile provider may change it. Keep it private when sharing your screen.');
    main.innerHTML='<button>Show my IP address</button>';
    $('main button').onclick=()=>
    fetch('/api/ip').then(r=>r.json()).then(d=>main.textContent=d.ip||'Address unavailable').catch(()=>main.textContent='Available on the deployed site.');
  }else{
    headline(about[page]||legal[page]);

    const operator=`<h2>Michael Karina</h2><p>Michael Karina owns and operates this independent visitor map service. © 2026 Michael Karina. All rights reserved.</p>
    <h2>Credits</h2><p>Original design and wordmark by Karma Implementor. Earth imagery from <a href="https://svs.gsfc.nasa.gov/2915/">NASA Blue Marble</a>. City coordinates by <a href="https://www.geonames.org/">GeoNames</a> under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Flags from <a href="https://github.com/lipis/flag-icons">flag-icons</a>.</p>`;
    main.innerHTML=({
      info:`<h2>What is a 3D visitor map?</h2><p>A rotating globe places visits in their approximate cities. Use it to show readers where your audience comes from, or switch to a flat map to see every region at once. <a href="?target=gallery">Explore widgets</a>.</p>`+operator,
      imprint:operator,
      terms:`<h2>Publishing a map</h2><p>Install widgets only on sites you manage. Explain location statistics to your visitors and obtain any necessary consent before loading the widget. Map IDs and aggregate statistics are public. Don’t use the service to identify people or submit automated visits.</p>
      <h2>Access and billing</h2><p>The seven-day trial starts at registration. Your dashboard shows a renewal warning when your term ends. After three more days without payment, maps and visit tracking pause. You can sign in and renew to resume service. Where enabled, card and M-PESA purchases are one-time payments for the displayed term. Your chosen plan starts on verification. Its term extends from the later of today or your current expiry date. There is no automatic renewal. Contact us with your reference for billing help. Access and temporary statistics may be interrupted. Keep a copy of your embed code.</p>
      <h2>Reviews</h2><p>Post only your own experience. By submitting you allow publication after moderation. Leave out personal information and promotional links. You choose whether to display your username.</p>`,
      privacy:`<h2>Profile and support</h2><p>Signup stores your personal or company name and email. Website details are optional. Only when you opt in do we save your signup IP for support. This is separate from visitor statistics. The administrator can download your account, network details and private support conversations. Use dashboard feedback to request access, correction or deletion. These records are kept until removed. If enabled, Cloudflare Turnstile checks sign-in and registration requests.</p><h2>What a visit records</h2><p>Vercel handles network requests and provides approximate location information. Maps display up to 1,000 recent locations, including rounded coordinates, city, region and country. People with the map ID can see these statistics. Operators can see counts by embedding hostname. The counter does not save IP addresses or full referral URLs. A random load ID prevents duplicate retries for three minutes.</p>
      <p>The homepage globe uses preset locations. Embedded widgets count loads separately and do not set tracking cookies. The IP tool displays your network address only when you ask.</p>
      <h2>Payments</h2><p>For direct M-PESA payments, we store the request, KSh amount and transaction code for manual verification. Once approved, we keep a fingerprint of the code for duplicate checks. Never send a PIN or a full confirmation message.</p><p>When you start hosted card or M-PESA checkout, we send Paystack your account email, order reference and USD or KSh total. Paystack handles payment details. Confirm M-PESA on your own phone. When alerts are configured, Resend delivers the username, amount, plan and status to the owner. We store order and verification details to manage access and resolve billing questions. <a href="https://paystack.com/privacy">Paystack privacy policy ↗</a></p><h2>Accounts and reviews</h2><p>We use usernames, email addresses, salted password hashes, map IDs, optional map names and client groups, map creation times and optional plan requests to manage access. Administrators can see account creation, new maps, plan requests, payment status and review activity. Sign-in lasts up to eight hours. A recovery cookie can stay in the browser for seven days. Reviews store the author, rating, text, timestamps and moderation status. Only approved text, rating, date and an optional username appear publicly.</p>
      <h2>Invitations</h2><p>Signing up through a referral link connects your account to the inviter’s code. We show the inviter totals for signups, first purchases and applicable commissions. Your name, email and payment details stay private.</p><h2>Storage and your choices</h2><p>${build.tracking?'Persistent counters expire after 365 days of inactivity.':'Accounts and reviews use private storage on the hosted preview. Visit totals stay in server memory and may reset on restarts, on different servers or after 12 idle hours.'} There is no automatic deletion period for stored accounts and reviews. Hosting providers may process data outside Kenya.</p><p>Contact Michael Karina to ask about access, correction, removal or objections to processing. You can also contact the <a href="https://www.odpc.go.ke/">Office of the Data Protection Commissioner</a> in Kenya.</p>`
    })[page];
    if(build.contact){const a=document.createElement('a');a.href='mailto:'+build.contact;a.textContent=build.contact;main.append('Contact Michael Karina · ',a)}
    else main.insertAdjacentHTML('beforeend','<p>Public contact details are pending confirmation.</p>');
  }
  applyArchive(page,main,widgets);
  if(!file&&build.pages){
    const href=(key)=>build.pages[key][0]?'/'+build.pages[key][0]+'.html':'/';
    for(const anchor of document.querySelectorAll('a[href*="?target="]')){
      const url=new URL(anchor.href),key=url.searchParams.get('target');
      if(url.origin!==location.origin||!Object.hasOwn(build.pages,key))continue;
      if(setup&&id&&Object.hasOwn(widgets,key))url.searchParams.set('i',id);
      url.searchParams.delete('target');
      anchor.href=href(key)+url.search+url.hash;
    }
    if(!['home','stats','ip'].includes(page))main.insertAdjacentHTML('afterbegin','<div class="trail"><a href="/">Home</a> / '+(setup?'<a href="/widgets.html">Widgets</a> / ':'')+build.pages[page][1]+'</div>');
    if(setup){
      const trail=main.querySelector('.trail'),picker=document.createElement('select');
      picker.setAttribute('aria-label','Switch widget');
      for(const [title,keys] of [['Globes',['setupgl','setup','setupminigl','setupmini']],['Maps',['setupplain','setup2d']],['Counters',['setupcard','setupcounter','setupflags','setup24']],['Links',['setupbutton','setuplink']]]){
        const group=document.createElement('optgroup');group.label=title;
        for(const key of keys)group.append(new Option(gallery[key],key,false,key===page));
        picker.append(group);
      }
      picker.onchange=()=>location.assign(href(picker.value)+(id?'?i='+encodeURIComponent(id):''));
      const path=document.createElement('span');path.append(...trail.childNodes);
      trail.classList.add('switchWidget');trail.append(path,picker);
    }
    if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView?.();
  }
  if(!file)publicTools(page,main,member);
})();
