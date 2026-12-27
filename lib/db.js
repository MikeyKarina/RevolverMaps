const url=process.env.UPSTASH_REDIS_REST_URL||process.env.KV_REST_API_URL;
const token=process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN;
export const configured=Boolean(url&&token);
export async function batch(commands){
  if(!configured)throw Error('Storage missing');
  const r=await fetch(url.replace(/\/$/,'')+'/pipeline',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(commands),signal:AbortSignal.timeout(8000),redirect:'error'
  });
  if(!r.ok)throw Error('Storage connection failed');
  const results=await r.json();
  if(!Array.isArray(results)||results.some(x=>x.error))throw Error('Storage command failed');
  return results.map(x=>x.result);
}
export async function db(...cmd){return (await batch([cmd]))[0]}
export function reply(res,code,obj){
  if(!res.hasHeader('Cache-Control'))res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.statusCode=code;res.end(JSON.stringify(obj));
}
export const keyOK=id=>typeof id==='string'&&/^(home|[0-9a-f]{24})$/.test(id);
export function point(headers){
  const get=k=>headers['x-vercel-ip-'+k];
  if(!get('latitude')||!get('longitude'))return '';
  const lat=Number(get('latitude')),lon=Number(get('longitude'));
  if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))return '';
  function clean(k,max){
    try{return decodeURIComponent(get(k)||'').replace(/[^ \p{L}\p{M}\d.'’-]/gu,'').slice(0,max)}
    catch{return ''}
  }
  const country=clean('country',2).toUpperCase();
  return JSON.stringify({city:clean('city',50)||country||'Unknown',region:clean('country-region',12),country,
    lat:Math.round(lat*10)/10,lon:Math.round(lon*10)/10});
}
// A single atomic operation increments counters, bounds location history and prunes old hours.
const hit=`
local id,now,hour,place,country,host,nonce=unpack(ARGV)
local ttl=31536000
if id~='home' and string.sub(id,1,4)~='de00' and redis.call('EXISTS',KEYS[1])==0 and redis.call('SISMEMBER',KEYS[11],id)==0 then return -1 end
if nonce~='' and not redis.call('SET',KEYS[10],1,'NX','EX',180) then return 0 end
if host~='' then
  redis.call('ZINCRBY',KEYS[9],1,host)
  redis.call('ZREMRANGEBYRANK',KEYS[9],0,-101)
  redis.call('EXPIRE',KEYS[9],ttl)
end
redis.call('INCR',KEYS[1])
redis.call('INCR',KEYS[5])
redis.call('ZADD',KEYS[6],now,id)
redis.call('ZREMRANGEBYSCORE',KEYS[6],0,now-ttl*1000)
for _,key in ipairs({KEYS[2],KEYS[7]}) do
  redis.call('HINCRBY',key,hour,1)
  if redis.call('HLEN',key)>168 then
    for _,h in ipairs(redis.call('HKEYS',key)) do
      if tonumber(h)<tonumber(hour)-167 then redis.call('HDEL',key,h) end
    end
  end
end
if place~='' then
  redis.call('ZADD',KEYS[3],now,place)
  redis.call('HINCRBY',KEYS[4],place,1)
  local expired=redis.call('ZRANGE',KEYS[3],0,-1001)
  for _,p in ipairs(expired) do
    redis.call('ZREM',KEYS[3],p)
    redis.call('HDEL',KEYS[4],p)
  end
end
redis.call('ZINCRBY',KEYS[8],1,country)
for i=1,4 do redis.call('EXPIRE',KEYS[i],ttl) end
return 1`;
export function hourList(pairs,n=24,now=Date.now()){
  const values=new Map();
  for(let i=0;i<pairs.length;i+=2)values.set(Number(pairs[i]),Number(pairs[i+1]));
  return Array.from({length:n},(_,i)=>values.get(Math.floor(now/3600000)-n+1+i)||0);
}
export async function readMap(id,headers){
  const prefix='rm:'+id+':';
  const names=['total','hours','recent','counts'].map(k=>prefix+k);
  const now=Date.now(),cmd=[];
  if(headers){
    const loc=point(headers);
    const code=headers['x-vercel-ip-country'];
    const country=/^[A-Z]{2}$/.test(code)?code:'Unknown';
    const supplied=String(headers['x-rm-host']||'').toLowerCase();
    const host=/^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/.test(supplied)?supplied:'';
    const nonce=/^[a-f0-9]{32}$/.test(headers['x-rm-load'])?headers['x-rm-load']:'';
    cmd.push(['EVAL',hit,11,...names,'rm:all','rm:maps','rm:hours','rm:countries',prefix+'hosts',prefix+'load:'+nonce,'rm:issued',id,now,Math.floor(now/3600000),loc,country,host,nonce]);
  }
  cmd.push(['GET',names[0]],['HGETALL',names[1]],['ZREVRANGE',names[2],0,999],['HGETALL',names[3]]);
  const result=await batch(cmd);
  if(headers&&Number(result[0])===-1)return {configured:false,invalid:true};
  const [total,hours,recent,counts]=result.slice(-4);
  const lookup=new Map();
  for(let i=0;i<counts.length;i+=2)lookup.set(counts[i],Number(counts[i+1]));
  return {configured:true,total:Number(total),hours:hourList(hours,24,now),
    places:recent.map(s=>({...JSON.parse(s),count:lookup.get(s)||1}))};
}
export async function history(entry){
  if(configured)await batch([['LPUSH','rm:history',JSON.stringify({...entry,time:new Date().toISOString()})],['LTRIM','rm:history',0,335]]);
}
