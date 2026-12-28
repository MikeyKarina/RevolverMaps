import {mapPaused} from './account.js';
import admin from './admin.js';
import {temporary} from '../lib/temporary.js';
import {configured,readMap,reply,keyOK} from '../lib/db.js';
export default async function visits(req,res){
  if(new URL(req.url,'https://localhost').searchParams.get('fn')==='admin')return admin(req,res);
  const id=new URL(req.url,'https://example.invalid').searchParams.get('i');
  if(!keyOK(id))return reply(res,400,{error:'Invalid map'});
  if(!['POST','GET'].includes(req.method))return reply(res,405,{});

  if(req.method==='POST'&&req.headers['sec-fetch-site']==='cross-site'&&req.headers.origin!=='https://'+req.headers.host)return reply(res,403,{});
  try{
    const opts=new URL(req.url,'https://example.invalid').searchParams;
    const kind=opts.get('kind'),design=opts.get('design');
    if(await mapPaused(id,kind==='globe'?(design||kind):kind)){
      res.setHeader('Cache-Control','no-store');
      return reply(res,200,{paused:true});
    }
    if(!configured)return reply(res,200,temporary(id,req.method==='POST'?req.headers:null));
    const data=await readMap(id,req.method==='POST'?req.headers:null);
    if(req.method==='GET')res.setHeader('Cache-Control','public, max-age=0, s-maxage=2, stale-while-revalidate=2');
    return reply(res,200,data)
  }
  catch{return reply(res,503,{error:'Data unavailable'})}
}
