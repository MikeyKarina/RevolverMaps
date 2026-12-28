import {configured} from './db.js';
// This project shares a Blob token across environments. Never open the production namespace from a preview.
const sharedPreview=process.env.VERCEL_ENV==='preview';
export const persistent=!configured&&!sharedPreview&&!!process.env.BLOB_READ_WRITE_TOKEN;
const cache=new Map();
export async function readPrivate(key,ttl=0){
  if(sharedPreview)throw Error('Private storage unavailable on preview deployments');
  const item=cache.get(key);
  if(item&&item.time+ttl>Date.now())return item;
  const {get}=await import('@vercel/blob');
  const data=await get('mk/'+key+'.json',{access:'private',useCache:false});
  if(data&&(!data.blob?.etag||data.statusCode!==200))throw Error('Unexpected Blob result');
  const state={value:data?await new Response(data.stream).json():{},etag:data?.blob.etag,time:Date.now()};
  cache.set(key,state);return state;
}
export async function changePrivate(key,callback){
  const {put}=await import('@vercel/blob');
  const {value,etag}=await readPrivate(key);
  const draft=structuredClone(value);
  if(!callback(draft))return false;
  const saved=await put('mk/'+key+'.json',JSON.stringify(draft),{access:'private',contentType:'application/json',addRandomSuffix:false,
    ...(etag?{ifMatch:etag,allowOverwrite:true}:{allowOverwrite:false})});
  cache.set(key,{value:draft,etag:saved.etag,time:Date.now()});
  return true;
}
export async function memberRecord(k,ttl=5000){
  return (await readPrivate('members',ttl)).value[k]||null;
}
export async function writeMember(k,value,nx,prior){
  return changePrivate('members',records=>{
    if(nx&&records[k]||!nx&&prior!==records[k])return false;
    if(nx&&Object.keys(records).length>=100)return false;
    records[k]=value;return true;
  });
}
