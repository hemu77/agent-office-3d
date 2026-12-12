import {readFileSync,writeFileSync} from 'node:fs';
import {shortlistSize,rerank} from '../rerank.js';
const dir='work/bench/',buf=readFileSync(dir+'candidates.f32');
const data=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4);
const stride=29*shortlistSize,result=[];
if(data.length!==stride*4392)throw Error('Unexpected feature matrix dimensions');
for(let offset=0;offset<data.length;offset+=stride){
  const items=Array.from({length:shortlistSize},(_,j)=>{
    const start=offset+j*29;
    return {i:data[start],x:data.subarray(start+2,start+29)};
  });
  const {ranked,clear}=rerank(items);
  result.push([Number(clear),...ranked.map(d=>d.i)]);
}
writeFileSync(dir+'reranked.json',JSON.stringify(result));
console.log(result.length,'rankings from production JavaScript');
