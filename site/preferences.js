async function loadSettings(){
  const c=await call('controls');
  const form=$('#config');
  for(const el of form.elements){
    if(!el.name)continue;
    if(el.type==='password')el.placeholder=c[el.name]?'Saved · leave empty to keep':'Not set';
    else if(el.type==='checkbox')el.checked=!!c[el.name];
    else el.value=c[el.name]||'';
  }
  loaded=true;
  $('#current').textContent='Rebuilds '+(c.enabled?'enabled':'paused')+' · Proposals '+(c.develop?'enabled':'disabled')+' · '+(c.approved?.title||'No approved module')+(c.pending?'':' · Nothing awaiting review');
  $('#pending').hidden=!c.pending;
  $('#undo').hidden=!c.approved;
  table('#decisions',['Decision','Module','Time'],c.log.map(l=>[l.vote,l.title,l.time]));
  if(c.pending){
    const p=c.pending;
    $('#subject').textContent=p.title;$('#explanation').textContent=p.summary;
    $('#source').textContent=p.code;$('#accept').disabled=true;
    runInsight($('#test'),p.code,RM.demo,ok=>$('#accept').disabled=!ok);
    for(const [sel,vote] of [['#accept','approve'],['#reject','reject']])$(sel).onclick=async()=>{
      try{
        await call('decide',{id:p.id,vote});
        $('#decision').textContent=vote==='approve'?'Approved for the next rebuild.':'Rejected. The current version stays live.';
        await loadSettings()
      }catch(e){$('#decision').textContent=e.message}
    };
  }
}
$('#undo').onclick=async()=>{
  try{await call('rollback');$('#decision').textContent='Previous version queued for the next rebuild.';await loadSettings()}
  catch(e){$('#decision').textContent=e.message}
};
$('#config').onsubmit=async e=>{
  e.preventDefault();const form=e.target;
  try{
    await call('save',Object.fromEntries(new FormData(form)));form.reset();
    await loadSettings();$('#saved').textContent='Saved. Public changes appear on the next rebuild.';
  }catch(err){$('#saved').textContent=err.message}
};
