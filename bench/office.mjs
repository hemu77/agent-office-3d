import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Market} from '../market.js';
import {discover,classify} from '../catalog.js';
import {demoProvider} from '../providers.js';
import {configuredRanker} from '../semantic.js';
import {performance} from 'node:perf_hooks';
const cases=JSON.parse(readFileSync(new URL('./office.json',import.meta.url)));
const ranker=configuredRanker();
const app=new Market({filename:':memory:',demo:true,catalog:discover(),providers:{codex:demoProvider(),claude:demoProvider()}});
const started=performance.now();
const agents=app.eligible();
const ready=await ranker?.prepare(agents);
if(ranker&&!ready)throw Error('Encoder present but could not start.');
const coldMs=Math.round(performance.now()-started);
console.log('Eligible',agents.length,'cold ms',coldMs);
const scores={},durations=[];
for(const [prompt,...gold] of cases){
  const body={agents:[],section:'Auto',skill:'',approval:true,prompt};
  const sparse=app.preview(body);
  const start=performance.now();
  const smart=await app.recommend(body,ranker);
  if(ready&&smart.routing.method!==ready.label)throw Error('Unexpected fallback during evaluation.');
  durations.push(performance.now()-start);
  const old=classify(prompt);
  const predictions=[['legacy',old,[old]],['BM25',sparse.section,sparse.routing.rooms]];
  if(ranker)predictions.push([smart.routing.method,smart.section,smart.routing.rooms]);
  for(const [method,lead,rooms] of predictions){
    const d=scores[method]??={correctLead:0,exactSet:0,exactMixed:0,extra:0,missed:0};
    d.correctLead+=+(lead===gold[0]);
    const extra=rooms.some(x=>!gold.includes(x)),missed=gold.some(x=>!rooms.includes(x));
    if(!extra&&!missed){d.exactSet++;d.exactMixed+=+(gold.length>1)}
    if(extra)d.extra++;
    if(missed)d.missed++;
    if(method===smart.routing.method&&(missed||extra||lead!==gold[0]))console.log('Mismatch',prompt,'=>',rooms.join('/'));
  }
}
durations.sort((a,b)=>a-b);
const [p50Ms,p95Ms]=[.5,.95].map(q=>Math.round(durations[Math.ceil(durations.length*q)-1]));
const results={eligible:agents.length,coldMs,n:cases.length,mixed:cases.filter(row=>row.length>2).length,scores,p50Ms,p95Ms};
console.log(results);
if(app.tasks.length)throw Error('Preview invoked a task.');
mkdirSync('work/bench',{recursive:true});
writeFileSync('work/bench/office.json',JSON.stringify(results,null,2)+'\n');
app.close();
await ranker?.close();
