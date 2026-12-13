import {mkdirSync,readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {dirname,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assets} from '../assets.js';

const base=fileURLToPath(new URL('..',import.meta.url));
const dist=join(base,'dist');
const files=new Map();
for(const [url,file] of Object.entries(assets))if(url!=='/')files.set(url.slice(1),file);
for(const file of ['shared.js','sample.js','workflow.js','planner.js','rank.js','people.js'])files.set(file,file);
files.set('preview.js','preview.js');
for(const pkg of ['three','@fontsource-variable/inter','@fontsource/ibm-plex-mono']){
  files.set('licenses/'+pkg.split('/').at(-1)+'.txt','node_modules/'+pkg+'/LICENSE');
}
// Fail closed if anything else (for example a local database) is in the publish folder.
function inspect(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const file=join(dir,entry.name);
    if(entry.isSymbolicLink())throw Error('Unexpected link in the publish folder.');
    if(entry.isDirectory())inspect(file);
    else if(!files.has(relative(dist,file).replaceAll('\\','/')))throw Error('Unexpected file in the publish folder. Build in a clean checkout.');
  }
}
mkdirSync(dist,{recursive:true});
inspect(dist);
for(const [name,source] of files){
  const target=join(dist,name);
  mkdirSync(dirname(target),{recursive:true});
  let contents=readFileSync(join(base,source));
  if(name==='index.html')contents=contents.toString().replace('<body>','<body data-preview>').replaceAll('"/','"./').replace('<title>Agent Office</title>','<title>Agent Office · Interactive demo</title>');
  if(name==='style.css')contents=contents.toString().replaceAll('url(/','url(./');
  writeFileSync(target,contents);
}
const size=[...files.keys()].reduce((n,k)=>n+statSync(join(dist,k)).size,0);
console.log('Browser demo built in dist/ with '+files.size+' files, '+size+' bytes.');
