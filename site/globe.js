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
  texture.src = 'earth.png';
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
  const places = [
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
  ].map(([city,country,lat,lon],i)=>({city,country,lat,lon,count:116-i*2}));
  const demo = {sample:true,places,total:places.reduce((a,p)=>a+p.count,0),
    hours:[17,15,11,8,6,9,6,7,11,18,20,23,30,27,22,28,36,26,19,23,25,21,12,17]};
  function empty() {return {places:[],total:0,hours:Array(24).fill(0)}}
  async function subscribe(id,record,update) {
    if(id==='demo'||location.protocol==='file:') return update(demo);
    let first = true;
    async function read() {
      if (document.hidden && !first) return;
      try {
        const url='/api/visits?i='+encodeURIComponent(id);
        if(record&&first){
          const recorded=await fetch(url,{method:'POST',signal:AbortSignal.timeout(8000)});
          if(!recorded.ok)throw Error();
        }
        const res=await fetch(url,{signal:AbortSignal.timeout(8000)});
        first=false;
        if(!res.ok) throw Error();
        const data = await res.json();
        update(data.configured ? data : id==='home' ? demo : {...empty(),offline:true});
      } catch {
        first=false;
        update({...empty(),offline:true});
      }
    }
    await read();
    if(document.querySelector('#mode')?.textContent==='demo widget')return;
    setInterval(read,15000+Math.random()*3000);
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
      haze[i]=Math.round(142*(1-Z)**4);
    }
    return {lookup,light,haze};
  }
  function paint(ctx,frame,grid,longitude,theme) {
    const shift=Math.round(longitude*2048/360),out=frame.data;
    const {lookup,light,haze}=grid;
    for(let i=0,j=0;i<lookup.length;i++,j+=4){
      const q=lookup[i]; if(q<0)continue;
      const k=((q&~2047)+((q+shift)&2047))*4;
      let r=pixels[k],g=pixels[k+1],b=pixels[k+2];
      if(theme==='blue'){
        const land=b<g*1.18||r>110;
        r=land?84:6;g=land?169:52;b=land?212:96;
      } else if(theme==='silver'){r=g=b=(r+2*g+b)/4+24}
      const f=light[i]/219,h=haze[i];
      out[j]=r*f+h*.58;out[j+1]=g*f+h*.9;out[j+2]=b*f+h*1.3;out[j+3]=255;
    }
    ctx.putImageData(frame,0,0);
  }
  function mount(host,options={},data=demo) {
    const opt={kind:'globe',color:'#e63100',speed:3,labels:true,counter:true,theme:'earth',dot:2,stats:'?target=stats&i=demo',...options};
    host.replaceChildren();
    const flat=opt.kind==='map',chart=opt.kind==='chart',link=opt.kind==='link',tiny=opt.kind==='button';
    const box=document.createElement('div'),a=document.createElement('a');
    const style=box.style; style.cssText='width:100%;position:relative;overflow:hidden;font:12px Arial,sans-serif;color:#002442';
    if(opt.bg)style.background=opt.bg;
    host.append(box);
    a.href=opt.stats;a.target=window===parent?'_self':'_blank';a.rel='noopener';a.title='Open live statistics';
    a.style.cssText='color:inherit;font-weight:bold;position:absolute;bottom:2px;left:6px;text-decoration:none;text-shadow:0 0 3px white,0 0 4px white';
    if(link) {
      a.style.cssText='display:inline-block;color:#004680;font:bold 14px/28px Arial;text-decoration:underline';
      box.append(a);
      const update=d=>a.textContent='Visitor statistics · '+(d.offline?'Unavailable':d.total.toLocaleString()+' visits');
      update(data);return {update};
    }
    style.aspectRatio=flat||chart?'2':'1';
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const globe=document.createElement('canvas'),surface=globe.getContext('2d');
    canvas.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y';
    canvas.setAttribute('role','img');
    box.append(canvas,a);
    let lon=15,lat=16,zoom=1,drag,visible=true,raf,grid,frame,size,prev=0,changed=true;
    let paused=matchMedia('(prefers-reduced-motion: reduce)').matches || !opt.speed;
    let focused=false;
    const stop=document.createElement('button');
    const rotate=!flat&&!chart;
    function refresh(){
      stop.textContent=paused?'▶':'Ⅱ';
      stop.title=paused?'Rotate globe':'Pause rotation';
      stop.setAttribute('aria-label',stop.title);
    }
    if(rotate && !tiny && !opt.static){
      stop.style.cssText='position:absolute;bottom:1px;right:2px;cursor:pointer;background:#fff9;color:#174268;box-shadow:none;padding:2px;border:0;width:25px;height:24px;font:bold 14px Arial';
      stop.onclick=()=>{paused=!paused;refresh()};refresh();
      box.append(stop);
      canvas.style.cursor='grab';canvas.tabIndex=0;
      canvas.onpointerdown=e=>{
        drag={x:e.clientX,y:e.clientY,lon,lat};canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
      };
      canvas.onpointermove=e=>{
        if(!drag)return;
        lon=drag.lon-(e.clientX-drag.x)*150/canvas.clientWidth;
        lat=clamp(drag.lat+(e.clientY-drag.y)*120/canvas.clientWidth,-84,84);
        grid=null;changed=true;
      };
      canvas.onlostpointercapture=()=>{drag=null;canvas.style.cursor='grab'};
      canvas.ondblclick=()=>{zoom=zoom===1?1.5:1;changed=true};
      canvas.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))return;
        e.preventDefault();
        if(e.key===' ')stop.click();
        lon+=e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0;
        lat=clamp(lat+(e.key==='ArrowUp'?10:e.key==='ArrowDown'?-10:0),-84,84);grid=null;changed=true;
      };
    }
    function update(next) {
      data=next;changed=true;
      const p=data.places[0];
      if(p&&!data.sample&&!focused){lon=p.lon;lat=clamp(p.lat,-60,60);focused=true;grid=null}
      a.textContent=data.offline?'Stats unavailable':tiny?'':(opt.counter?data.total.toLocaleString()+' visits':'Stats');
      if(tiny){a.style.inset='0';a.setAttribute('aria-label','Open visitor statistics')}
      canvas.setAttribute('aria-label',(chart?'Hourly visits':flat?'Visitor map':'Interactive visitor globe')+
        (p?' · '+p.city:'')+(rotate?' · Drag to rotate, double-click to zoom':''));
    }
    update(data);
    const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting});
    observer.observe(host);
    function tick(t) {
      if(!box.isConnected){observer.disconnect();return}
      raf=requestAnimationFrame(tick);
      if(!pixels||!visible||t-prev<(drag?16:opt.static?180:40))return;
      const dt=Math.min(t-prev,100);prev=t;
      const w=box.clientWidth,h=box.clientHeight;
      if(!w||!h)return;
      const scale=Math.min(2,Math.max(1,devicePixelRatio));
      if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
        canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);changed=true;
      }
      if(!paused&&!drag&&rotate&&!opt.static){lon=(lon+dt*opt.speed/1000)%360;changed=true}
      if(!changed&&(chart||(!opt.labels&&opt.static)))return;
      ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
      const r=w*(tiny ? .46 : .425)*zoom,cx=w/2,cy=tiny?h/2:h*.48;
      if(chart){
        ctx.fillStyle='#f2f6fa';ctx.fillRect(0,0,w,h);
        const max=Math.max(1,...data.hours),bw=(w-16)/24;
        data.hours.forEach((n,i)=>{
          const bh=n/max*(h-50);ctx.fillStyle=i===23?opt.color:'#0d5087';
          ctx.fillRect(8+i*bw,h-25-bh,bw*.8,bh);
        });
        ctx.fillStyle='#002442';ctx.font='bold 12px Arial';ctx.fillText('Last 24 hours',7,16);
        ctx.textAlign='right';ctx.fillText('Peak: '+Math.max(...data.hours),w-8,16);ctx.textAlign='left';
        changed=false;return;
      } else if(flat){
        ctx.drawImage(texture,0,0,w,h);
        a.style.background='#ffffffdb';a.style.padding='2px';
      } else {
        const n=Math.min(560,Math.round(w*1.32));
        if(n!==size){size=n;globe.width=globe.height=n;frame=surface.createImageData(n,n);grid=null}
        if(!grid)grid=projection(n,lat);
        if(changed)paint(surface,frame,grid,lon,opt.theme);
        const halo=ctx.createRadialGradient(cx,cy,r*.94,cx,cy,r*1.115);
        halo.addColorStop(0,'#a8ddff');halo.addColorStop(.36,'#81caffc9');halo.addColorStop(1,'#a8ddff00');
        ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
        ctx.drawImage(globe,cx-r,cy-r,2*r,2*r);
      }
      changed=false;
      const points=[],u=Math.sin(lat*rad),v=Math.cos(lat*rad);
      for(const p of data.places){
        const l=(p.lon-lon)*rad,b=p.lat*rad,z=Math.cos(l)*Math.cos(b);
        const depth=z*v+Math.sin(b)*u;
        if(!flat&&depth<0)continue;
        const x=flat?(p.lon+180)*w/360:cx+r*Math.cos(b)*Math.sin(l);
        const y=flat?(90-p.lat)*h/180:cy-r*(Math.sin(b)*v-z*u);
        points.push({x,y,p,depth:flat?1:depth});
        ctx.fillStyle=opt.color;ctx.strokeStyle='#ffe4b4';ctx.lineWidth=.65;
        ctx.beginPath();ctx.arc(x,y,tiny?1:opt.dot,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      if(!opt.labels||tiny||w<142)return;
      const used=[];
      for(const {x,y,p,depth} of points){
        if(depth<.24||!p.city)continue;
        const font=clamp(Math.round(w/29),10,13);
        ctx.font='bold '+font+'px Arial';
        const text=(p.city+(p.region?', '+p.region:'')).slice(0,22),img=flag(p.country),fw=img?19:0;
        const tw=ctx.measureText(text).width+fw+10,th=font+7;
        const left=clamp(x-tw/2,1,w-tw-1),top=y-th-10;
        if(top<0||top+th>h-20||used.some(([a,b,c])=>Math.abs(b-top)<th+7&&left<c+5&&left+tw>a-5))continue;
        used.push([left,top,left+tw]);
        ctx.strokeStyle='#fff';ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(x,y-2);ctx.lineTo(x,top+th);ctx.stroke();
        ctx.globalAlpha=.85-.7*((t%1700)/1700);ctx.strokeStyle=opt.color;ctx.lineWidth=1.6;
        ctx.beginPath();ctx.arc(x,y,3+9*((t%1700)/1700),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
        ctx.fillStyle='#041326d9';ctx.fillRect(left,top,tw,th);
        ctx.fillStyle='white';ctx.fillText(text,left+5+fw,top+font+2);
        if(img?.naturalWidth)ctx.drawImage(img,left+4,top+3,15,11);
        if(used.length>=(w>300?3:1))break;
      }
    }
    raf=requestAnimationFrame(tick);
    return {update,destroy(){cancelAnimationFrame(raf);observer.disconnect();box.remove()}};
  }
  window.RM={mount,subscribe,demo,empty};
})();
