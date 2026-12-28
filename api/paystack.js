import {settings,webhook} from '../lib/billing.js';
import {extend} from './account.js';

// Use a Web Request to verify the exact bytes Paystack signed.
export default {
  async fetch(request){
    const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
    if(request.method!=='POST')return reply(405);
    const conf=settings();
    if(!conf)return reply(404);
    try{
      const max=256*1024;
      if(Number(request.headers.get('content-length'))>max)return reply(413);
      const raw=Buffer.from(await request.arrayBuffer());
      if(raw.length>max)return reply(413);
      return reply(await webhook(raw,request.headers,conf,extend));
    }catch{return reply(503)}
  }
};
