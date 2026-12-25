import {test} from 'node:test';
import assert from 'node:assert/strict';
import {point,keyOK,hourList} from '../lib/db.js';
import {parseProposal} from '../lib/control.js';
import {report} from '../lib/updates.js';
import rebuild from '../api/rebuild.js';
test('allow only issued map ID formats',()=>{
  assert.equal(keyOK('home'),true);
  assert.equal(keyOK('ab'.repeat(12)),true);
  for(const v of ['__proto__','rm:all','../admin','demo',null])assert.equal(keyOK(v),false);
});
test('aggregate approximate geography without storing IP',()=>{
  const p=JSON.parse(point({'x-vercel-ip-city':'S%C3%A3o%20Paulo','x-vercel-ip-country':'BR','x-vercel-ip-latitude':'-23.552','x-vercel-ip-longitude':'-46.633','x-real-ip':'127.0.0.1'}));
  assert.deepEqual(p,{country:'BR',city:'São Paulo',lat:-23.6,lon:-46.6,region:''});
  assert.equal(point({}),'');
});
test('ignore stale counts and preserve large totals',()=>{
  assert.deepEqual(hourList(['0','20','99','10000000'],3,100*3600000),[0,10000000,0]);
  assert.match(report(10000000,[1,2],0,true)[0],/10,000,000/);
});
test('syntax check proposals without running them',()=>{
  const p=code=>parseProposal(JSON.stringify({title:'test',summary:'test',code}));
  assert.throws(()=>p('if('));
  assert.ok(p('throw Error("not executed")').id);
});
test('no scheduler access without an authorization header',async()=>{
  const res={setHeader(){},hasHeader(){return false},end(){}};
  await rebuild({method:'GET',headers:{}},res);
  assert.equal(res.statusCode,401);
});
