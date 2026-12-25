import {configured,readMap,reply,keyOK} from '../lib/db.js';
export default async function visits(req,res){
  const id=new URL(req.url,'https://example.invalid').searchParams.get('i');
  if(!keyOK(id))return reply(res,400,{error:'Invalid map'});
  if(!['POST','GET'].includes(req.method))return reply(res,405,{});
  if(!configured)return reply(res,200,{configured:false});
  if(req.method==='POST'&&req.headers['sec-fetch-site']==='cross-site')return reply(res,403,{});
  try{
    const data=await readMap(id,req.method==='POST'?req.headers:null);
    if(req.method==='GET')res.setHeader('Cache-Control','public, max-age=0, s-maxage=10, stale-while-revalidate=15');
    return reply(res,200,data)
  }
  catch{return reply(res,503,{error:'Data unavailable'})}
}
