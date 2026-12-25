const $=s=>document.querySelector(s),stage=EDITION.stage;
let loaded=false;
let offset=0,selected='',chart,detailChart;
const msg=text=>$('#notice').textContent=text;
async function call(action,values={}){
  const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...values})});
  const d=await r.json();
  if(r.status===401)location.reload();
  if(!r.ok)throw Error(d.error);
  return d;
}
function table(selector,head,rows){
  const t=$(selector);t.replaceChildren();
  const line=t.createTHead().insertRow();
  for(const name of head){const th=document.createElement('th');th.textContent=name;line.append(th)}
  const body=t.createTBody();
  for(const values of rows){
    const r=body.insertRow();
    for(const v of values)r.insertCell().append(v instanceof Node?v:document.createTextNode(String(v)));
  }
  if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=head.length;cell.textContent='No records yet.'}
}
function exportCSV(rows){
  const data=rows.map(row=>row.map(s=>'"'+String(s).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/csv'}));a.download=selected+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function detail(id){
  selected=id;
  const r=await fetch('/api/visits?i='+id);if(!r.ok)throw Error('Map unavailable.');
  const d=await r.json();if(selected!==id)return;
  $('#detail').hidden=false;$('#maptitle').textContent=id+' · '+d.total+' visits';
  $('#view').href='/?target=stats&i='+id;
  detailChart?.destroy();detailChart=RM.mount($('#detailchart'),{kind:'chart',stats:$('#view').href},d);
  const headers=['City','Region','Country','Visits'],rows=d.places.map(p=>[p.city,p.region,p.country,p.count]);
  table('#places',headers,rows);
  $('#csv').hidden=stage<2;$('#csv').onclick=()=>exportCSV([headers,...rows]);
}
async function refresh(){
  try{
    const d=await call('dashboard',{offset});
    $('#login').hidden=true;$('#dashboard').hidden=false;
    $('#summary').textContent='Mike · Updated '+new Date().toLocaleTimeString();
    const sum=a=>a.reduce((a,b)=>a+b,0),last=sum(d.hours.slice(-24));
    $('#numbers').replaceChildren();
    for(const [name,value] of [['All visits',d.total],['Last 24 hours',last],['Active maps',d.num],['Countries',d.countries.length/2]]){
      const item=document.createElement('div'),n=document.createElement('strong');n.textContent=value.toLocaleString();item.append(n,name);$('#numbers').append(item);
    }
    let trend=stage>=3?'Previous 24 hours: '+sum(d.hours.slice(-48,-24))+' visits. ':'';
    if(stage>=4&&sum(d.hours))trend+='Weekly peak: '+Math.max(...d.hours)+' visits at '+new Date((Math.floor(Date.now()/3600000)-167+d.hours.indexOf(Math.max(...d.hours)))*3600000).toUTCString();
    $('#trend').textContent=trend;
    const daily={total:d.total,hours:d.hours.slice(-24),places:[]};
    if(chart)chart.update(daily);else chart=RM.mount($('#traffic'),{kind:'chart',stats:'#maps'},daily);
    const pairs=[];
    for(let i=0;i<d.countries.length;i+=2){
      const [code,n]=d.countries.slice(i,i+2);
      const row=[code,n];
      if(stage>=6)row.push((n*100/Math.max(1,d.total)).toFixed(1)+'% of all traffic');
      pairs.push(row);
    }
    table('#countries',stage>=6?['Country','Visits','Share']:['Country','Visits'],pairs);
    table('#maps',['Widget ID','Visits'],d.maps.map(m=>{
      const b=document.createElement('button');b.textContent=m.id;b.onclick=()=>detail(m.id).catch(e=>msg(e.message));return [b,m.total];
    }));
    $('#prev').disabled=offset===0;$('#next').disabled=offset+50>=d.num;
    $('#settings').textContent='Scheduler secret '+(d.automation?'present':'missing')+' · Current build '+EDITION.time;
    if(!loaded||!$('#prefs').open)await loadSettings();
    $('#stage').textContent=EDITION.notes.at(-1);
    table('#events',['Time','Build','Email','Update'],d.events.map(e=>[new Date(e.time).toLocaleString(),e.status,e.email,e.message]));
    if(selected)await detail(selected);
  }catch(e){msg(e.message)}
}
for(const name of ['login','change']){
  const form=$('#'+name);
  form.onsubmit=async e=>{
    e.preventDefault();msg('');
    try{await call(name,{username:'Mike',...Object.fromEntries(new FormData(form))});form.reset();if(name==='change')msg('Password updated.');await refresh()}
    catch(err){msg(err.message)}
  };
}
$('#logout').onclick=async()=>{await call('logout');location.reload()};
$('#reload').onclick=refresh;
$('#prev').onclick=()=>{offset=Math.max(0,offset-50);refresh()};
$('#next').onclick=()=>{offset+=50;refresh()};
window.addEventListener('DOMContentLoaded',()=>call('state').then(d=>{
  if(d.signedIn)return refresh();
  $('#login').hidden=false;$('#first').hidden=!d.setup;
  $('#first').querySelectorAll('input').forEach(i=>i.required=d.setup);
}).catch(e=>msg(e.message)));
setInterval(()=>{if(!document.hidden&&!$('#dashboard').hidden)refresh()},30000);
