import {point,hourList} from './db.js';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

// Bounded, process-local memory for presentations without a connected database.
const maps=new Map(),instance=randomUUID();
let cities;
export function temporary(id,headers,now=Date.now()){
  for(const [k,v] of maps)if(now-v.last>12*3600000)maps.delete(k);
  const state=maps.get(id)||{total:0,hours:new Map(),places:new Map(),loads:new Map(),hosts:new Map()};
  if(headers){
    const nonce=headers['x-rm-load'];
    for(const [k,t] of state.loads)if(now-t>=180000)state.loads.delete(k);
    if(!nonce||!state.loads.has(nonce)){
      if(/^[a-f0-9]{32}$/.test(nonce)){
        if(state.loads.size>=1000)state.loads.delete(state.loads.keys().next().value);
        state.loads.set(nonce,now);
      }
      const host=headers['x-rm-host'];
      if(/^[a-z0-9.-]{1,253}$/i.test(host||'')&&(state.hosts.size<100||state.hosts.has(host)))state.hosts.set(host,(state.hosts.get(host)||0)+1);
      state.last=now;state.total++;
      const hour=Math.floor(now/3600000);
      state.hours.set(hour,(state.hours.get(hour)||0)+1);
      for(const h of state.hours.keys())if(h<hour-167)state.hours.delete(h);
      let key=point(headers);
      if(!process.env.VERCEL&&process.env.DEMO_LAN==='1'&&/^\d{1,3}$/.test(headers['x-rm-area'])){
        cities??=JSON.parse(readFileSync(new URL('../site/cities.json',import.meta.url),'utf8'));
        const city=cities[Number(headers['x-rm-area'])];
        if(city)key=JSON.stringify({...city,region:'Selected'});
      }
      if(key){
        const count=(state.places.get(key)||0)+1;
        state.places.delete(key);state.places.set(key,count);
        if(state.places.size>1000)state.places.delete(state.places.keys().next().value);
      }
      maps.delete(id);maps.set(id,state);
      if(maps.size>200)maps.delete(maps.keys().next().value);
    }
  }
  return {configured:true,temporary:true,instance,total:state.total,hours:hourList([...state.hours].flat(),24,now),
    places:[...state.places].reverse().map(([key,count])=>({...JSON.parse(key),count}))};
}

export function overview(id,offset=0){
  if(id)return {hosts:[...maps.get(id)?.hosts||[]]};
  const hours=Array(168).fill(0),countries=new Map(),rows=[];
  let total=0;
  for(const [key,state] of maps){
    const d=temporary(key,null);
    if(!d.total)continue;
    rows.push({id:key,total:d.total});total+=d.total;
    hourList([...state.hours].flat(),168).forEach((h,i)=>hours[i]+=h);
    for(const p of d.places)if(p.country)countries.set(p.country,(countries.get(p.country)||0)+p.count);
  }
  return {temporary:true,total,hours,countries:[...countries].flat(),num:rows.length,maps:rows.reverse().slice(offset,offset+50),events:[]}
}
