import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Market} from '../market.js';
import {builtin,hash} from '../catalog.js';
import {populate} from '../roles.js';
import {demoProvider} from '../providers.js';
import {createRanker} from '../semantic.js';
import {indexDocuments,fuse} from '../rank.js';
import {classifyTask} from '../planner.js';
import {buildEvidence,rerank} from '../rerank.js';

const providers={codex:demoProvider(),claude:demoProvider()};
const input={prompt:'Build a React dashboard and a REST API and research competitors',approval:true,agents:[],section:'Auto',skill:''};
const methods=[
  ['react-best-practices','Frontend','React interfaces and component performance'],
  ['webhooks','Backend','Reliable webhook deliveries and retries'],
  ['release-check','General','Plan quality']
].map(([name,section,desc])=>({id:name,name,body:'---\nname: '+name+'\ndescription: >-\n  '+desc+'\n  with careful validation.\nlicense: example\n---\nInstructions',providers:['codex'],section}));
const catalog=populate(methods,builtin,[{id:'imported',imported:true,provider:'codex',name:'React dashboard',section:'Frontend',instructions:'React dashboard'}],new Map([['release-check','root']]),p=>p.endsWith('frontend-effects.md')?'Motion checks':'',hash);
function open(t,overrides={}){
  const m=new Market({filename:':memory:',providers,demo:true,catalog,...overrides});
  t.after(()=>m.close());
  return m;
}
test('multi-intent covers three departments and a different provider without starting any work',t=>{
  const m=open(t),p=m.preview(input);
  assert.deepEqual(p.routing.rooms,['Frontend','Backend','Research']);
  assert.equal(p.routing.method,'BM25');
  assert.ok(!p.agents.includes('imported'));
  assert.equal(m.agents.find(a=>a.id===p.agents[0]).skill,'react-best-practices');
  assert.equal(p.agents.at(-1),'claude-frontend');
  assert.equal(p.calls,p.agents.length+2);
  assert.equal(m.tasks.length,0);
  assert.throws(()=>m.create({...input,...p,agents:p.agents.toReversed()}),/changed/);
  assert.throws(()=>m.create({...input,...p,approval:false}),/changed/);
});
test('explicit section and team take precedence, offline and stale profiles are excluded',async t=>{
  const m=open(t);
  const manual=m.preview({...input,section:'Backend'});
  assert.deepEqual(manual.routing.rooms,['Backend']);
  const a=await m.recommend({...input,agents:['imported']},{prepare(){throw Error('must bypass')}});
  assert.deepEqual(a.agents,['imported']);
  m.providers={codex:{ready:false,detail:'Sign in first'},claude:demoProvider()};
  assert.ok(m.preview(input).agents.every(id=>id.startsWith('claude-')));
  assert.throws(()=>m.preview({...input,agents:['imported']}),/unavailable/);
  m.providers={codex:{ready:false},claude:{ready:false}};
  assert.throws(()=>m.preview(input),/ready/);
});
test('a matching new role leads and an unrelated one is not automatically billed',t=>{
  const m=open(t);
  const a=m.addAgent({name:'Ledger specialist',instructions:'Prepare ledger snapshots',section:'Backend',provider:'claude'});
  const b=m.addAgent({name:'Print templates',section:'Backend',provider:'codex'});
  const p=m.preview({...input,prompt:'Use Ledger specialist to fix the API'});
  assert.equal(p.agents[0],a.id);
  assert.ok(!p.agents.includes(b.id));
  assert.equal(p.agents.at(-1),'codex-backend');
  assert.deepEqual(m.preview({...input,prompt:'Design a React page without a backend'}).routing.rooms,['Frontend']);
  assert.equal(classifyTask('Build the API for a React app'),'Backend');
});
test('named specialist wins over its parent and a later sentence still gets coverage',t=>{
  const m=open(t);
  const child=m.addAgent({name:'Cloudflare Workers',section:'Backend',provider:'codex'});
  m.addAgent({name:'Cloudflare',section:'Backend',provider:'codex'});
  const p=m.preview({...input,prompt:'Do not research this. Deploy to Cloudflare Workers. Build a React page.'});
  assert.deepEqual(p.routing.rooms,['Backend','Frontend']);
  assert.equal(p.agents[0],child.id);
});
test('a framework mention cannot force a chart specialist onto a plain form',t=>{
  const m=open(t);
  const charts=m.addAgent({name:'React and Nextjs Data Visualization',section:'Frontend',
    instructions:'React form validation, email validation, dashboard charts',provider:'codex'});
  const form={...input,prompt:'Build a React form with email validation without charts'};
  const a=m.preview(form);
  assert.equal(m.agents.find(x=>x.id===a.agents[0]).skill,'react-best-practices');
  assert.ok(!a.agents.includes(charts.id));
  const signals={cards:new Map(),queries:new Map(),second:{ids:[charts.id],clear:true}};
  const b=m.preview({...input,prompt:'Make an accessible website for collecting email addresses'},signals);
  assert.ok(!b.agents.includes(charts.id)&&!b.routing.suggestions.includes(charts.id));
  assert.equal(m.preview({...input,prompt:'Build a React chart for dashboard revenue'}).agents[0],charts.id);
  assert.equal(m.preview({...form,agents:[charts.id]}).agents[0],charts.id);
});
test('reviewing a pull request routes to engineering without requiring the word code',()=>{
  assert.equal(classifyTask('Review pull request changes with tests for edge cases'),'Backend');
  assert.equal(classifyTask('Review this PR for boundary conditions'),'Backend');
  assert.equal(classifyTask('Write a PR announcement'),'General');
});
test('one provider can cover several departments and stale skills never auto-join',t=>{
  const m=open(t,{providers:{codex:demoProvider(),claude:{ready:false}}});
  m.catalog={...catalog,skills:catalog.skills.filter(s=>s.id!=='react-best-practices')};
  const p=m.preview(input);
  assert.deepEqual(p.routing.rooms,['Frontend','Backend','Research']);
  assert.ok(!p.skills.includes('react-best-practices'));
  assert.ok(p.agents.every(id=>m.agents.find(a=>a.id===id).provider==='codex'));
  assert.equal(p.calls,5);
});
test('folded skill descriptions include continuation lines and exclude neighboring metadata',()=>{
  const a=catalog.agents.find(a=>a.name==='React Best Practices');
  assert.match(a.instructions,/React interfaces and component performance with careful validation/);
  assert.doesNotMatch(a.instructions,/license: example/);
});
test('dense reranking changes a recommendation, reuses card embeddings, and fails over locally',async t=>{
  let calls=0;
  const fake=async()=>({encode:async texts=>{
    calls++;
    return texts.map(s=>new Float32Array(s.startsWith('Webhooks |')||s.startsWith('repair callback')?[1,0]:[0,1]));
  }});
  const ranker=createRanker({model:'edge22',fusion:'mix10'},fake);
  const m=open(t),b={...input,prompt:'Repair callback redelivery'};
  assert.equal(m.preview(b).section,'General');
  const a=await m.recommend(b,ranker);
  assert.equal(a.section,'Backend');
  assert.equal(m.agents.find(x=>x.id===a.agents[0]).name,'Webhooks');
  await m.recommend(b,ranker);
  assert.equal(calls,3);
  const down={prepare:async()=>null};
  assert.equal((await m.recommend(b,down)).routing.method,'BM25');
  assert.equal(m.tasks.length,0);
});
test('fusion uses document order for ties and normalized BM25 values',()=>{
  const result=indexDocuments(['React examples','API','React examples'])('react').bm25;
  assert.ok(result[0]>result[1]&&result[0]===result[2]);
  const sims=new Float32Array([.8,.85,.7]);
  assert.equal(fuse(result,sims,'cosine').indexOf(Math.max(...sims)),1);
  const scores=fuse(result,sims,'mix10');
  assert.ok(scores[0]>scores[1]&&scores[1]>scores[2]);
  const rrf=fuse(result,sims,'rrf');
  assert.ok(Math.abs(rrf[0]-(1/41+1/42))<1e-6);
});
test('a close specialist match offers a new signed preview without sharing speculative instructions',t=>{
  const m=open(t),b={...input,prompt:'Repair the API delivery retries for failed callbacks'};
  const person=m.agents.find(a=>a.persona&&a.skill==='webhooks');
  const signals={cards:new Map(),queries:new Map(),second:{ids:[person.id],clear:false}};
  const p=m.preview(b,signals);
  assert.equal(p.agents[0],'codex-backend');
  assert.deepEqual(p.routing.suggestions,[person.id]);
  assert.ok(!p.skills.includes(person.skill));
  const picked={...b,agents:[person.id,...p.agents.slice(1)]};
  assert.throws(()=>m.create({...picked,token:p.token}),/changed/);
  const confirmed=m.preview(picked);
  assert.ok(confirmed.skills.includes(person.skill));
  assert.notEqual(confirmed.token,p.token);
  signals.second.clear=true;
  const auto=m.preview(b,signals);
  assert.equal(auto.agents[0],person.id);
  assert.equal(auto.routing.reasons[0],'Full brief and skill match');
  assert.deepEqual(m.preview({...b,section:'Research'},signals).routing.rooms,['Research']);
  assert.equal(m.tasks.length,0);
});
test('duplicate evidence cannot yield a clear winner, finite scores with empty documents',()=>{
  const docs=Array(30).fill('Interface | form controls');
  const rank=buildEvidence(docs,docs.map(()=>''));
  const result=rerank(rank('form',new Float32Array(30),new Float32Array(30).fill(.5)));
  assert.equal(result.ranked.length,24);
  assert.equal(result.ranked[0].i,0);
  assert.ok(result.ranked.every(a=>Number.isFinite(a.score)));
  assert.equal(result.clear,false);
  assert.equal(rerank([]).clear,false);
});
test('reranker reads skill bodies locally, and changes to availability invalidate cached candidates',async t=>{
  const m=open(t);
  for(const name of ['Delivery','Replays','Web callbacks','Sequences'])
    m.addAgent({name,section:'Backend',instructions:'Schedule retries for failed callbacks',provider:'codex'});
  const fake=async()=>({encode:async texts=>texts.map(()=>new Float32Array([1,0])),async close(){}});
  const ranker=createRanker({model:'edge109',fusion:'mix10'},fake);
  const prompt='Handle failed callbacks using retries for delivery incidents';
  const before=await ranker.prepare(m.eligible(),prompt,m.catalog.skills);
  assert.ok(before.second.ids.length>=4);
  const id=m.custom[0].id;
  assert.ok(before.second.ids.includes(id));
  m.removeAgent(id);
  assert.ok(!(await ranker.prepare(m.eligible(),prompt,m.catalog.skills)).second.ids.includes(id));
  assert.equal((await ranker.prepare(m.eligible(),prompt+' without notifications',m.catalog.skills)).second,undefined);
  await ranker.close();
});
