import {reply} from '../lib/db.js';
export default function ip(req,res){
  const ip=(req.headers['x-real-ip']||req.headers['x-forwarded-for']||'').split(',')[0].trim();
  return reply(res,200,{ip:/^[0-9a-f:.]+$/i.test(ip)?ip:null});
}
