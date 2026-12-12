import {encoder,work} from '../semantic.js';
import {readFileSync,writeFileSync,existsSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
const base=join(work,'bench'),[model,device]=process.argv.slice(2);
const texts=[];
for(const kind of ['skills','queries']){
  const lines=readFileSync(join(base,kind+'.jsonl'),'utf8').trim().split('\n');
  for(const line of lines){
    const d=JSON.parse(line);
    texts.push(kind==='skills'?d.name+' | '+(d.description||''):d.query);
  }
}
if(texts.length!==10398)throw Error('Unexpected corpus.');
const start=Date.now();
const engine=await encoder(model,device);
try{
 const dst=join(base,model+'.f32');
 const chunks=join(base,model+'-'+(device||'cpu')+'.chunks');
 let saved=existsSync(chunks)?readFileSync(chunks):Buffer.alloc(0);
 const stride=4*engine.width;
 if(saved.length%stride)throw Error('Incomplete checkpoint');
 for(let i=saved.length/stride;i<texts.length;i+=256){
   const vectors=await engine.encode(texts.slice(i,i+256));
   appendFileSync(chunks,Buffer.concat(vectors.map(v=>Buffer.from(v.buffer))));
   console.log(model,i+vectors.length,Math.round((Date.now()-start)/1000)+'s');
 }
 const out=readFileSync(chunks);
 if(out.length!==stride*texts.length)throw Error('Unexpected vector count.');
 writeFileSync(dst,out);
}finally{await engine.close()}
