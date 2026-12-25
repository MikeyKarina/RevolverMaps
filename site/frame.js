(() => {
  const q=new URLSearchParams(location.search),id=q.get('i');
  if(!/^[a-f0-9]{24}$/.test(id))return;
  const opt={kind:q.get('kind'),stats:'/?target=stats&i='+id,theme:q.get('theme'),counter:q.get('counter')!=='0',
    labels:q.get('labels')!=='0',speed:Math.max(-15,Math.min(15,Number(q.get('rs')??3))),
    dot:Math.max(1,Math.min(6,Number(q.get('dot'))||2))};
  if(/^[a-f0-9]{6}$/i.test(q.get('c')))opt.color='#'+q.get('c');
  if(/^[a-f0-9]{6}$/i.test(q.get('bg')))opt.bg='#'+q.get('bg');
  const w=RM.mount(document.getElementById('widget'),opt,RM.empty());
  RM.subscribe(id,true,w.update);
})();
