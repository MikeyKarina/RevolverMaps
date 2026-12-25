(() => {
  const $=s=>document.querySelector(s),q=new URLSearchParams(location.search),file=location.protocol==='file:';
  const build=window.EDITION;
  const free=!build.published?.price||/^free$/i.test(build.published.price);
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
  const stamp=new Date(build.time).toLocaleString('en-GB',{timeZone:'UTC',dateStyle:'medium',timeStyle:'short'})+' UTC';
  $('#edition').textContent='Updated '+stamp;
  const headline=(title,summary='')=>{
    $('h1').textContent=title;$('#summary').innerHTML=summary;
    document.title=title+' | '+serviceName;
  };
  const main=$('main');
  const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
  let id=randomId();
  try {
    const saved=localStorage.getItem('rm-widget');
    if(/^[a-f0-9]{24}$/.test(saved))id=saved;
    else localStorage.setItem('rm-widget',id);
  }catch{}
  function setId(next){
    id=next;try{localStorage.setItem('rm-widget',id)}catch{}
  }
  const embed=more=>`<div class="embed"><div><label for="code">Copy and paste the code into your site:</label>
    <textarea id="code" readonly spellcheck="false"></textarea>
    <span class="note">By copying the code you agree to the <a href="?target=terms">Terms of Service</a>.</span>
    <button id="copy">copy to clipboard</button></div>
    ${more?'<div>Or:<br><a class="button" href="?target=setupgl">see more options</a></div>':''}</div>
    <p class="note" id="install"></p>`;
  function snippet(o){
    const params=new URLSearchParams({i:id,m:'7',c:o.color.slice(1),kind:o.kind,s:o.width,rs:o.speed,dot:o.dot,
      labels:+o.labels,counter:+o.counter,theme:o.theme});
    if(o.bg)params.set('bg',o.bg.slice(1));
    $('#code').value=`<script type="text/javascript" src="${file?'https://your-domain.example':location.origin}/widget.js?${params.toString().replaceAll('&','&amp;')}" async="async"></script>`;
    $('#install').textContent=file?'Offline preview. Copy the working code from your deployed site.':'';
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
  function preset(k){
    const [,name,kind,width]=widgets[k],classic=name.includes('Classic');
    return {kind,width,color:'#e63100',speed:3,dot:2,labels:!classic,counter:true,theme:'earth',bg:classic?'#002442':''};
  }
  const path=i=>'?target=stats&i='+i;
  if(page==='home'){
    headline('Welcome to RevolverMaps','<ul><li>'+(free?'Free.':'<a style="color:inherit" href="#pricing">View pricing</a>')+'</li><li>Customizable.</li><li>No registration, easy installation.</li></ul>');
    main.innerHTML=`<figure class="demo"><div id="sample"></div>
      <figcaption class="note"><span id="mode">demo widget</span>: <a href="?target=setupgl">RevolverMaps Standard GL</a></figcaption></figure>
      <h2 class="first">Description</h2>
      RevolverMaps offers a <a href="?target=gallery">collection</a> of <b>real-time visitor statistics widgets</b> for your <b>website</b> or <b>blog</b>.
      <p>Watch the globe on the left. Each dot marks a visitor location on the <b>3D</b> globe. Labels show recent visitors by city, region and country flag.</p>
      <p>All widgets are ${free?'<b>free</b> to use, ':''}<b>easy</b> to install and <b>customizable</b> in size and appearance. Each one links to a public page with live statistics and more detail about your visitors.</p>
      <p>Explore the available designs in the <a href="?target=gallery">widget gallery</a>.</p>
      <div class="clear"></div>
      <h2>Get Started</h2>
      <p>To <b>embed the globe</b> shown above, <b>copy the code</b> from the box below and paste it <b>where you want it to appear</b> in your HTML. The globe adjusts <b>responsively</b> to your page and starts counting visits as soon as it loads.</p>
      ${embed(true)}
      <h2>More Widgets, More Configuration Options</h2>
      ${[['setupgl','Standard Version','the globe shown above'],['setupminigl','Mini Globe','a globe for smaller spaces'],['setupplain','Plain Version','a 2D world map'],['setupbutton','Button','a very small globe'],['setuplink','Link Widget','a text link to your live statistics'],['setup24','24 Hours Chart','visits during the last 24 hours']].map(([k,n,d])=>`<p>→ <a href="?target=${k}">Get the ${n}</a>, ${d}</p>`).join('')}`;
    const pricing=document.createElement('section');pricing.id='pricing';
    pricing.innerHTML='<h2>Pricing</h2><p><b></b> · <span></span></p><a href="?target=gallery">Get a Widget</a>';
    pricing.querySelector('b').textContent=build.published?.price||'Free';
    pricing.querySelector('span').textContent=build.published?.description||'All visitor widgets and live statistics. No registration required.';
    main.append(pricing);
    const live=RM.mount($('#sample'),{stats:path('home')},RM.empty());
    RM.subscribe('home',true,data=>{
      live.update(data);
      $('#mode').textContent=data.sample?'demo widget':data.offline?'offline':'live widget';
      $('#sample a').href=path(data.sample?'demo':'home');
      if((data.sample||data.offline)&&!file)$('#install').textContent='Preview only. Visitor storage is unavailable on this deployment.';
    });
    snippet(preset('setupgl'));copyReady();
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
    <label>Width in pixels <input name="width" type="number" min="40" max="900" value="${opt.width}"></label>
    <label>Widget ID <input name="key" maxlength="24" pattern="[a-f0-9]{24}" value="${id}"></label>
    <button type="button" id="create">new map</button>
    <p class="note">Keep the same ID to share counts or update a widget. Save your code before starting a new map.</p>
    ${opt.kind!=='link'?`<h3>2. Appearance</h3>
    ${globe?`<label>Texture <select name="theme"><option value="earth">Blue Marble</option><option value="blue">Atlantic blue</option><option value="silver">Silver</option></select></label>
    <label>Rotation speed <input type="range" min="-15" max="15" value="3" name="speed"></label>`:''}
    <label>Background <input type="color" name="bg" value="${opt.bg||'#ffffff'}"></label>
    <label>Transparent <input type="checkbox" name="transparent" ${!opt.bg?'checked':''}></label>
    ${opt.kind!=='button'?'<label>Visitor counter <input type="checkbox" name="counter" checked></label>':''}
    <h3>3. ${globe||map?'Dot Properties':'Chart Properties'}</h3>
    <label>Color <input type="color" name="color" value="${opt.color}"></label>
    ${(map||opt.kind==='globe')?`<label>Dot size <input name="dot" type="range" min="1" max="6" value="2"></label>
    <label>Recent location labels <input name="labels" type="checkbox" ${opt.labels?'checked':''}></label>`:''}`:''}
    </form><div><h3>Preview</h3><div id="preview"></div><p class="note">Sample data · <a id="mystats">Open your live statistics</a></p></div></div>
    <h2>Copy the Code to Your Site</h2>${embed(false)}`;
    const form=$('form'),f=form.elements;
    let preview;
    function sync(){
      if(!form.checkValidity()){$('#code').value='';$('#copy').disabled=true;return}
      $('#copy').disabled=false;
      setId(f.key.value);
      opt.width=Number(f.width.value);
      for(const key of ['speed','dot'])if(f[key])opt[key]=Number(f[key].value);
      for(const key of ['color','theme'])if(f[key])opt[key]=f[key].value;
      for(const key of ['labels','counter'])if(f[key])opt[key]=f[key].checked;
      opt.bg=f.transparent&&!f.transparent.checked?f.bg.value:'';
      $('#preview').style.width=opt.width+'px';
      $('#mystats').href=path(id);
      preview?.destroy?.();preview=RM.mount($('#preview'),opt);
      snippet(opt);
    }
    form.oninput=e=>{if(e.target===f.bg)f.transparent.checked=false;sync()};
    form.onsubmit=e=>e.preventDefault();
    $('#create').onclick=()=>{f.key.value=randomId();sync()};
    sync();copyReady();
  }else if(page==='stats'){
    const key=/^([a-f0-9]{24}|home|demo)$/.test(q.get('i'))?q.get('i'):'home';
    headline('Live Statistics','<span id="count">Loading…</span>');
    main.innerHTML='<div class="stats"><div><div id="world"></div><div id="graph"></div></div><div><h2>Visitor locations</h2><p id="status"></p><table><thead><tr><th>City</th><th>Country</th><th>Visits</th></tr></thead><tbody></tbody></table></div></div>';
    const globe=RM.mount($('#world'),{stats:path(key)},RM.empty()),chart=RM.mount($('#graph'),{kind:'chart',stats:path(key)},RM.empty());
    const extra=document.createElement('div'),ranking=document.createElement('p'),filter=document.createElement('select');
    filter.setAttribute('aria-label','Filter by country');
    const panel=$('table').parentElement;panel.insertBefore(ranking,$('table'));if(build.stage>=5)panel.insertBefore(filter,$('table'));
    main.append(extra);
    RM.subscribe(key,false,data=>{
      globe.update(data);chart.update(data);
      $('#count').textContent=data.offline?'Storage unavailable':data.total.toLocaleString()+' visits'+(data.sample?' · sample data':'');
      $('#status').textContent=data.sample?'Example locations':data.offline?'Connect visitor storage to see live data.':data.places.length?'Most recent locations first · updates every 15 seconds':'No located visits yet.';
      if(build.approved)runInsight(extra,build.approved.code,data);
      const totals={};for(const p of data.places)totals[p.country]=(totals[p.country]||0)+p.count;
      const codes=Object.keys(totals).filter(Boolean).sort((a,b)=>totals[b]-totals[a]);
      if(build.stage>=1&&codes.length)ranking.textContent='Leading countries by displayed visits: '+codes.slice(0,5).map(c=>c+' ('+totals[c]+')').join(', ');
      const old=filter.value;filter.replaceChildren(new Option('All countries',''),...codes.map(c=>new Option(c,c)));if(codes.includes(old))filter.value=old;
      function draw(){
      $('tbody').replaceChildren();
      for(const p of data.places){
        if(filter.value&&filter.value!==p.country)continue;
        const row=$('tbody').insertRow();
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
    if(build.tracking){const chart=document.createElement('div');$('#history').append(chart);RM.mount(chart,{kind:'chart',stats:path('home')},{...RM.empty(),hours:build.hours,total:build.total})}
  }else if(page==='colorpicker'){
    headline('Color Picker');main.innerHTML='<label>Choose a color <input type="color" id="picker" value="#e63100"></label><p>HTML color code <output>#e63100</output></p>';
    $('#picker').oninput=e=>$('output').textContent=e.target.value;
  }else if(page==='ip'){
    headline('My IP Address');main.textContent='Checking your network address…';
    fetch('/api/ip').then(r=>r.json()).then(d=>main.textContent=d.ip||'Address unavailable').catch(()=>main.textContent='Available on the deployed site.');
  }else{
    headline(about[page]||legal[page]);
    const credit=`<h2>About this project</h2><p>This independent reconstruction follows the <a href="https://web.archive.org/web/20241002032830/https://www.revolvermaps.com/">October 2024 archive</a> of RevolverMaps. The original design and wordmark are credited to Karma Implementor. This service has its own database and is unaffiliated with the original operator.</p><p>Earth texture from <a href="https://svs.gsfc.nasa.gov/2915/">NASA Blue Marble</a>. Country flags from <a href="https://github.com/lipis/flag-icons">flag-icons</a>.</p>`;
    main.innerHTML=({info:credit,imprint:credit,terms:'<h2>Using the widgets</h2><p>Install widgets only on sites you manage. Explain location statistics to your visitors and obtain any required consent before loading the widget. Statistics are public estimates and may include automated traffic.</p>',privacy:'<h2>Visitor data</h2><p>Vercel processes requests and supplies approximate network locations. The map stores aggregate counts by city, region and country with rounded coordinates. The latest 500 locations per map are public. Inactive map data expires after 365 days. The visitor counter does not store IP addresses, individual browser identifiers, page URLs or referrers. The IP tool returns your address only on request.</p><p>The configurator keeps a widget ID in local storage. Embedded maps do not use tracking cookies. The site owner may receive aggregate homepage counts by email.</p>'})[page];
    if(build.contact){const a=document.createElement('a');a.href='mailto:'+build.contact;a.textContent='Contact the operator';main.append(a)}
  }
})();
