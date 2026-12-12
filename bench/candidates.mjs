import {readFileSync,openSync,writeSync,closeSync} from 'node:fs';
import {buildEvidence} from '../rerank.js';
import {describe,cosine} from '../rank.js';
const base='work/bench/',f=name=>readFileSync(base+name);
const docs=f('skills.jsonl').toString().trim().split('\n').map(s=>{const {name,description,body}=JSON.parse(s);return {name,description,body}});
const q=f('queries.jsonl').toString().trim().split('\n').map(s=>JSON.parse(s).query);
function mat(name){
 const b=f(name+'.f32');return new Float32Array(b.buffer,b.byteOffset,b.length/4);
}
const E=mat('edge109'),B=mat('bm25'),v=i=>E.subarray(i*768,(i+1)*768);
const vs=docs.map((_,i)=>v(i)),score=buildEvidence(docs.map(describe),docs.map(d=>d.body));
const fd=openSync(base+'candidates.f32','w'),m=docs.length;
for(const [i,text] of q.entries()){
 const a=v(i+m);
 const rows=score(text,B.subarray(i*m,(i+1)*m),Float32Array.from(vs,b=>cosine(a,b)));
 writeSync(fd,new Float32Array(rows.flatMap(({i,base,x})=>[i,base,...x])));
 if(i%1000===0)console.log(i,rows[0].x.length,Math.round(process.memoryUsage().rss/1e6));
}
closeSync(fd);
