// CPU-only inputs for the experimental second encoder and separate lexical fields.
import {readFileSync,writeFileSync} from 'node:fs';
import {encoder} from '../semantic.js';
import {words} from '../rank.js';
const root='work/bench/';
const lines=kind=>readFileSync(root+kind+'.jsonl','utf8').trim().split('\n');
const D=lines('skills').map(l=>{const {name,description,body}=JSON.parse(l);return {name,description,body}});
const Q=lines('queries').map(l=>JSON.parse(l).query);
if(D.length!==6006||Q.length!==4392)throw Error('Wrong evaluation split.');
if(process.argv.includes('--tail')){
  const engine=await encoder('edge22','cpu');
  const compressed=Q.map(q=>q.length<=720?q:q.slice(-650)),parts=[];
  try{
    for(let i=0;i<Q.length;i+=128){
      const vectors=await engine.encode(compressed.slice(i,i+128));
      parts.push(...vectors.map(x=>Buffer.from(x.buffer)));
    }
    writeFileSync(root+'tail.f32',Buffer.concat(parts));
  }finally{await engine.close()}
}
function stem(w){
  if(w.length<=4)return w;
  return w.replace(/ies$/,'y').replace(/(ments?|ations?|ing|ers?|ed|ize|ly|s)$/,'').replace(/e$/,'');
}
function parts(s){
  const toks=words(s),unigrams=new Set(toks),bigrams=new Set(),trigrams=new Set();
  for(let i=1;i<toks.length;i++){
    const p=toks[i-1]+' '+toks[i];
    bigrams.add(p);
    if(i>1)trigrams.add(toks[i-2]+' '+p);
  }
  return {unigrams,bigrams,trigrams,stems:new Set([...unigrams].map(stem))};
}
function count(a,b){
  let n=0;
  for(const t of a)if(b.has(t))n++;
  return n;
}
const df=new Map();
for(const {body} of D)for(const w of new Set(words(body)))df.set(w,1+(df.get(w)||0));
function compare(a,q){
  let hit=0,rare=0,max=0,miss=0,rareMiss=0,power=0;
  for(const w of a.unigrams){
    const v=Math.log((D.length+1)/(1+(df.get(w)||0)));
    if(q.unigrams.has(w)){hit++;rare+=v;power+=v*v;max=Math.max(max,v)}
    else if(v>3){miss++;rareMiss+=v}
  }
  const length=a.unigrams.size||1,base=Math.sqrt(length);
  const bi=count(a.bigrams,q.bigrams),tri=count(a.trigrams,q.trigrams);
  return [Math.log(length),hit/base,hit/length,rare/base,power/base,max,Math.log1p(rareMiss),miss/length,bi/base,Math.log1p(tri),count(a.stems,q.stems)/base];
}
const buf=readFileSync(root+'candidates.f32'),c=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4);
const cards=D.map(d=>[parts(d.name),parts(d.description)]);
const out=new Float32Array(Q.length*24*22);
for(const [i,text] of Q.entries()){
  const q=parts(text);
  for(let k=0;k<24;k++){
    const row=i*24+k,id=c[row*29];
    out.set(cards[id].flatMap(a=>compare(a,q)),row*22);
  }
}
writeFileSync(root+'extended.f32',out);
console.log(Q.length,'requests, 24 candidates, 22 extra lexical features.');
