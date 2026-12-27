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
  const auto=c.phase==='replica',live=c.version===EDITION.revision;
  const done=c.goals.filter(g=>EDITION.features.includes(g.key)).length;
  $('#phase').textContent=auto?'Reconstruction in progress. Confirm completion below to require approval for future changes.':'Approval required · No new proposal goes live until Mike approves it.';
  $('#coverage').textContent=done+' of '+c.goals.length+' archive features in this build';
  table('#goals',['Area','Reference','Status'],c.goals.map(g=>[g.title,g.description,EDITION.features.includes(g.key)?'In this build':g.done?'Queued':'Remaining']));
  $('#finish').hidden=!auto||!live||done!==c.goals.length;
  $('#finish').onsubmit=async e=>{
    e.preventDefault();
    try{await call('finish',{version:c.version});await loadSettings();$('#decision').textContent='Approval is required for every future change.'}
    catch(err){$('#decision').textContent=err.message}
  };
  $('#current').textContent='Update emails '+(c.enabled?'enabled':'paused')+' · AI '+(c.develop?'enabled':'disabled')+' · '+c.title+(live?'':' · Queued or newly deployed. Reload to verify.');
  $('#pending').hidden=!c.pending;
  $('#undo').hidden=!c.rollbackCount||!!c.pending;
  $('#undo').onclick=async()=>{
    try{await call('rollback',{version:c.version});$('#decision').textContent='Previous version queued for the next rebuild.';await loadSettings()}
    catch(e){$('#decision').textContent=e.message}
  };
  table('#decisions',['Decision','Website change','Time'],c.log.map(l=>[l.vote,l.title,l.time]));
  if(c.pending){
    const p=c.pending;
    $('#subject').textContent=p.title;$('#explanation').textContent=p.summary;
    $('#source').textContent=typeof p.changes==='string'?p.changes:JSON.stringify(p.changes,null,2);
    $('#accept').disabled=auto||!live;
    for(const [sel,vote] of [['#accept','approve'],['#reject','reject']])$(sel).onclick=async()=>{
      try{
        await call('decide',{id:p.id,vote});
        $('#decision').textContent=vote==='approve'?'Approved for the next rebuild.':'Rejected. The current version stays live.';
        await loadSettings()
      }catch(e){$('#decision').textContent=e.message}
    };
  }
}
$('#config').onsubmit=async e=>{
  e.preventDefault();const form=e.target;
  try{
    await call('save',Object.fromEntries(new FormData(form)));form.reset();
    await loadSettings();$('#saved').textContent='Saved. Public changes appear on the next rebuild.';
  }catch(err){$('#saved').textContent=err.message}
};
