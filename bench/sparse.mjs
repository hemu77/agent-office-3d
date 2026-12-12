import {readFileSync,openSync,writeSync,closeSync} from 'node:fs';
import {indexDocuments,describe} from '../rank.js';
const dir='work/bench/';
function lines(file){return readFileSync(dir+file+'.jsonl','utf8').trim().split('\n')}
const match=indexDocuments(lines('skills').map(s=>describe(JSON.parse(s))));
const fds=['bm25','overlap'].map(name=>openSync(dir+name+'.f32','w'));
for(const line of lines('queries')){
  const {bm25,overlap}=match(JSON.parse(line).query);
  writeSync(fds[0],bm25);writeSync(fds[1],overlap);
}
fds.forEach(fd=>closeSync(fd));
console.log('Built query-by-document matrices.');
