import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {files,targets,revision,candidate,compile,checkRule} from '../lib/replica.js';
import {temporary} from '../lib/temporary.js';

const base=Object.fromEntries(files.map(f=>[f,readFileSync(new URL('../site/'+f,import.meta.url),'utf8')]));
test('Every automatic release enables one distinct feature',()=>{
  let doc=revision();
  for(const [key] of targets){
    const p=candidate(doc,'replica',null,base);
    assert.deepEqual(p.changes.features,[key]);
    doc=p.next;
    compile(base,doc);
  }
  assert.equal(candidate(doc,'replica',null,base),null);
});
test('Source edits require review, and only matching public files can change',()=>{
  const before=base['style.css'].slice(0,160);
  const proposal={title:'Test',summary:'Test edit',rules:[],patches:[{file:'style.css',before,after:before+' '}]};
  assert.throws(()=>candidate(revision(),'replica',proposal,base));
  const doc=candidate(revision(),'review',proposal,base).next;
  assert.equal(compile(base,doc)['style.css'],before+' '+base['style.css'].slice(before.length));
  proposal.patches[0].file='api/admin.js';
  assert.throws(()=>candidate(revision(),'review',proposal,base));
  assert.throws(()=>checkRule({page:'home',kind:'paragraph',target:'end',key:'text',value:'<script>'}));
});
test('Live memory isolates maps, ignores duplicate retries and expires inactive maps',()=>{
  const now=Date.now(),a='one',b='two';
  const headers={'x-rm-load':'a'.repeat(32),'x-vercel-ip-country':'KE','x-vercel-ip-city':'Nairobi','x-vercel-ip-latitude':'-1.29','x-vercel-ip-longitude':'36.82'};
  assert.equal(temporary(a,headers,now).total,1);
  assert.equal(temporary(a,headers,now+500).total,1);
  assert.equal(temporary(b,null,now+600).total,0);
  const result=temporary(a,{},now+700);
  assert.equal(result.total,2);
  assert.equal(result.places.length,1);
  assert.equal(result.places[0].country,'KE');
  assert.equal(temporary(a,null,now+13*3600000).total,0);
});
