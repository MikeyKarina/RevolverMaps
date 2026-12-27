(async()=>{
  const id=new URLSearchParams(location.search).get('i');
  if(!/^[a-f0-9]{24}$/.test(id)){document.querySelector('#caption').textContent='Open the link from a live globe session.';return}
  const load=area=>{
    const script=document.createElement('script');
    script.src=(DEMO.maps||location.origin)+'/widget.js?i='+id+'&kind=globe&s=0&dot=3&label=lightRound'+(area?'&area='+area:'');
    script.referrerPolicy='origin';script.async=true;document.querySelector('#embed').append(script);
  };
  if(!DEMO.publisher)return load('');
  const form=document.querySelector('form'),select=form.querySelector('select');
  document.querySelector('#caption').textContent='This local demonstration counts a real widget load. An optional city you select will appear on the public map.';
  try{
    const cities=await (await fetch('/cities.json')).json();
    cities.forEach(({city,country},i)=>select.append(new Option(city+' · '+country,String(i))));
  }catch{}
  form.hidden=false;form.onsubmit=e=>{e.preventDefault();form.hidden=true;load(select.value)};
})();
