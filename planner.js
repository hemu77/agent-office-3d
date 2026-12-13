import {describe,indexDocuments,cosine,fuse} from './rank.js';
const domains=[
  ['Backend',/\b(?:pull requests?|pr review|review (?:a |the |this )?pr)\b/i],
  ['Research',/\b(?:research|researcher|investigate|compare|comparison|literature|citations?|studies|survey|benchmark|evidence|analysis|analyze|interviews?|competitor[s]?|market size|pricing study|find sources|sources?|academic|paper|data science|dataset|statistics|search)\b/i],
  ['Frontend',/\b(?:front ?end|ui|ux|a11y|accessib\w*|visual\w*|figma|three\.?js|webgl|3d|render\w*|animations?|motion|art|videos?|graphics|html|css|react|vue|svelte|mobile|app screen|screen[s]?|layout|sidebar|keyboard|contrast|wireframes?|navigation|navbar|button[s]?|responsive|dashboard|onboarding|website|web page|pages?|interface[s]?|components?|forms?|browser|playwright|hyperframes|remotion|mvp|game|ios|android|tablet[s]?|modal|menu|typography|tailwind)\b/i],
  ['Backend',/\b(?:back ?end|api[s]?|graphql|rest|endpoints?|servers?|serverless|db|sql|databases?|storage|persist\w*|postgres\w*|mysql|sqlite|redis|mongo\w*|auth\w*|oauth\w*|log ?in|security|worker[s]?|queue[s]?|cloudflare|deploy\w*|docker|ci\/cd|schema|migration[s]?|webhook[s]?|middleware|retry|retries|caching|cache|tokens?|cli|integrat\w*|service[s]?|architecture|correctness|code|refactor\w*|pipeline[s]?|kubernetes)\b/i]
];
const split=/(?:\s+(?:and then|as well as|then|and|plus|also|with|but|instead)\s+|[\n,;]+|[.!?]\s+|\s+\+\s+)/i;
const normalize=s=>s.toLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();
const negative=/\b(?:without|exclude|excluding|except|skip|avoid|don['’]t|do not|no need for|not|no)\b.*$/i;
export function intents(prompt){
  const parts=[];
  for(const raw of prompt.split(split)){
    const text=normalize(raw).replace(negative,'').trim();
    if(!text)continue;
    const focus=text.split(/\b(?:using|via|for|against|based on|connected to|calling|powered by)\b/)[0];
    const hit=domains.find(([,re])=>re.test(focus))||domains.find(([,re])=>re.test(text));
    const section=hit?.[0]||(/\b(?:design|web)\b/.test(text)?'Frontend':'General');
    parts.push({section,text});
  }
  return parts.length?parts:[{section:'General',text:''}];
}
export function classifyTask(prompt){
  return intents(prompt).find(x=>x.section!=='General')?.section||'General';
}
export function capability(a){
  return describe({name:a.role||a.name,description:(a.description||a.instructions||'').split('Use compact prose')[0].trim().slice(0,650)});
}
export function candidates(agents,providers,skills){
  const available=new Set(skills.map(s=>s.id));
  return agents.filter(a=>providers[a.provider]?.ready&&(!a.imported||a.persona)&&(!a.skill||available.has(a.skill)));
}
function hasName(text,name){
  const n=normalize(name);
  if(n.length<3||/^(?:frontend|backend|research|general|design|writing|engineering|plan|review|search|code|validation|support|learn|testing)$/.test(n))return false;
  const tokenized=v=>v.replace(/three\.js/g,'threejs').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  if(!tokenized(n))return false;
  return (' '+tokenized(text)+' ').includes(' '+tokenized(n)+' ');
}
const core=a=>!a.custom&&!a.imported;
// A shared technology alone is insufficient evidence for a narrower specialty.
function fitsBrief(a,text){
  if(/\bdata visualizations?\b/.test(normalize(a.role||a.name))){
    return /\b(?:visuali[sz]\w*|charts?|graphs?|plots?|diagrams?|dashboards?|maps?|histograms?|heatmaps?|dataviz)\b/.test(text);
  }
  return true;
}
export function analyze(prompt,agents,skill,section,dense){
  const manual=section!=='Auto',parts=intents(prompt);
  const requested=parts.slice(0,12).map(p=>p.text).join(' ');
  const experts=agents.filter(a=>!core(a)&&(a.skill&&a.skill===skill||fitsBrief(a,requested)));
  const lookup=indexDocuments(experts.map(capability));
  const pick=[];
  const scores=new Map(),reasons=new Map();
  const targets=new Set();
  for(const part of parts.slice(0,12)){
    const text=part.text;
    const {bm25,overlap}=lookup(text);
    const query=dense?.queries.get(text);
    const sims=query?Float32Array.from(experts,a=>dense.cards.has(a.id)?cosine(query,dense.cards.get(a.id)):0):null;
    const fused=fuse(bm25,sims,dense?.fusion);
    const taskWords=new Set(text.match(/[\p{L}\p{N}]+/gu)||[]);
    const ranked=experts.map((a,i)=>{
      const vector=dense?.cards.get(a.id);
      const sim=sims?.[i]||0;
      const role=a.role||a.name;
      const explicit=(a.role&&hasName(text,a.name))||(a.persona&&!a.guide&&a.sourceName?.includes(':')&&hasName(text,a.sourceName));
      const exact=explicit||hasName(text,role);
      const eligible=(!manual||a.section===section);
      const namedTech=normalize(role).split(' ').some(w=>/^(react|nextjs|svelte|postgres|terraform|stripe|figma|cloudflare|supabase|playwright|google|game|spreadsheets?|excel|pdf|latex|ios|swiftui|canva|vercel|docker|remotion|hyperframes)$/.test(w)
        &&(taskWords.has(w)||(w==='spreadsheets'&&taskWords.has('spreadsheet'))));
      // A named child ("Cloudflare Workers") takes priority over its parent ("Cloudflare").
      const score=explicit?2.75:exact?2+Math.min(normalize(role).length,500)/1000:namedTech?1+fused[i]*.25:fused[i];
      const supported=overlap[i]>=2&&bm25[i]>=2.6;
      const strong=eligible&&(exact||namedTech||(query&&vector?
        (supported&&sim>=.34)||(sim>=.56&&overlap[i]>0)||(sim>=.68&&taskWords.size>=3):supported));
      return {a,score,strong,exact,namedTech};
    }).sort((l,r)=>r.score-l.score||Number(r.a.custom)-Number(l.a.custom));
    const exact=ranked.find(r=>r.exact&&r.strong);
    let room=manual?section:exact?.a.section||part.section;
    if(!manual&&room==='General'&&ranked[0]?.strong)room=ranked[0].a.section;
    if(room!=='General'||manual||exact||ranked[0]?.strong)targets.add(room);
    const best=ranked.find(r=>r.a.section===room&&r.strong);
    if(best){
      const previous=scores.get(best.a.id)||0;
      if(best.score>previous){
        scores.set(best.a.id,best.score);
        reasons.set(best.a.id,best.exact?'Named in brief':best.namedTech?'Technology match':query?'Semantic match':'Keyword match');
      }
    }
  }
  const pinned=experts.find(a=>skill&&a.skill===skill&&!a.guide&&(!manual||a.section===section));
  if(pinned){
    scores.set(pinned.id,3);reasons.set(pinned.id,'Selected skill');
    if(!manual)targets.add(pinned.section);
  }
  if(!targets.size)targets.add(manual?section:'General');
  const rooms=[...targets],primary=rooms[0];
  let suggestions=[];
  const second=dense?.second;
  if(second&&!manual&&!skill){
    const inRoom=experts.filter(a=>a.section===primary);
    const matches=second.ids.filter(id=>inRoom.some(a=>a.id===id));
    const explicit=inRoom.some(a=>scores.get(a.id)>=1);
    if(!explicit){
      // A weak first place should not automatically attach a specialist's instructions.
      for(const a of inRoom)scores.delete(a.id);
      if(second.clear&&matches.length&&matches[0]===second.ids[0]){
        scores.set(matches[0],1);
        reasons.set(matches[0],'Full brief and skill match');
      }else suggestions=matches.slice(0,3);
    }
  }
  const ranked=experts.filter(a=>scores.has(a.id)).sort((l,r)=>scores.get(r.id)-scores.get(l.id));
  const available=agents.filter(core);
  // Reserve one contributor per department before taking extra specialists.
  for(const room of rooms){
    const person=ranked.find(a=>a.section===room)||available.find(a=>a.section===room);
    if(person)pick.push(person);
  }
  const lead=pick[0];
  if(!lead)return {agents:[]};
  const reviewer=available.find(a=>a.section===primary&&a.provider!==lead.provider&&!pick.includes(a))
    || (rooms.length>1?available.find(a=>!pick.includes(a)&&a.section===primary):null);
  for(const a of ranked)if(!pick.includes(a)&&pick.length<5)pick.push(a);
  if(reviewer){pick.push(reviewer);reasons.set(reviewer.id,'Peer review')}
  else if(pick.length>1){
    const fallback=available.find(a=>targets.has(a.section)&&!pick.includes(a));
    if(fallback&&pick.length<6){pick.push(fallback);reasons.set(fallback.id,'Peer review')}
  }
  return {primary,rooms,agents:pick.map(a=>a.id),method:dense?.label||'BM25',suggestions,reasons:pick.map(a=>reasons.get(a.id)||'Department lead')};
}
