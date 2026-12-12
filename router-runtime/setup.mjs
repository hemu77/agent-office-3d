import {createWriteStream,copyFileSync,mkdirSync,existsSync,renameSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {models,work,tokenizerHash,verify} from '../semantic.js';
import {policy} from '../weights.js';

const base=fileURLToPath(new URL('..',import.meta.url));
const bench=process.argv.includes('--bench');
const directory=join(work,'semantic');
mkdirSync(directory,{recursive:true});
function execute(...args){
  const result=spawnSync('rtk',['proxy',...args],{shell:false,cwd:base,stdio:'inherit',windowsHide:true});
  if(result.status!==0)throw Error('Could not complete '+args[0]+'. See output above.');
}
async function download(repo,revision,file,target,hash){
  if(existsSync(target)){await verify(target,hash);return}
  const response=await fetch('https://huggingface.co/'+repo+'/resolve/'+revision+'/'+file,{signal:AbortSignal.timeout(900000)});
  if(!response.ok)throw Error('Download failed ('+response.status+') for '+file);
  const temp=target+'.partial';
  await pipeline(response.body,createWriteStream(temp));
  await verify(temp,hash);
  renameSync(temp,target);
}
for(const filename of ['package.json','package-lock.json'])copyFileSync(join(base,'router-runtime',filename),join(directory,filename));
if(!existsSync(join(directory,'node_modules','onnxruntime-node','package.json'))||!existsSync(join(directory,'node_modules','@huggingface','tokenizers','package.json')))
  execute('npm','ci','--prefix',directory,'--ignore-scripts','--no-audit','--no-fund');
for(const key of (bench?['edge22','edge109']:[policy.model])){
  const [repo,rev,modelHash,configHash]=models[key];
  const folder=join(work,key);
  mkdirSync(folder,{recursive:true});
  console.log('Checking',repo,rev);
  await download(repo,rev,'tokenizer.json',join(folder,'tokenizer.json'),tokenizerHash);
  await download(repo,rev,'tokenizer_config.json',join(folder,'tokenizer_config.json'),configHash);
  await download(repo,rev,'onnx/model.onnx',join(folder,'model.onnx'),modelHash);
  if(key==='edge109'){
    if(!existsSync(join(folder,'int8.onnx'))){
      execute('python','-B','-m','pip','install','--target',join(work,'benchlibs'),'--only-binary=:all:','--disable-pip-version-check','-r','router-runtime/requirements.txt');
      execute('python','-I','-B','router-runtime/quantize.py');
    }
    const {int8Hash}=await import('../semantic.js');
    await verify(join(folder,'int8.onnx'),int8Hash);
  }
}
if(bench){
  const target=join(work,'bench');
  mkdirSync(target,{recursive:true});
  const data={
    queries:'4d07a35f40e597f8468c6dab480c95a1f9b40ecbde80274081ba2e7c643d0f6d',
    skills:'1960453e422e4ba01977197580934ca3c02b2ac302dfa9c0d074707d961b7c81',
    qrels:'edbfae0b8109de460d54e27e6235b1b47316f34956744db0571ad1b4ddb860af'
  };
  for(const [name,hash] of Object.entries(data))
    await download('datasets/ThakiCloud/SKILLRET','6583d7d2ed07644d0fb8938ed8178f3a7dc42a12','data/'+name+'/test.jsonl',join(target,name+'.jsonl'),hash);
}
console.log('Verified local routing files. Restart the office to activate the model.');
