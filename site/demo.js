(()=>{
  const $=s=>document.querySelector(s);
  const url=new URL(location.href);
  let id=url.searchParams.get('i');
  if(!/^de00[0-9a-f]{20}$/.test(id)){
    id='de00'+Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>n.toString(16).padStart(2,'0')).join('');
    url.searchParams.set('i',id);history.replaceState(null,'',url);
  }
  const invitation=(DEMO.publisher||location.origin)+'/example.html?i='+id;
  $('#open').href=$('#link').value=invitation;
  $('#link').onclick=e=>e.target.select();
  $('#stats').href='/?target=stats&i='+id;
  if(window.qrcode){
    const qr=qrcode(0,'M');qr.addData(invitation);qr.make();
    $('#qr').innerHTML=qr.createSvgTag({cellSize:5,margin:20,scalable:true});
  }
  if(DEMO.publisher)$('#help').textContent='Use the same Wi-Fi network. On the example site, select a city to place your flag or join without a location. Only widget loads count.';
  if(['127.0.0.1','localhost'].includes(new URL(invitation).hostname)){
    $('#qr').hidden=true;
    $('#invite p').textContent='Open the example website in a second tab on this computer.';
    $('#help').textContent='Choose a city on the example site or join without a location. For a phone demo on trusted Wi-Fi, run npm run demo.';
  }
  const globe=RM.mount($('#screen'),{stats:$('#stats').href,speed:4,label:'lightRound',color:'#fa181b',dot:3},RM.empty());
  RM.subscribe(id,false,data=>{
    globe.update(data);
    $('#signal').dataset.on=String(!data.offline&&!data.stale);
    $('#signal').textContent=data.offline?'Unable to connect':data.stale?'Reconnecting…':'Live · '+new Date().toLocaleTimeString();
    $('#total').textContent=data.offline?'–':data.total.toLocaleString();
    $('#mode').textContent=data.temporary?(DEMO.publisher?'In memory on this computer · selected locations':'Temporary server memory · counts may reset or differ between instances'):'Shared visitor storage · approximate locations';
    const list=$('#places');list.replaceChildren();
    if(!data.places.length)list.textContent=data.total?'No locations supplied yet.':'Waiting for the first visitor.';
    for(const p of data.places.slice(0,4)){
      const row=document.createElement('li');
      if(/^[A-Z]{2}$/.test(p.country)){
        const flag=document.createElement('img');flag.src='flags/'+p.country.toLowerCase()+'.svg';flag.alt=p.country;flag.onerror=()=>flag.remove();row.append(flag);
      }
      const n=document.createElement('b');n.textContent=p.count.toLocaleString();row.append(p.city+' · '+p.country,n);list.append(row);
    }
  },2000);
})();
