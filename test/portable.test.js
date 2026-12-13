import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {discover} from '../catalog.js';
import {combine,seal,unseal,restore,loadOffice,exportNative} from '../portable.js';
import {createPreview} from '../preview.js';
import {analyze} from '../planner.js';

function fixture(){
  const home=mkdtempSync(join(tmpdir(),'office-'));
  const write=(rel,body)=>{
    const root=join(home,rel);
    mkdirSync(root,{recursive:true});
    const path=join(root,'SKILL.md');
    writeFileSync(path,body);
    return path;
  };
  const path=write('.agents/skills/example','---\nname: proof-reader\ndescription: Read the manuscript.\n---\nUnique private method');
  const enabled={path,name:'proof-reader',enabled:true};
  const catalog=discover(home,[enabled]);
  const person=catalog.agents.find(a=>a.sourceName==='proof-reader');
  person.alias='Ada Reed';
  return {home,write,catalog,enabled,person};
}
test('runtime scope and switches override stale directories and reject unexpected paths',()=>{
  const {home,write,enabled}=fixture();
  const off=write('.agents/skills/old','old');
  const other=write('outside','other');
  const c=discover(home,[enabled,{path:off,name:'old',enabled:false},{path:other,name:'outside',enabled:true}]);
  assert.deepEqual(c.skills.filter(s=>s.providers.includes('codex')).map(s=>s.name),['proof-reader']);
  assert.ok(!JSON.stringify(c).includes(home.replaceAll('\\','\\\\')));
});
test('authenticated recovery starts locked and rejects tampering and a different key before writing',()=>{
  const {home,catalog}=fixture();
  const key=randomBytes(32),other=randomBytes(32);
  const snapshot={catalog,files:[]},bytes=seal(snapshot,key);
  assert.ok(!bytes.includes('Unique private method'));
  assert.notDeepEqual(bytes,seal(snapshot,key));
  assert.throws(()=>unseal(bytes,other),/Cannot unlock/);
  for(const n of [0,12,25,bytes.length-1]){
    const copy=Buffer.from(bytes);copy[n]^=1;
    assert.throws(()=>unseal(copy,key),/Cannot unlock/);
  }
  writeFileSync(join(home,'office.pack'),bytes);
  const file=join(home,'recovery.key');
  writeFileSync(file,other);
  assert.throws(()=>restore(home,file),/Cannot unlock/);
  assert.equal(loadOffice(home),null);
  writeFileSync(file,key);
  restore(home,file);
  restore(home,file);
  assert.deepEqual(loadOffice(home),catalog);
  assert.ok(!JSON.stringify(createPreview().state()).includes('Unique private method'));
});
test('aliases support both names and live edits while respecting explicit disablement',()=>{
  const {home,catalog,enabled,person}=fixture();
  const fresh={agents:[],guides:[],skills:[]};
  const c=combine(fresh,catalog);
  const personById=c.agents.find(a=>a.id===person.id);
  assert.equal(personById.name,'Ada Reed');
  assert.equal(personById.role,'Proof Reader');
  assert.equal(c.skills.find(s=>s.id===person.skill).alias,personById.name);
  for(const prompt of ['Ask Ada Reed','Use proof-reader']){
    assert.equal(analyze(prompt,c.agents,'','Auto').agents[0],person.id);
  }
  writeFileSync(enabled.path,'Updated method');
  const updated=combine(discover(home,[enabled]),catalog);
  assert.equal(updated.agents.find(a=>a.id===person.id).name,'Ada Reed');
  assert.ok(!JSON.stringify(updated).includes('Unique private method'));
  const disabled=combine(fresh,catalog,[{...enabled,enabled:false}]);
  assert.ok(!disabled.agents.some(a=>a.id===person.id));
  assert.ok(!disabled.skills.some(s=>s.id===person.skill));
});
test('optional file export stays inside a fresh staging directory and never overwrites',()=>{
  const home=mkdtempSync(join(tmpdir(),'office-staging-')),dest=join(home,'recovered');
  const entry={path:'.agents/skills/example/SKILL.md',content:Buffer.from('example').toString('base64')};
  for(const path of ['../outside','.agents/skills/../../outside','.agents/skills/a/..\\outside','.agents/skills/x/file:alt','.codex/config.toml','.agents/skills/x/CON']){
    assert.throws(()=>exportNative(dest,[entry,{...entry,path}]),/Unsafe/);
    assert.ok(!existsSync(dest));
  }
  exportNative(dest,[entry]);
  assert.equal(readFileSync(join(dest,entry.path),'utf8'),'example');
  assert.throws(()=>exportNative(dest,[entry]),{code:'EEXIST'});
});
test('public directory links every skill to a distinct person and supplies specific duties',()=>{
  const demo=createPreview(),c=demo.state();
  const task={prompt:'Ask me one question about the source set?',section:'Research',agents:[],skill:'',approval:true};
  assert.deepEqual(demo.preview(task).agents,['codex-research','claude-research']);
  const specialist=c.agents.find(a=>a.role==='Source checking · Review');
  assert.equal(demo.preview({...task,prompt:'Ask '+specialist.name+' to review the source set'}).agents[0],specialist.id);
  assert.equal(new Set(c.agents.map(a=>a.name)).size,c.agents.length);
  for(const s of c.skills){
    const a=c.agents.find(a=>a.variants?.includes(s.id));
    assert.equal(s.alias,a.name);
    assert.ok(a.instructions.includes(s.name));
    assert.equal(s.body,undefined);
  }
});
