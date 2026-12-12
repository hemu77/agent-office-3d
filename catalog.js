import {classify,builtin} from './shared.js';
export {classify,builtin,sections} from './shared.js';
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import {join,relative,isAbsolute} from 'node:path';
import {parse} from 'smol-toml';
import {division,populate} from './roles.js';

export const hash=s=>createHash('sha256').update(s).digest('hex');
function entries(path) {
  try { return readdirSync(path,{withFileTypes:true}).filter(x=>!x.isSymbolicLink() && !x.name.startsWith('.')) }
  catch { return [] }
}
function read(path,max=128000) {
  const item=lstatSync(path,{throwIfNoEntry:false});
  if(!item?.isFile() || item.size>max) return '';
  return readFileSync(path,'utf8').replace(/^\uFEFF/,'').replaceAll('\r\n','\n').trim();
}
// Limit discovery to explicit plugin registrations and their installed skill / agent folders.
function pluginRoots(codex,claude) {
  const roots=[];
  try {
    const enabled=parse(read(join(codex,'config.toml'),1024000)).plugins||{};
    for(const [key,settings] of Object.entries(enabled)) {
      if(!settings.enabled || !/^[\w-]+@[\w-]+$/.test(key)) continue;
      const [name,market]=key.split('@');
      for(const owner of [market,market+'-remote']) {
        const dir=join(codex,'plugins','cache',owner,name);
        const versions=entries(dir).filter(d=>d.isDirectory()).map(d=>d.name).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}));
        if(versions.length) {
          roots.push(['codex',join(dir,versions[0]),name]);
          break;
        }
      }
    }
  } catch { /* A missing or unparseable optional registry leaves native profiles usable. */ }
  try {
    const enabled=JSON.parse(read(join(claude,'settings.json'),1024000)).enabledPlugins||{};
    const installed=JSON.parse(read(join(claude,'plugins','installed_plugins.json'),1024000)).plugins;
    for(const [key,on] of Object.entries(enabled)) {
      const dir=installed?.[key]?.[0]?.installPath;
      if(!on || !dir || !/^[\w-]+@[\w-]+$/.test(key)) continue;
      const rel=relative(join(claude,'plugins','cache'),dir);
      if(!isAbsolute(rel) && !rel.startsWith('..')) roots.push(['claude',dir,key.split('@')[0]]);
    }
  } catch { /* Claude Code plugins are optional. */ }
  return roots;
}
export function discover(home=homedir()) {
  const codex=process.env.CODEX_HOME || join(home,'.codex');
  const claude=process.env.CLAUDE_CONFIG_DIR || join(home,'.claude');
  const pool=new Map(),profiles=[];
  const plugins=pluginRoots(codex,claude);
  const sources=[['codex',join(codex,'skills'),'codex'],['codex',join(home,'.agents','skills'),'agents'],['claude',join(claude,'skills'),'claude'],
    ['codex',join(codex,'skills','.system'),'system'],...plugins.map(([provider,path,name])=>[provider,join(path,'skills'),provider+' / '+name])];
  for(const [provider,root,source] of sources) {
    for(const entry of entries(root)) {
      if(!entry.isDirectory()) continue;
      const name=entry.name;
      try {
        const body=read(join(root,name,'SKILL.md'));
        if(!body) continue;
        const key=name.toLowerCase();
        if(!pool.has(key)) pool.set(key,new Map());
        const variants=pool.get(key),digest=hash(body);
        if(!variants.has(digest)) variants.set(digest,{name,body,digest,providers:[],source,root:join(root,name)});
        const v=variants.get(digest);
        if(!v.providers.includes(provider)) v.providers.push(provider);
      } catch { /* Skip unreadable files without exposing contents. */ }
    }
  }
  const skills=[],roots=new Map();
  for(const [key,variants] of pool) for(const v of variants.values()) {
    const shared=v.providers.length>1;
    const suffix=variants.size>1?' · '+(shared?v.providers.join(' + '):v.source):'';
    const {root,...meta}=v,id=hash(key+':'+v.digest).slice(0,24);
    roots.set(id,root);
    skills.push({...meta,name:v.name+suffix,id,identical:shared,section:division(key,classify(key))});
  }
  for(const [provider,root] of [['codex',codex],['claude',claude],...plugins]) {
    const ext=provider==='codex'?'.toml':'.md';
    const dir=join(root,'agents');
    for(const entry of entries(dir)) {
      if(!entry.isFile() || !entry.name.endsWith(ext)) continue;
      try {
        const body=read(join(dir,entry.name),32000);
        if(!body) continue;
        const header=body.match(/^---\n([\s\S]*?)\n---\n/)?.[1]||'';
        const data=provider==='codex'?parse(body):{model:header.match(/^model:\s*([\w.-]+)\s*$/m)?.[1]};
        const name=String(data.name||entry.name.slice(0,-ext.length)).replaceAll('_',' ').slice(0,60);
        const instructions=String(data.developer_instructions||body.replace(/^---\n[\s\S]*?\n---\n/,''));
        const profile={name,provider,section:classify(name),instructions,custom:false,imported:true,skill:''};
        if(typeof data.model==='string' && data.model!=='inherit' && /^[\w][\w.-]*$/.test(data.model)) profile.model=data.model;
        profiles.push({...profile,id:'local-'+hash(provider+entry.name+body).slice(0,20)});
      } catch { /* An invalid agent file must not break unrelated tasks. */ }
    }
  }
  return populate(skills,builtin,profiles,roots,read,hash);
}
