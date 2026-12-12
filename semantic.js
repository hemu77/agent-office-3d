import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync,existsSync,createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {capability,intents} from './planner.js';
import {indexDocuments,cosine,words} from './rank.js';
import {buildEvidence,rerank} from './rerank.js';
import {policy} from './weights.js';
export const work=fileURLToPath(new URL('./work/',import.meta.url));
export const models={
  edge22:['ThakiCloud/SKILLRET-Edge-22M','f9199106e614b5a86b99be37dbaa36e1f62ae43a','54f1e4ccfc4c19ba548d6cc813f4797d6da3d0f127b56d5652219009b124cb61','b9f31ea7bf81bea2dd9fb7c781fd061e52c04663a966ebb6d1910cf5dfe72d1a'],
  edge109:['ThakiCloud/SKILLRET-Edge-109M','1ccb307da6c13f403f9246102a54a214c4d28536','ccda6702dd056d51943eda6f90a2098c2e176cca77d001eb974c796fd080cf24','6791202f1d85284f6ed9b905d651deeffae2e78d7b6b09348e4282dae54b81e7']
};
export const tokenizerHash='851ca67100d372ca3ae031a6abd168f53489eebfd7d89523f35c5c9b4d372c3c';
export async function verify(path,hash){
  const h=createHash('sha256');
  for await(const chunk of createReadStream(path)) h.update(chunk);
  if(h.digest('hex')!==hash)throw Error('Router artifact integrity check failed.');
}
export const int8Hash='23e9432824e492844da51b906a02d62cc22b6177165bf051fde275f904ebdca2';
export async function encoder(model,device='cpu'){
  const req=createRequire(join(work,'semantic','package.json'));
  const ort=req('onnxruntime-node'),{Tokenizer}=req('@huggingface/tokenizers');
  const compact=model==='edge109';
  const root=join(work,model),onnx=join(root,compact?'int8.onnx':'model.onnx');
  const tok=join(root,'tokenizer.json'),config=join(root,'tokenizer_config.json');
  await Promise.all([verify(onnx,compact?int8Hash:models[model][2]),verify(tok,tokenizerHash),verify(config,models[model][3])]);
  const tokenizer=new Tokenizer(JSON.parse(readFileSync(tok)),JSON.parse(readFileSync(config)));
  const session=await ort.InferenceSession.create(onnx,{executionProviders:[device],intraOpNumThreads:4,enableMemPattern:device==='cpu'});
  const width=session.outputMetadata[0].shape[2];
  async function encode(texts,progress){
    const codes=texts.map(text=>{
      const ids=tokenizer.encode(text).ids;
      return ids.length>256?[...ids.slice(0,255),ids.at(-1)]:ids;
    });
    const vectors=Array(texts.length);
    let done=0;
    for(const length of [16,32,64,96,128,192,256]){
      const jobs=codes.map((ids,i)=>!vectors[i]&&ids.length<=length?i:-1).filter(i=>i>=0);
      const batch=compact?1:device==='cpu'?8:Math.min(64,Math.floor(3072/length));
      for(let start=0;start<jobs.length;start+=batch){
        const which=jobs.slice(start,start+batch);
        const n=device==='cpu'?which.length:batch;
        const input=new BigInt64Array(n*length),mask=new BigInt64Array(n*length);
        which.forEach((id,k)=>{
          input.set(codes[id].map(BigInt),k*length);
          mask.fill(1n,k*length,k*length+codes[id].length);
        });
        const tensor=x=>new ort.Tensor('int64',x,[n,length]);
        const out=await session.run({input_ids:tensor(input),attention_mask:tensor(mask),token_type_ids:tensor(new BigInt64Array(input.length))});
        const last=out.last_hidden_state;
        which.forEach((id,k)=>{
          const row=last.data.slice(k*length*width,k*length*width+width);
          const norm=Math.hypot(...row);
          if(!Number.isFinite(norm)||!norm) throw Error('Invalid embedding.');
          vectors[id]=row.map(v=>v/norm);
        });
        last.dispose();
        done+=which.length;
      }
      if(jobs.length)progress?.(length,done);
    }
    return vectors;
  }
  return {encode,close:()=>session.release(),width};
}

export function createRanker(settings=policy,load=encoder){
  const {model,fusion}=settings;
  const cache=new Map();
  let previous=Promise.resolve(),running=0,engine,index;
  async function compute(people,prompt,documents){
    engine??=await load(model);
    const cards=new Map(),missing=new Map();
    for(const a of people){
      if(!a.persona&&!a.custom)continue;
      const text=capability(a);
      if(cache.get(a.id)?.text!==text)missing.set(a.id,text);
    }
    if(missing.size){
      const out=await engine.encode([...missing.values()]);
      let i=0;
      for(const [key,text] of missing)cache.set(key,{text,vector:out[i++]});
    }
    for(const a of people)if(cache.has(a.id))cards.set(a.id,cache.get(a.id).vector);
    for(const key of cache.keys())if(!cards.has(key))cache.delete(key);
    const texts=[...new Set(intents(prompt).slice(0,12).map(p=>p.text).filter(Boolean))];
    const full=prompt.trim();
    const compare=documents && model==='edge109' && fusion==='mix10' && cards.size>=4
      && words(full).length>=6 && !/\b(?:without|exclude|except|avoid|skip|no|not|don['’]t)\b/i.test(full);
    if(compare&&!texts.includes(full))texts.push(full);
    const queries=new Map();
    if(texts.length){
      const v=await engine.encode(texts);
      texts.forEach((text,i)=>queries.set(text,v[i]));
    }
    const label=(model==='edge109'?'SkillRet 109M INT8':'SkillRet 22M')+(fusion==='cosine'?'':' + BM25');
    let second;
    if(compare){
      const candidates=people.filter(a=>cards.has(a.id));
      const content=new Map(documents.map(d=>[d.id,d.body]));
      const entries=candidates.map(a=>cache.get(a.id));
      const bodies=candidates.map(a=>content.get(a.guide||a.skill)||'');
      // Invalidate lexical evidence when a profile, version or eligible provider changes.
      if(index?.entries.length!==entries.length||entries.some((entry,i)=>entry!==index.entries[i]||bodies[i]!==index.bodies[i])){
        const names=entries.map(e=>e.text);
        index={entries,bodies,lookup:indexDocuments(names),features:buildEvidence(names,bodies)};
      }
      const {bm25,overlap}=index.lookup(full);
      const sims=Float32Array.from(entries,e=>cosine(queries.get(full),e.vector));
      const {ranked,clear}=rerank(index.features(full,bm25,sims));
      const ids=ranked.filter(({i})=>overlap[i]>=2).map(({i})=>candidates[i].id);
      second={ids,clear:clear&&overlap[ranked[0].i]>=2};
    }
    return {cards,queries,label,fusion,second};
  }
  return {
    prepare(people,prompt='',documents=null){
      if(running>=3)return Promise.resolve(null);
      running++;
      const pending=previous.then(()=>compute(people,prompt,documents)).catch(()=>{
        console.warn('Local embedding unavailable. Using BM25 for this preview.');
        return null;
      }).finally(()=>running--);
      previous=pending.then(()=>undefined);
      return pending;
    },
    close:async()=>{await previous;await engine?.close()}
  };
}
export function configuredRanker(){
  const file=policy.model==='edge109'?'int8.onnx':'model.onnx';
  if(!existsSync(join(work,policy.model,file))||!existsSync(join(work,'semantic','node_modules')))return null;
  return createRanker();
}
