const noise=new Set('a an the or and in it of for to on is are i me my please do by this with as can you be have that from what want need would like how help'.split(' '));
export function words(text){
  return (text.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>!noise.has(t));
}
export function indexDocuments(docs){
  const postings=new Map(),sizes=docs.map((doc,i)=>{
    const tokens=words(doc),tf=new Map();
    for(const w of tokens)tf.set(w,(tf.get(w)||0)+1);
    for(const [w,n] of tf){
      if(!postings.has(w))postings.set(w,[]);
      postings.get(w).push([i,n]);
    }
    return tokens.length;
  });
  const N=docs.length,mean=sizes.reduce((a,b)=>a+b,0)/(N||1)||1;
  return text=>{
    const bm25=new Float32Array(N),overlap=new Float32Array(N);
    for(const word of new Set(words(text))){
      const rows=postings.get(word);
      if(!rows)continue;
      const idf=Math.log(1+(N-rows.length+.5)/(rows.length+.5));
      for(const [i,tf] of rows){
        overlap[i]++;
        bm25[i]+=idf*tf*2.2/(tf+1.2*(.25+.75*sizes[i]/mean));
      }
    }
    return {bm25,overlap};
  };
}
export const describe=d=>d.name+' | '+(d.description||'');
export function cosine(a,b){
  let s=0;
  for(let i=0;i<a.length;i++)s+=a[i]*b[i];
  return s;
}
function inverseRanks(values){
  const order=Array.from(values.keys()).sort((a,b)=>values[b]-values[a]);
  const scores=new Float32Array(order.length);
  order.forEach((id,rank)=>scores[id]=1/(41+rank));
  return scores;
}
export function fuse(bm25,similarity,method){
  const maximum=Math.max(...bm25,0)||1;
  if(!similarity)return bm25.map(v=>v/maximum);
  if(method==='rrf'){
    const lex=inverseRanks(bm25);
    return inverseRanks(similarity).map((v,i)=>v+lex[i]);
  }
  const weight=method==='mix10'?.1:method==='mix20'?.2:0;
  return similarity.map((s,i)=>s*(1-weight)+weight*bm25[i]/maximum);
}
