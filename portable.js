import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {existsSync,readFileSync,mkdirSync,writeFileSync,lstatSync} from 'node:fs';
import {dirname,join} from 'node:path';

const header=Buffer.from('OFFICE01');
const limit=128*1024*1024;
export function seal(snapshot,key){
  const nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,nonce);
  cipher.setAAD(header);
  const bytes=Buffer.from(JSON.stringify(snapshot));
  if(bytes.length>limit)throw Error('Snapshot exceeds the size limit.');
  return Buffer.concat([header,nonce,cipher.update(gzipSync(bytes)),cipher.final(),cipher.getAuthTag()]);
}
export function unseal(bytes,key){
  try{
    if(!bytes.subarray(0,8).equals(header)||bytes.length>limit)throw Error();
    const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(8,20));
    cipher.setAAD(header);
    cipher.setAuthTag(bytes.subarray(-16));
    const data=Buffer.concat([cipher.update(bytes.subarray(20,-16)),cipher.final()]);
    const snapshot=JSON.parse(gunzipSync(data,{maxOutputLength:limit}));
    for(const field of ['agents','skills','guides']){
      const rows=snapshot.catalog[field];
      if(!Array.isArray(rows)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error();
    }
    return snapshot;
  }catch{throw Error('Cannot unlock this office. Check the recovery key and the pack revision.')}
}

const localKey=root=>join(root,'data','office.key');
function readPack(root,key){
  return unseal(readFileSync(join(root,'office.pack')),key);
}
export function loadOffice(root){
  if(!existsSync(localKey(root)))return null;
  return readPack(root,readFileSync(localKey(root))).catalog;
}
export function restore(root,keyFile,exportFiles=false){
  const key=readFileSync(keyFile);
  const {catalog,files}=readPack(root,key);
  const dir=dirname(localKey(root));
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(lstatSync(dir).isSymbolicLink())throw Error('Refusing a linked data folder.');
  if(existsSync(localKey(root))){
    if(!readFileSync(localKey(root)).equals(key))throw Error('This installation already has a different key.');
  }else writeFileSync(localKey(root),key,{flag:'wx',mode:0o600});
  if(exportFiles)exportNative(join(root,'recovered'),files);
  return catalog;
}
// Optional, explicit staging only. Never install, load or execute a recovered script.
export function exportNative(dest,files){
  for(const {path} of files){
    if(!/^(\.codex|\.agents)\/skills\/[^/]+\/.+$/.test(path)||
      path.split('/').some(p=>!p||p==='.'||p==='..'||/[\\:\x00-\x1f<>"|?*]|[. ]$/.test(p)||
        /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p)))throw Error('Unsafe recovery path.');
  }
  mkdirSync(dest,{mode:0o700});
  for(const {path,content} of files){
    const file=join(dest,path);
    mkdirSync(dirname(file),{recursive:true,mode:0o700});
    writeFileSync(file,Buffer.from(content,'base64'),{flag:'wx',mode:0o600});
  }
}

const base=s=>s.name.split(' · ')[0].toLowerCase();
// Prefer current content. Saved skills fill gaps on a new laptop. Keep a disabled skill disabled.
export function combine(live,saved,listed=[]){
  if(!saved)return live;
  const disabled=new Set((listed||[]).filter(s=>s.enabled===false).map(s=>s.name.toLowerCase()));
  const keys=new Set(live.skills.flatMap(s=>s.providers.map(p=>p+'/'+base(s))));
  const skills=live.skills.map(s=>({...s}));
  for(const s of saved.skills){
    const providers=s.providers.filter(p=>!keys.has(p+'/'+base(s))&&!(p==='codex'&&disabled.has(base(s))));
    if(!providers.length)continue;
    const same=skills.find(a=>a.id===s.id);
    if(same){same.providers.push(...providers);same.identical=true}
    else skills.push({...s,providers,identical:providers.length>1});
  }
  const ids=new Set(skills.map(s=>s.id));
  const guides=[...live.guides];
  const agents=live.agents.map(a=>({...a}));
  const known=new Map(saved.agents.map(a=>[a.id,a]));
  const byID=new Map(agents.map(a=>[a.id,a]));
  for(const a of saved.agents){
    if(byID.has(a.id)||a.skill&&!ids.has(a.skill))continue;
    if(a.guide){
      const guide=saved.guides.find(g=>g.id===a.guide);
      if(!guide||agents.some(p=>p.parent===a.parent&&p.sourceName===a.sourceName))continue;
      guides.push(guide);
    }else if(!a.persona&&agents.some(p=>p.provider===a.provider&&p.name===a.name))continue;
    agents.push({...a});
  }
  const names=new Map();
  for(const a of agents){
    const stored=known.get(a.id);
    if(stored?.alias){
      a.role=a.name;
      a.name=stored.alias;
    }
    if(!a.imported&&stored?.skill){
      const prior=saved.skills.find(s=>s.id===stored.skill);
      a.skill=prior?skills.find(s=>base(s)===base(prior)&&s.providers.includes(a.provider))?.id||'':'';
    }
    names.set(a.id,a.name);
    if(!a.persona||a.guide)continue;
    const matches=skills.filter(s=>base(s)===a.sourceName);
    a.variants=matches.map(s=>s.id);
    for(const s of matches)s.alias=a.name;
  }
  for(const a of agents)if(a.parent)a.parentName=names.get(a.parent);
  return {agents,guides,skills:skills.sort((a,b)=>a.name.localeCompare(b.name)),restored:true};
}
