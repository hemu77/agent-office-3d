import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {codexPath} from './providers.js';

// Ask the local CLI for metadata only. No thread, model call or account export.
export function listCodex(cli=codexPath){
  if(!cli)return Promise.resolve(null);
  return new Promise(resolve=>{
    const child=spawn('rtk',['proxy',cli,'app-server','--listen','stdio://'],{windowsHide:true,stdio:['pipe','pipe','ignore']});
    const lines=createInterface({input:child.stdout});
    let done=false;
    function finish(value){
      if(done)return;
      done=true;
      clearTimeout(timer);
      lines.close();
      child.stdin.end();
      child.stdout.resume();
      const cleanup=setTimeout(()=>child.kill(),2000);
      cleanup.unref();
      child.once('close',()=>clearTimeout(cleanup));
      resolve(value);
    }
    const timer=setTimeout(()=>finish(null),15000);
    child.on('error',()=>finish(null));
    child.on('close',()=>finish(null));
    child.stdin.on('error',()=>finish(null));
    const send=msg=>child.stdin.write(JSON.stringify(msg)+'\n');
    lines.on('line',line=>{
      let msg;
      try{msg=JSON.parse(line)}catch{return}
      if(msg?.id===1){
        if(msg.error)return finish(null);
        send({method:'initialized',params:{}});
        send({id:2,method:'skills/list',params:{cwds:[process.cwd()],forceReload:true}});
      }else if(msg?.id===2){
        const rows=msg.result?.data?.[0]?.skills;
        finish(Array.isArray(rows)?rows:null);
      }
    });
    send({id:1,method:'initialize',params:{clientInfo:{name:'agent_office',title:'Agent Office',version:'1.0.0'},capabilities:{}}});
  });
}
