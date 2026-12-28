// Orthographic globe. Reuse the inverse projection when only longitude changes.
(() => {
  const rad = Math.PI / 180, clamp = (n, a, b) => Math.max(a, Math.min(n,b));
  const texture = new Image();
  let pixels;
  texture.onload = () => {
    const map = document.createElement('canvas');
    map.width = 2048; map.height = 1024;
    const ctx = map.getContext('2d');
    ctx.drawImage(texture,0,0,2048,1024);
    pixels = ctx.getImageData(0,0,2048,1024).data;
  };

  // The first map frame uses one local atlas, packed from the 257 bundled flag-icons SVGs.
  const atlas=new Image(),tiles=new Map(["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CP","CR","CU","CV","CW","CX","CY","CZ","DE","DG","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","EU","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","IC","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PC","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","UN","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","XK","XX","YE","YT","ZA","ZM","ZW"].map((code,i)=>[code,i]));
  if(window.RM_FLAG_SHEET)atlas.src=window.RM_FLAG_SHEET;
  const flagCache = new Map();
  function flag(code) {
    if (!/^[A-Z]{2}$/.test(code)) return;
    if (!flagCache.has(code)) {
      const img = new Image();
      img.src = 'flags/' + code.toLowerCase() + '.svg';
      flagCache.set(code,img);
    }
    return flagCache.get(code);
  }
  // Rasterize each 4:3 SVG once so its viewBox cannot letterbox a wider canvas draw.
  const rectangles=new WeakMap();
  function drawFlag(ctx,img,x,y,width){
    if(!img?.naturalWidth)return;
    let bitmap=rectangles.get(img);
    if(!bitmap){
      bitmap=document.createElement('canvas');bitmap.width=64;bitmap.height=48;
      bitmap.getContext('2d').drawImage(img,0,0,64,48);rectangles.set(img,bitmap);
    }
    ctx.drawImage(bitmap,x,y,width,width*.6);
  }
  const places = (window.CITY_SAMPLE||[
    ['Nairobi','KE',-1.29,36.82],['Berlin','DE',52.52,13.41],['São Paulo','BR',-23.55,-46.63],
    ['Mumbai','IN',19.08,72.88],['Accra','GH',5.6,-.19],['Paris','FR',48.85,2.35],['New York','US',40.71,-74],
    ['Tokyo','JP',35.68,139.69],['Singapore','SG',1.35,103.8],['Sydney','AU',-33.87,151.2],
    ['Los Angeles','US',34.05,-118.24],['Lima','PE',-12,-77],['Cape Town','ZA',-33.9,18.4],
    ['Cairo','EG',30.04,31.24],['Madrid','ES',40.41,-3.71],['London','GB',51.5,-.12],
    ['Dubai','AE',25.2,55.3],['Jakarta','ID',-6.2,106.8],['Moscow','RU',55.75,37.62],
    ['Seoul','KR',37.56,126.98],['Toronto','CA',43.65,-79.4],['Mexico City','MX',19.43,-99.1],
    ['Istanbul','TR',41,29],['Buenos Aires','AR',-34.6,-58.4],['Santiago','CL',-33.45,-70.6],
    ['Bangkok','TH',13.75,100.5],['Manila','PH',14.6,121],['Lisbon','PT',38.72,-9.14],
    ['Rome','IT',41.9,12.5],['Warsaw','PL',52.23,21],['Lagos','NG',6.52,3.38],['Athens','GR',37.98,23.73],
    ['Casablanca','MA',33.57,-7.59],['Stockholm','SE',59.33,18.06],['Dakar','SN',14.71,-17.46],
    ['Addis Ababa','ET',9.03,38.74],['Beijing','CN',39.9,116.4],['Chicago','US',41.88,-87.63],
    ['Shanghai','CN',31.23,121.47],['Bengaluru','IN',12.97,77.59],['Perth','AU',-31.95,115.86]
  ]).map(([city,country,lat,lon])=>({city,country,lat,lon,count:1}));
  const demo = {sample:true,places,total:places.reduce((a,p)=>a+p.count,0),
    hours:Array.from({length:24},(_,i)=>Math.floor(places.length/24)+(i<places.length%24?1:0))};
  function empty() {return {places:[],total:0,hours:Array(24).fill(0)}}
  // Each document keeps live JavaScript snapshots. Redis shares the counters across visitors.
  const live=new Map();
  async function subscribe(id,record,render,interval,viewportTarget) {
    function update(data){
      const snapshot={...data,id,receivedAt:Date.now()};
      live.set(id,snapshot);
      render(snapshot);
      window.dispatchEvent(new CustomEvent('rm:visits',{detail:snapshot}));
    }
    if(id==='demo'||location.protocol==='file:') return update(demo);
    const widget=new URLSearchParams(location.search);
    const url='/api/visits?i='+encodeURIComponent(id)+(location.pathname.endsWith('widget.html')?'&kind='+encodeURIComponent(widget.get('kind')||'globe')+'&design='+encodeURIComponent(widget.get('design')||''):'');
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    let host=id==='home'?location.hostname:'';
    if(!host&&document.referrer){try{host=new URL(document.referrer).hostname}catch{}}
    const headers={'X-RM-Load':nonce,'X-RM-Host':host};
    const area=new URLSearchParams(location.search).get('area');
    if(location.pathname.endsWith('/widget.html')&&/^\d{1,3}$/.test(area))headers['X-RM-Area']=area;
    let busy=false,attempts=0,sent=!record,latest=null;
    const started=Date.now(),period=interval||4900+Math.random()*700;
    let onscreen=true,lastRead=0;
    // Record one load even below the fold. Only poll for updates while in view.
    if(viewportTarget&&typeof IntersectionObserver==='function'){
      const watcher=new IntersectionObserver(entries=>{
        const wasVisible=onscreen;
        onscreen=entries[entries.length-1].isIntersecting;
        if(!wasVisible&&onscreen&&Date.now()-lastRead>=period)read();
      });
      watcher.observe(viewportTarget);
    }
    async function read(){
      if(busy||((document.hidden||!onscreen)&&(sent||attempts>=3||Date.now()-started>=120000)))return;
      busy=true;lastRead=Date.now();
      try{
        const write=!sent&&attempts<3&&Date.now()-started<120000;
        if(write)attempts++;
        const res=await fetch(url,{...(write?{method:'POST',headers,keepalive:true}:{}),credentials:'omit',signal:AbortSignal.timeout(9500)});
        if(!res.ok)throw Error();
        const data=await res.json();
        sent=true;
        if(data.paused){latest=null;update({...empty(),paused:true});return}
        if(!data.configured){update({...empty(),offline:true});return}
        if(latest&&latest.total>data.total&&!data.temporary)return;
        latest=data;update(data);
      }catch{
        update(latest?{...latest,stale:true}:{...empty(),offline:true});
      }finally{busy=false}
    }
    await read();
    
    setInterval(read,period);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)read()});
    window.addEventListener('online',read);
  }
  function projection(size,tilt) {
    const S=Math.sin(tilt*rad),C=Math.cos(tilt*rad);
    const lookup=new Int32Array(size*size),light=new Uint8Array(size*size),haze=new Uint8Array(size*size);
    for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
      const X=(2*x+1)/size-1,Y=1-(2*y+1)/size,Z2=1-X*X-Y*Y;
      if(Z2<0){lookup[i]=-1;continue}
      const Z=Math.sqrt(Z2);
      const u=1024+Math.atan2(X,Z*C-Y*S)*1024/Math.PI;
      const v=clamp(Math.floor(512-Math.asin(Y*C+Z*S)*1024/Math.PI),0,1023);
      lookup[i]=v*2048+(Math.floor(u)&2047);
      light[i]=clamp(146+113*Z+42*Y-37*X,72,255);
      haze[i]=Math.round(85*(1-Z)**4);
    }
    return {lookup,light,haze};
  }
  const textures={earth:'Blue Marble',blue:'Atlantic blue',silver:'Silver',night:'Night',dark:'Dark',magenta:'Magenta',amber:'Amber',aqua:'Aqua',forest:'Forest',ember:'Ember'};
  const palettes={night:['#466ca2','#060c24'],dark:['#565e78','#161827'],magenta:['#ea7aca','#421d65'],amber:['#ffc569','#613023'],aqua:['#78ffe5','#066498'],forest:['#8fd699','#0b4349'],ember:['#b94947','#260c1a']};
  function paint(ctx,frame,grid,longitude,opt) {
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const pair=Object.hasOwn(palettes,opt.theme)?palettes[opt.theme]:null;
    const land=opt.land?rgb(opt.land):pair?.[0]&&rgb(pair[0]),sea=opt.sea?rgb(opt.sea):pair?.[1]&&rgb(pair[1]);
    const gain=(opt.brightness??100)/100,theme=opt.theme;
    const shift=Math.round(longitude*2048/360),out=frame.data;
    const {lookup,light,haze}=grid;
    for(let i=0,j=0;i<lookup.length;i++,j+=4){
      const q=lookup[i]; if(q<0)continue;
      const k=((q&~2047)+((q+shift)&2047))*4;
      let r=pixels[k],g=pixels[k+1],b=pixels[k+2];
      if(land&&sea){[r,g,b]=b<g*1.18||r>110?land:sea}
      else if(theme==='blue'){
        const land=b<g*1.18||r>110;
        r=land?84:6;g=land?169:52;b=land?212:96;
      } else if(theme==='silver'){r=g=b=(r+2*g+b)/4+24}
      const f=light[i]*gain/219,h=haze[i];
      out[j]=r*f+h*(theme==='ember'?1.45:.58);out[j+1]=g*f+h*(theme==='ember'?.54:.9);out[j+2]=b*f+h*(theme==='ember'?.36:1.3);out[j+3]=255;
    }
    ctx.putImageData(frame,0,0);
  }

  function mountMetric(host,opt,data){
    const box=document.createElement('a');
    box.className='rmMetric rm-'+opt.kind;
    box.href=opt.stats;
    box.target=window===parent?'_self':'_blank';
    box.rel='noopener';
    box.title=opt.stats.includes('stats')||opt.stats.includes('statistics')?'Open visitor statistics':'Configure this widget';
    box.style.setProperty('--accent',opt.color);
    box.style.background=opt.bg||'transparent';
    const color=opt.bg?.slice(1).match(/../g)?.map(c=>parseInt(c,16));
    if(color&&color[0]*.299+color[1]*.587+color[2]*.114>155)box.style.color='#111935';
    host.append(box);
    const item=(tag,text,parent=box)=>{
      const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
    };
    const fmt=n=>n.toLocaleString('en-US');
    function update(d){
      box.replaceChildren();
      if(d.offline){item('span','Statistics unavailable');return}
      if(d.stale)item('small','Reconnecting…');
      if(opt.kind==='flags'){
        item('b','Top countries');
        const countries=new Map();
        for(const p of d.places){
          if(/^[A-Z]{2}$/.test(p.country))countries.set(p.country,(countries.get(p.country)||0)+p.count);
        }
        const rows=item('div','');
        for(const [code,count] of [...countries].sort((a,b)=>b[1]-a[1]).slice(0,10)){
          const cell=item('span','',rows),img=flag(code).cloneNode();
          img.alt='';cell.append(img,code);
          item('b',fmt(count),cell);
        }
        if(!countries.size)item('span','Waiting for locations');
        item('small','Total visits · '+fmt(d.total));
      }else{
        item('b',d.sample?'Preview visits':'Total visits');
        item('strong',fmt(d.total));
        if(opt.kind==='card'){
          const bars=item('div',''),peak=Math.max(1,...d.hours);
          bars.setAttribute('aria-hidden','true');
          for(const n of d.hours)item('i','',bars).style.height=(n/peak*100)+'%';
          for(const [label,n] of [['This hour',d.hours.at(-1)],['Last 24 hours',d.hours.reduce((a,b)=>a+b,0)],['Peak hour',Math.max(0,...d.hours)]]){
            item('b',fmt(n),item('span',label));
          }
        }
      }
    }
    update(data);return {update};
  }
  function mount(host,options={},data=demo) {
    const opt={kind:'globe',color:'#fa181b',speed:3,labels:true,counter:true,theme:'earth',dot:3,stats:'?target=stats&i=demo',...options};
    host.replaceChildren();
    if(['card','counter','flags'].includes(opt.kind))return mountMetric(host,{...opt,color:options.color||'#49fca8',bg:options.bg??'#10182e'},data);
    if(!texture.src && opt.kind!=='link')texture.src='earth.png';
    const flat=opt.kind==='map',chart=opt.kind==='chart',link=opt.kind==='link',tiny=opt.kind==='button';
    const box=document.createElement('div'),a=document.createElement('a');
    const style=box.style; style.cssText='width:100%;position:relative;overflow:hidden;font:12px Poppins,Arial,sans-serif;color:#002442';
    if(opt.bg)style.background=opt.bg;
    host.append(box);
    a.href=opt.stats;a.target=window===parent?'_self':'_blank';a.rel='noopener';a.title='Open visitor statistics';a.setAttribute('aria-label',a.title);
    a.style.cssText='color:inherit;font-weight:bold;position:absolute;bottom:2px;left:6px;text-decoration:none;text-shadow:0 0 3px white,0 0 4px white';
    if(link) {
      a.style.cssText='display:inline-block;color:#004680;font:bold 14px/28px Poppins,Arial,sans-serif;text-decoration:underline';
      box.append(a);
      const update=d=>a.textContent=d.sample&&!opt.preview?'Example statistics':'Visitor statistics · '+(d.offline?'Unavailable':d.total.toLocaleString()+(d.total===1?' visit':' visits'));
      update(data);return {update};
    }
    style.aspectRatio=flat||chart?'2':'1';
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const globe=document.createElement('canvas'),surface=globe.getContext('2d');
    canvas.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y';
    canvas.setAttribute('role','img');
    box.append(canvas,a);
    let lon=32,lat=opt.tilt??12,zoom=(opt.zoom??100)/100,drag,visible=true,raf,grid,frame,size,prev=0,changed=true;
    let previewPlaying=false,waitingForFlags=false;
    let paused=matchMedia('(prefers-reduced-motion: reduce)').matches || !opt.speed;
    let focused=false,manual=false;
    const stop=document.createElement('button');
    const rotate=!flat&&!chart;
    const space=rotate&&!tiny&&(opt.space??!opt.bg);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stars=space?Array.from({length:520},(_,i)=>[(i*.754877666)%1,(i*.56984029)%1,.28+(i%13)/23,i*.77]):[];
    if(space){
      style.background=opt.seamless?'transparent':'radial-gradient(ellipse at 49% 46%,#0a1e38 0%,#040d1e 56%,#020712 100%)';
      a.style.color='#d8eeff';a.style.textShadow='0 1px 3px #02091c';
    }
    function refresh(){
      stop.textContent=paused?'▶':'Ⅱ';
      stop.title=paused?'Rotate globe':'Pause rotation';
      stop.setAttribute('aria-label',stop.title);
    }
    if(rotate && !tiny && !opt.static){
      stop.style.cssText='position:absolute;bottom:1px;right:2px;cursor:pointer;background:#fff9;color:#174268;box-shadow:none;padding:2px;border:0;width:25px;height:24px;font:bold 14px Arial';
      stop.onclick=()=>{paused=!paused;refresh()};refresh();
      const tools=document.createElement('div');
      tools.style.cssText='position:absolute;right:5px;bottom:4px;display:flex;gap:2px';
      const minus=document.createElement('button'),plus=document.createElement('button');
      function setZoom(z){
        zoom=clamp(z,.6,2.4);changed=true;
        minus.disabled=zoom<=.6;plus.disabled=zoom>=2.4;
        canvas.dataset.zoom=String(Math.round(zoom*100));
      }
      for(const [b,label,action] of [[minus,'−','Zoom out'],[plus,'+','Zoom in'],[stop,'','']]){
        b.type='button';
        b.style.cssText='position:static;cursor:pointer;background:#ffffffed;color:#073659;border:1px solid #00244255;border-radius:4px;width:27px;height:27px;font:700 16px/1 Poppins,Arial;padding:0;box-shadow:0 1px 3px #00244220';
        if(space)b.style.cssText+=';background:#102748e6;color:#eafbff;border:1px solid #83c7ff55;border-radius:7px';
        if(action){b.textContent=label;b.title=action;b.setAttribute('aria-label',action);b.onclick=()=>setZoom(zoom+(b===plus ? .2 : -.2))}
        tools.append(b);
      }
      setZoom(zoom);box.append(tools);
      canvas.style.cursor='grab';canvas.tabIndex=0;
      canvas.onpointerdown=e=>{
        manual=true;drag={x:e.clientX,y:e.clientY,lon,lat};canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
      };
      canvas.onpointermove=e=>{
        if(!drag)return;
        lon=drag.lon-(e.clientX-drag.x)*150/canvas.clientWidth;
        lat=clamp(drag.lat+(e.clientY-drag.y)*120/canvas.clientWidth,-84,84);
        grid=null;changed=true;
      };
      canvas.onlostpointercapture=()=>{drag=null;canvas.style.cursor='grab'};
      canvas.ondblclick=()=>{setZoom(zoom===1?1.5:1)};
      if(opt.zoom!=null||window.EDITION?.features?.includes('view'))canvas.addEventListener('wheel',e=>{
        if(e.ctrlKey)return;
        e.preventDefault();setZoom(zoom-e.deltaY*.001);
      },{passive:false});
      canvas.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))return;
        e.preventDefault();
        if(e.key===' ')stop.click();
        manual=true;lon+=e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0;
        lat=clamp(lat+(e.key==='ArrowUp'?10:e.key==='ArrowDown'?-10:0),-84,84);grid=null;changed=true;
      };
    }
    function setDotSize(value){
      opt.dot=clamp(Number(value)||3,1,10);
      canvas.dataset.dotSize=String(opt.dot);
      changed=true;
    }
    setDotSize(opt.dot);
    function update(next) {
      const incoming=next.total>data.total&&next.places[0]?.lon!==data.places[0]?.lon;
      data=next;changed=true;
      const p=data.places[0];
      if(p&&!data.sample&&(!data.backdrop||data.realPlaces)&&!opt.static&&!manual&&(!focused||(!paused&&incoming&&Math.cos((lon-p.lon)*rad)<0))){lon=p.lon;lat=opt.tilt??clamp(p.lat,-60,60);focused=true;grid=null}
      a.textContent=data.offline?'Stats unavailable':data.stale&&!tiny?'Reconnecting…':tiny?'':(opt.counter?data.sample?data.places.length.toLocaleString()+' cities':data.total.toLocaleString()+(data.total===1?' visit':' visits'):'Stats');
      if(rotate&&!tiny&&!opt.counter&&!data.offline&&!data.stale){
        a.textContent='';a.style.padding='6px';a.style.display='block';
        a.innerHTML='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 18 18" fill="currentColor"><path d="M2 16V9h3v7zm5 0V2h3v14zm5 0V6h3v10z"/></svg>';
      }
      if(tiny){a.style.inset='0';a.setAttribute('aria-label','Open visitor statistics')}
      canvas.dataset.locations=String(data.places.length);
      canvas.setAttribute('aria-label',(chart?'Hourly visits':flat?'Visitor map':'Interactive visitor globe')+
        (data.backdrop?' · Animated city markers with separate visitor statistics':'')+(p?' · '+p.city:'')+(rotate?' · Drag to rotate, double-click to zoom':''));
    }
    update(data);
    document.fonts?.ready.then(()=>{changed=true});
    const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting});
    observer.observe(host);
    function paintFlag(code,x,y,width){
      const tile=tiles.get(code);
      if(atlas.naturalWidth&&tile!==undefined){
        ctx.drawImage(atlas,(tile%16)*48,(tile>>4)*32,48,32,x,y,width,width*.6);
        return;
      }
      const img=flag(code);
      if(opt.preview&&img&&!img.complete)waitingForFlags=true;
      drawFlag(ctx,img,x,y,width);
    }
    const waves=[];
    // Cycle neighboring city names through two readable positions. Live visitors take precedence.
    const focusPairs=[['Nairobi','Dodoma'],['Meru','Arusha'],['Kericho','Dar es Salaam'],['Kisii','Mwanza'],['Mombasa','Zanzibar'],['Kisumu','Moshi'],['Nakuru','Tanga']];
    let firstFrame;
    function tick(t) {
      if(!box.isConnected){observer.disconnect();return}
      raf=requestAnimationFrame(tick);
      if((!chart&&(!pixels||(!tiny&&opt.labels&&atlas.src&&!atlas.complete)))||!visible||t-prev<(drag?16:opt.static&&!previewPlaying?180:40))return;
      const dt=Math.min(t-prev,100);prev=t;
      const w=box.clientWidth,h=box.clientHeight;
      if(!w||!h)return;
      if(rotate&&!tiny&&!opt.static){stop.parentNode.hidden=w<100;stop.parentNode.style.display=w<100?'none':'flex';a.style.display=w<175?'none':'block'}
      const scale=Math.min(2,Math.max(1,devicePixelRatio));
      if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
        canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);changed=true;
      }
      if(opt.preview&&!previewPlaying){
        if(!changed&&!waitingForFlags)return;
        t=0;
      }
      if(rotate&&!drag&&(previewPlaying||(!paused&&!opt.static))){lon=(lon+dt*opt.speed/1000)%360;changed=true}
      if(!changed&&(chart||(!opt.labels&&opt.static)))return;
      ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
      if(opt.preview)waitingForFlags=false;
      if(space){
        ctx.fillStyle='#e6f4ff';
        for(let i=0;i<Math.min(stars.length,Math.ceil(w*h/560));i++){
          const [sx,sy,sr,phase]=stars[i];
          ctx.globalAlpha=.55+.4*Math.sin(phase+(reduced?0:t*.0018));
          ctx.beginPath();ctx.arc(sx*w,sy*h,sr,0,Math.PI*2);ctx.fill();
        }
        ctx.globalAlpha=1;
      }
      const r=w*(tiny ? .46 : .425)*zoom,cx=w/2,cy=tiny?h/2:h*.48;
      if(chart){
        ctx.fillStyle='#f2f6fa';ctx.fillRect(0,0,w,h);
        const max=Math.max(1,...data.hours),bw=(w-16)/24;
        data.hours.forEach((n,i)=>{
          const bh=n/max*(h-50);ctx.fillStyle=i===23?opt.color:'#0d5087';
          ctx.fillRect(8+i*bw,h-25-bh,bw*.8,bh);
        });
        ctx.fillStyle='#002442';ctx.font='bold 12px Poppins,Arial';ctx.fillText('Last 24 hours',7,16);
        ctx.textAlign='right';ctx.fillText('Peak: '+Math.max(...data.hours),w-8,16);ctx.textAlign='left';
        changed=false;return;
      } else if(flat){
        ctx.drawImage(texture,0,0,w,h);
        a.style.background='#04192bc9';a.style.color='white';a.style.textShadow='none';a.style.padding='2px 5px';
      } else {
        const n=Math.min(560,Math.round(w*1.32));
        if(n!==size){size=n;globe.width=globe.height=n;frame=surface.createImageData(n,n);grid=null}
        if(!grid)grid=projection(n,lat);
        if(changed)paint(surface,frame,grid,lon,opt);
        const halo=ctx.createRadialGradient(cx,cy,r*.94,cx,cy,r*(1+(opt.blur??12)/100));
        const tint=opt.theme==='ember'?'#ff523d':opt.halo||(space?'#3faaff':'#a8ddff');
        if(space){
          const bloom=ctx.createRadialGradient(cx,cy,r*.94,cx,cy,r*1.21);
          bloom.addColorStop(0,tint+'55');bloom.addColorStop(.22,tint+'1a');bloom.addColorStop(1,tint+'00');
          ctx.fillStyle=bloom;ctx.fillRect(0,0,w,h);
        }
        halo.addColorStop(0,tint);halo.addColorStop(.36,tint+(space?'3d':'c9'));halo.addColorStop(1,tint+'00');
        ctx.globalAlpha=(opt.intensity??(space?56:100))/100;
        ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
        ctx.drawImage(globe,cx-r,cy-r,2*r,2*r);
      }
      changed=false;
      const points=[],byPlace=new Map(),u=Math.sin(lat*rad),v=Math.cos(lat*rad);
      const labels=opt.labels&&!tiny&&w>=96;
      const dot=(x,y,live,recent)=>{
        ctx.fillStyle=opt.recent&&recent?opt.recent:opt.color;ctx.strokeStyle=live?'#fff':'#ffbc99';ctx.lineWidth=live ? .9 : .45;
        ctx.beginPath();ctx.arc(x,y,tiny?1.6:opt.dot,0,Math.PI*2);ctx.fill();ctx.stroke();
      };
      for(const [rank,p] of data.places.entries()){ 
        const l=(p.lon-lon)*rad,b=p.lat*rad,z=Math.cos(l)*Math.cos(b);
        const depth=z*v+Math.sin(b)*u;
        if(!flat&&depth<0)continue;
        const x=flat?(p.lon+180)*w/360:cx+r*Math.cos(b)*Math.sin(l);
        const y=flat?(90-p.lat)*h/180:cy-r*(Math.sin(b)*v-z*u);
        const live=!data.sample&&(!data.backdrop||rank<data.realPlaces);
        const projected={x,y,p,depth:flat?1:depth,live};
        points.push(projected);if(data.backdrop||data.sample)byPlace.set(p,projected);
        // Never discard a real location. Decorative dots appear only with their country flag.
        if(live||!labels)dot(x,y,live,live&&rank<3);
      }
      const used=[],liveDots=points.filter(point=>point.live).slice(0,6);
      const dense=data.backdrop||data.sample;
      const first=dense?Math.floor(t/6300)*17%Math.max(1,points.length):0;
      const font=clamp(Math.round(w/32),10,13);
      const family=opt.font||'Montserrat';
      ctx.font='550 '+font+'px '+family+',Arial';
      const strengthen=!['Montserrat','Raleway'].includes(family);
      const two=opt.label==='two',th=font+5+(two?font+2:0);
      const collision=(l,top,right,bottom)=>used.some(([a,b,c,d])=>l<c+2&&right>a-2&&top<d+2&&bottom>b-2);
      const coversLive=(l,top,right,bottom)=>liveDots.some(point=>point.x>l-4&&point.x<right+4&&point.y>top-4&&point.y<bottom+4);
      const named=new Set();
      const budget=data.backdrop?clamp(Math.floor(w*h/(two?6100:4050)),3,96):clamp(Math.floor(w*w/(dense?9500:15000)),2,36);
      // Favor labels extending over empty space so clusters of flags stay visible.
      const cols=Math.ceil(w/16)+1,rows=Math.ceil(h/16)+1;
      const density=new Uint16Array(cols*rows);
      if(dense)for(const {x,y} of points){
        if(x>=0&&x<w&&y>=0&&y<h)density[Math.floor(y/16)*cols+Math.floor(x/16)]++;
      }
      function crowd(l,b,tw){
        let cost=0;
        for(let j=Math.floor(b/16);j<=Math.floor((b+th)/16);j++)
          for(let i=Math.floor(l/16);i<=Math.floor((l+tw)/16);i++)cost+=density[j*cols+i];
        return cost;
      }
      firstFrame??=t;
      const focus=dense?focusPairs[Math.floor(Math.max(0,t-firstFrame)/4100)%focusPairs.length]:[];
      const order=[];
      for(let i=0;i<liveDots.length;i++)order.push(points[i]);
      if(dense)for(const [index,city] of focus.entries()){
        const match=points.find(({p,live,depth})=>!live&&depth>.17&&p.city===city&&p.country===(index?'TZ':'KE'));
        if(match){match.featured=index+1;order.push(match)}
      }
      const priority=liveDots.length;
      const pool=points.length-priority;
      for(let idx=0;labels&&w>=142&&idx<order.length+pool;idx++){
        const point=idx<order.length?order[idx]:points[priority+(idx-order.length+first)%pool];
        if(idx>=order.length&&point.featured)continue;
        const {x,y,p,depth}=point;
        if(x<0||x>w||y<0||y>h||depth<.17||!p.city)continue;
        const key=p.country+'/'+p.city;
        if(named.has(key))continue;
        const text=p.city.slice(0,22),second=two?(p.region||p.country||''):'';
        const fw=tiles.has(p.country)?Math.round(font*1.88):0;
        if(!fw&&!point.live)continue;
        // Leave space for tightly grouped pins near the Great Lakes.
        if(!point.live&&dense&&p.lat>-10&&p.lat<7&&p.lon>27&&p.lon<44&&!point.featured)continue;
        const tw=Math.max(ctx.measureText(text).width,ctx.measureText(second).width)+fw+7;
        const gap=opt.dot+(point.live?7:3);
        const center=clamp(x-tw/2,2,w-tw-2);
        const candidates=[[center,y-th-gap]];
        if(point.featured){
          const side=point.featured===1?-1:1,edge=clamp(x+side*(gap+13)-(side<0?tw:0),2,w-tw-2);
          candidates.unshift([edge,y+side*th*.9-th/2],[edge,y+side*th*1.55-th/2]);
        }
        if(dense||point.live)candidates.push([center,y+gap],[x+gap,y-th/2],[x-gap-tw,y-th/2],
          [x-fw/2,y-th-gap],[x-tw+fw/2,y+gap]);
        const fits=candidates.filter(([l,b])=>l>=2&&l+tw<=w-2&&b>=15&&b+th<=h-24&&
          !collision(l,b,l+tw,b+th)&&!coversLive(l,b,l+tw,b+th));
        if(!fits.length)continue;
        let fit=fits[0],score=Infinity;
        if(dense&&!point.featured)for(const candidate of fits){
          const cost=crowd(candidate[0],candidate[1],tw);
          if(cost<score){fit=candidate;score=cost}
        }
        if(dense&&!point.featured&&!point.live&&score>7+3600/w)continue;
        const [left,top]=fit;
        used.push([left,top,left+tw,top+th]);named.add(key);
        point.paired=true;if(!point.live)dot(x,y,false,false);
        ctx.strokeStyle='#d6edff99';ctx.lineWidth=.8;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(clamp(x,left,left+tw),clamp(y,top,top+th));ctx.stroke();
        ctx.save();ctx.shadowColor='#000a1d';ctx.shadowBlur=3;ctx.shadowOffsetY=1;
        if(strengthen&&ctx.strokeText){
          ctx.strokeStyle='#fff';ctx.lineWidth=.32;
          ctx.strokeText(text,left+fw+5,top+font+1);
          if(second)ctx.strokeText(second,left+fw+5,top+2*font+3);
        }
        ctx.fillStyle='#fff';ctx.fillText(text,left+fw+5,top+font+1);
        if(second)ctx.fillText(second,left+fw+5,top+2*font+3);
        ctx.restore();
        if(fw)paintFlag(p.country,left+1,top+2,fw);
        if(used.length>=budget)break;
      }
      if(labels&&points.length){
        const width=clamp(Math.round(w/24),12,22),height=width*.6;
        const pins=[],cellX=width+1,cellY=height+1,cols=Math.ceil(w/cellX)+2;
        const occupied=new Uint16Array(cols*(Math.ceil(h/cellY)+2));
        const across=width/2+opt.dot+1,below=height+2*opt.dot+2;
        const offsets=[[0,-1],[0,below-1],[across,below/2-1],[-across,below/2-1],
          [-across+2,-1],[across-2,-1],[-across+2,below-1],[across-2,below-1],
          [0,-height-3],[0,below+height+1],[width+3,0],[-width-3,0]];
        const extraOffsets=[...offsets,[-width-2,-height-2],[width+2,-height-2],[-width-2,below+height+1],[width+2,below+height+1],
          [-1.65*width,-2],[1.65*width,-2],[0,below+height*2+2],[0,-height*2-3]];
        for(let j=0;j<points.length;j++){
          const {x,y,p,depth}=points[j];
          if(!tiles.has(p.country)||x<0||x>w||y<0||y>h||points[j].paired)continue;
          for(const [dx,dy] of (points[j].live||p.country==='KE'||p.country==='TZ'?extraOffsets:offsets)){
            const l=x-width/2+dx,bottom=y-opt.dot+dy,top=bottom-height;
            if(l<1||top<2||l+width>w-1||bottom>h-23||coversLive(l,top,l+width,bottom))continue;
            const cell=1+Math.floor(l/cellX)+(1+Math.floor(top/cellY))*cols;
            let clash=false;
            for(let row=-1;row<=1&&!clash;row++)for(let col=-1;col<=1;col++){
              const other=pins[occupied[cell+row*cols+col]-1];
              if(other&&Math.abs(other.l-l)<cellX&&Math.abs(other.top-top)<cellY){clash=true;break}
            }
            if(clash||collision(l,top,l+width,bottom))continue;
            occupied[cell]=pins.push({l,top,code:p.country});
            points[j].paired=true;if(!points[j].live)dot(x,y,false,false);
            if(dx||dy){
              ctx.strokeStyle='#ffffff77';ctx.lineWidth=.55;
              ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,top+height/2);ctx.stroke();
            }
            break;
          }
        }
        for(const pin of pins)paintFlag(pin.code,pin.l,pin.top,width);
      }
      // City ripples are decorative. Only recorded loads enter the statistics.
      if(!tiny&&w>=96&&(opt.pulse??5)>0&&(previewPlaying||(!opt.static&&!reduced))){
        const ripple=(x,y,phase,real)=>{
          const radius=opt.dot+1+(opt.radius??clamp(w/25,7,18))*phase;
          ctx.globalAlpha=1-phase**3;
          ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);
          ctx.strokeStyle='#00102566';ctx.lineWidth=real?3.7:2.8;ctx.stroke();
          ctx.strokeStyle='#fff';ctx.lineWidth=real?2.5:1.6;ctx.stroke();
        };
        const now=t*(opt.pulse??5)/9200;
        if(dense&&points.length){
          const count=Math.min(points.length,clamp(Math.round(w/19),6,36));
          const taken=[];
          for(let i=0;i<count;i++){
            const clock=now+i*.618034;
            const cycle=Math.floor(clock),wave=waves[i],current=wave?.cycle===cycle&&byPlace.get(wave.place);
            if(current&&(!labels||current.paired)&&current.depth>.09){
              taken.push(current);ripple(current.x,current.y,clock%1,false);continue;
            }
            const start=(i*43+cycle*23)%points.length;
            for(let k=0;k<14;k++){
              const {x,y,live,depth,p}=points[(start+k*7)%points.length];
              if(live||(labels&&!byPlace.get(p)?.paired)||depth<.18||x<3||x>w-3||y<10||y>h-18||collision(x-3,y-3,x+3,y+3)||
                taken.some(p=>(p.x-x)**2+(p.y-y)**2<225))continue;
              waves[i]={cycle,place:p};taken.push({x,y});ripple(x,y,clock%1,false);break;
            }
          }
        }
        if(!data.stale&&!data.offline)liveDots.forEach(({x,y},i)=>{
          ctx.globalAlpha=1;ctx.fillStyle=opt.recent||opt.color;ctx.strokeStyle='#fff';ctx.lineWidth=1.1;
          ctx.beginPath();ctx.arc(x,y,opt.dot,0,Math.PI*2);ctx.fill();ctx.stroke();
          for(const offset of [0,.5])ripple(x,y,(now+i*.317+offset)%1,true);
        });
        ctx.globalAlpha=1;
      }
    }
    raf=requestAnimationFrame(tick);
    return {update,setDotSize,setPreview(on){
      if(!opt.preview)return;
      previewPlaying=on;changed=true;prev=0;
      if(!on){lon=32;waves.length=0}
    },appearance(theme,dot,color){
      if(Object.hasOwn(textures,theme))opt.theme=theme;
      if(color)opt.color=color;
      if(dot)setDotSize(dot);
      changed=true;
    },destroy(){cancelAnimationFrame(raf);observer.disconnect();box.remove()}};
  }
  window.RM={textures,live,mount,subscribe,demo,empty};
})();
