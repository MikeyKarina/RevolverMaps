import {randomUUID} from 'node:crypto';
import {configured,db} from './db.js';
import {persistent,readPrivate,changePrivate} from './private.js';

const memory={};
const key='rm:reviews';
async function rows(publicOnly=false){
  if(configured)return JSON.parse(await db('GET',key))||{};
  return persistent?(await readPrivate('reviews',publicOnly?30000:0)).value:memory;
}
async function change(fn){
  if(persistent)return changePrivate('reviews',fn);
  if(!configured)return fn(memory);
  const previous=await db('GET',key);
  const state=JSON.parse(previous)||{};
  if(!fn(state))return false;
  return Number(await db('EVAL',"if (redis.call('GET',KEYS[1]) or '')~=ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);return 1",1,key,previous||'',JSON.stringify(state)))===1;
}
async function list(publicOnly){
  return Object.values(await rows(publicOnly)).sort((a,b)=>b.created-a.created)
    .filter(r=>!publicOnly||r.status==='approved')
    .map(r=>publicOnly?{name:r.share?r.author:'Member',text:r.text,rating:r.rating,created:r.created}:r);
}
async function submit(author,{rating,text,share,website}){
  if(!Number.isInteger(rating)||rating<1||rating>5||typeof text!=='string'||website)return false;
  text=text.trim();
  if(text.length<10||text.length>500||/[\x00-\x08\x0b-\x1f<>@]|https?:|www\.|(.)\1{12}/i.test(text))return false;
  return change(data=>{
    const k='member:'+author;
    if(data[k]||Object.keys(data).length>=1000)return false;
    data[k]={id:randomUUID(),author,rating,text,share:share===true,created:Date.now(),status:'pending'};
    return true;
  });
}
async function moderate({id,status,previous}){
  if(!['approved','rejected','pending'].includes(status))return false;
  return change(data=>{
    const item=Object.values(data).find(r=>r.id===id);
    if(!item||item.status!==previous||status===previous)return false;
    item.status=status;item.updated=Date.now();return true;
  });
}

export {list,submit,moderate};
