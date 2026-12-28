(() => {
  const q=new URLSearchParams(location.search),id=q.get('i');
  if(id!=='demo'&&!/^[a-f0-9]{24}$/.test(id))return;
  const opt={space:q.get('sky')!=='0',kind:q.get('kind')||'globe',stats:'/?target=stats&i='+id,theme:q.get('theme'),counter:(q.get('kind')||'globe')==='globe'?q.get('counter')==='1':q.get('counter')!=='0',
    labels:q.get('labels')!=='0',speed:Math.max(-15,Math.min(15,Number(q.get('rs')??3))),
    dot:Math.max(1,Math.min(10,Number(q.get('dot'))||3))};
  if(/^[a-f0-9]{6}$/i.test(q.get('c')))opt.color='#'+q.get('c');
  if(/^[a-f0-9]{6}$/i.test(q.get('bg')))opt.bg='#'+q.get('bg');
  for(const [k,min,max] of [['zoom',75,180],['tilt',-90,90],['brightness',30,160],['intensity',0,100],['blur',1,30],['radius',2,24],['pulse',0,10]]){
    const v=Number(q.get(k));if(q.has(k)&&Number.isFinite(v))opt[k]=Math.min(max,Math.max(min,v));
  }
  for(const k of ['land','sea','halo','recent'])if(/^#[0-9a-f]{6}$/i.test(q.get(k)))opt[k]=q.get(k);
  if(['Poppins','Montserrat','Raleway','Arial','Times','Palatino','Georgia','Verdana'].includes(q.get('font')))opt.font=q.get('font');
  if(['lightRound','light','darkRound','dark','outline','pin','two'].includes(q.get('label')))opt.label=q.get('label');
  if(['card','counter','flags'].includes(opt.kind)&&q.get('transparent')==='1')opt.bg='';
  const populated=id!=='demo'&&['globe','map',null].includes(opt.kind)&&q.get('sample')!=='0';
  const compose=d=>populated?{...d,backdrop:true,realPlaces:d.places.length,places:[...d.places,...RM.demo.places]}:d;
  const host=document.getElementById('widget');
  if(opt.kind==='globe'){
    host.style.cssText='width:min(100vw,100vh);width:min(100vw,100dvh);margin:auto';
    document.body.style.cssText='display:grid;min-height:100vh;min-height:100dvh;align-items:center';
    document.body.style.background=opt.space?'#020712':opt.bg||'transparent';
  }
  const w=RM.mount(host,opt,compose(RM.empty()));
  RM.subscribe(id,id!=='demo',d=>{
    let notice=document.getElementById('paused');
    if(d.paused){
      if(!notice){
        notice=document.createElement('div');notice.id='paused';notice.textContent='Visitor map paused';
        notice.style.cssText='position:fixed;inset:0;display:grid;place-items:center;color:#fff;background:#091426;font:500 14px system-ui';
        document.body.append(notice);
      }
      host.hidden=true;return;
    }
    if(notice&&d.offline)return;
    notice?.remove();host.hidden=false;w.update(compose(d))
  },undefined,host);
})();
