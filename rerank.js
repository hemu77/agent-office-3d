import {words,fuse} from './rank.js';
import {weights} from './rerank-weights.js';

export const shortlistSize=24;
// Inputs are the original features plus lexical interactions with cosine and relative BM25.
export function rerank(candidates){
  const ranked=candidates.map(({i,x})=>{
    let score=0;
    for(let j=0;j<x.length;j++){
      score+=x[j]*weights[j];
      if(j>=5)score+=x[j]*(x[0]*weights[j+22]+x[1]*weights[j+44]);
    }
    return {i,score};
  }).sort((a,b)=>b.score-a.score);
  const [a,b,c,d]=ranked;
  const clear=!!d && a.score-.6*b.score-.2*c.score-.2*d.score>=3;
  return {ranked,clear};
}
function evidence(text){
  const seq=words(text);
  const counts=new Map();
  for(const t of seq)counts.set(t,1+(counts.get(t)||0));
  const pairs=new Set();
  for(let i=1;i<seq.length;i++)pairs.add(seq[i-1]+' '+seq[i]);
  return {counts,pairs};
}
export function buildEvidence(texts,bodies){
  const df=new Map(),cards=texts.map(evidence);
  for(const card of cards)for(const word of card.counts.keys())df.set(word,(df.get(word)||0)+1);
  const idf=w=>Math.log((texts.length+1)/((df.get(w)||0)+1))+.1;
  const fields=[];
  function features(q,d){
    let overlap=0,weight=0,total=0,pairs=0,pairWeight=0,rare=0,repeat=0,tf=0,strong=0;
    for(const [word,n] of d.counts){
      const v=idf(word);
      total+=v;
      const freq=q.counts.get(word);
      if(!freq)continue;
      overlap++;
      weight+=v;
      rare=Math.max(rare,v);
      strong+=v*v;
      repeat+=Math.log2(freq)*v;
      tf+=Math.log2(n)*v;
    }
    for(const pair of q.pairs)if(d.pairs.has(pair)){
      pairs++;
      const [a,b]=pair.split(' ');
      pairWeight+=idf(a)+idf(b);
    }
    const len=d.counts.size||1,den=total||1;
    return [Math.log(len),Math.log1p(overlap),overlap/len,weight/den,weight/Math.sqrt(len),strong/Math.sqrt(len),rare,Math.log1p(repeat),Math.log1p(tf),Math.log1p(pairs),pairWeight/Math.sqrt(len)];
  }
  return (text,bm25,similarity)=>{
    const q=evidence(text),base=fuse(bm25,similarity,'mix10');
    const order=Array.from(base.keys()).sort((a,b)=>base[b]-base[a]).slice(0,shortlistSize);
    const maximum=Math.max(...bm25,0)||1;
    return order.map(i=>{
      const sim=similarity[i];
      const doc=cards[i];
      const body=fields[i]??=evidence((bodies[i]||'').slice(0,26000));
      const lex=bm25[i]/maximum;
      return {i,base:base[i],x:[sim,lex,Math.log1p(bm25[i]),sim*lex,sim*sim,...features(q,doc),...features(q,body)]};
    });
  };
}
