// Replay the pinned retriever with the production JS functions, using saved CPU embeddings.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {describe,indexDocuments,cosine,fuse} from '../rank.js';
import {policy} from '../weights.js';
const dir='work/bench/';
const read=name=>readFileSync(dir+name);
const rows=name=>read(name+'.jsonl').toString().trim().split('\n').map(line=>JSON.parse(line));
const skills=rows('skills'),queries=rows('queries');
const targets=new Map(queries.map(q=>[q.id,new Set()]));
for(const r of rows('qrels'))targets.get(r.query_id).add(r.skill_id);
const bytes=read(policy.model+'.f32'),v=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
const width=v.length/(skills.length+queries.length);
assert.equal(width,policy.model==='edge109'?768:384);
const get=i=>v.subarray(i*width,(i+1)*width);
const docs=skills.map((_,i)=>get(i)),lookup=indexDocuments(skills.map(describe));
let hits=0,ndcg=0;
for(const [i,q] of queries.entries()){
  const a=get(skills.length+i);
  const scores=fuse(lookup(q.query).bm25,Float32Array.from(docs,d=>cosine(a,d)),policy.fusion);
  const ranked=Array.from(scores.keys()).sort((i,j)=>scores[j]-scores[i]).slice(0,10);
  const gold=targets.get(q.id);
  let dcg=0,ideal=0;
  for(const [rank,id] of ranked.entries()){
    const w=1/Math.log2(2+rank);
    if(rank<gold.size)ideal+=w;
    if(gold.has(skills[id].id)){
      dcg+=w;
      if(rank===0)hits++;
    }
  }
  ndcg+=dcg/ideal;
}
const key=policy.model+(policy.fusion==='cosine'?'':'-'+policy.fusion);
const expected=JSON.parse(read('combined.json'))[key];
const diff=Math.abs(ndcg/queries.length-expected.ndcg10);
console.log({key,n:queries.length,hits,ndcg10:ndcg/queries.length,diff});
assert.equal(hits,Math.round(expected.hit1*queries.length));
assert.ok(diff<.0001,'Ranking mismatch with the Python scorer.');
