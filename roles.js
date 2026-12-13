import {discipline} from './shared.js';
import {join} from 'node:path';

const responsibilities={
 'codex-frontend':'Design the smallest end-to-end user journey. Specify layout, components, interaction states and a concrete accessibility check.',
 'claude-frontend':'Challenge usability with long content, interrupted input and narrow viewports. Give the precise control, failing state and proposed correction.',
 'codex-backend':'Own the API contract and durable state transitions. Include an explicit failure path, validation and recovery.',
 'claude-backend':'Look for a false pass in retries, persistence, stale requests or access checks. Show the smallest reproducer and fix.',
 'codex-research':'Build an evidence ledger. State the scope, inclusion rule, provenance, counterevidence and limits of each claim.',
 'claude-research':'Attempt to disprove the lead conclusion. Identify an alternative explanation and the specific evidence that would distinguish it.',
 'codex-general':'Break the brief into deliverables and acceptance checks. Assign each unresolved decision to a person and integrate the final answer.',
 'claude-general':'Review the proposed result against the user’s original words. Identify missing conditions and the highest impact unsupported claim.'
};
export function division(name,fallback){
  if(/brand-identity|build-dashboard|visualize-data|^sites$|^sites-|^.*-pet$|^pets$|^ideate$|^presentations$|slides$|^computer-use$/.test(name))return 'Frontend';
  if(/data-lake|opensearch|redshift|vectors|^check-skills|dependency-alert|^review-agent|^create-statusline/.test(name))return 'Backend';
  if(/kpi|sizing|metric-|report|business-|data-|validate-data|firecrawl|lead|filings|flights|prices|listings|fantasy|businesses|news-|seo-|sheets|job-postings/.test(name))return 'Research';
  if(/^(frontend-|chatgpt-apps|visualize$)/.test(name))return 'Frontend';
  if(/^(diagnosing-bugs|domain-modeling|powershell-|attack-path-|safe-refactor|verify-fix|validation$)/.test(name))return 'Backend';
  if(/visualization|canva|swiftui|ios-|shadcn|imagegen|prototype|style-sampling|cinetic|media-use|scrollytelling|diagram-layout/.test(name))return 'Frontend';
  if(/-skill$|notebook|data-|research|latex|spreadsheet|excel|pdf|learn|papers|investigat|deeptutor|docs|evidence/.test(name))return 'Research';
  if(/code|debug|security|vulnerability|finding|threat|risk|patch|merge|deployment|test|github|^gh-|worker|wrangler|backend|sql|cloud|supabase|git|stripe|sdk|api|backend|sandbox|durable|script/.test(name))return 'Backend';
  return fallback;
}
const names=s=>s.replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
function briefing(s){
  const header=s.body.replace(/^\uFEFF/,'').split(/^---[ \t]*$/m)[1]||'';
  const field=header.match(/^description:[ \t]*([^\n]*)(\n(?:[ \t]+[^\n]*\n?)*)?/m);
  const first=(field?.[1]||'').trim();
  const start=/^[>|][+\-\d]*$/.test(first)?'':first;
  const text=(start+' '+(field?.[2]||'')).trim().replace(/\s+/g,' ').replace(/^["']|["']$/g,'');
  return text.slice(0,600)||'Apply the installed '+s.name+' workflow to the brief.';
}
export function populate(skills,builtin,profiles,roots,read,hash){
  const groups=Object.groupBy(skills,s=>s.name.split(' · ')[0].toLowerCase());
  const staff=builtin.map(a=>({...a,instructions:responsibilities[a.id]+' '+discipline(a.section)}));
  const extras=[],guides=[];
  for(const [name,versions] of Object.entries(groups)){
    const s=versions[0],section=s.section;
    const a={name:names(name.split(':').at(-1)),id:'skill-'+hash(name).slice(0,20),section,sourceName:name,
      provider:s.providers[0],skill:s.id,variants:versions.map(v=>v.id),custom:false,imported:true,persona:true,
      instructions:briefing(s)+' '+discipline(section)};
    extras.push(a);
    // A plugin's supporting documentation isn't a roster of independently assignable skills.
    if(!roots.get(s.id)||name.includes(':'))continue;
    const refs=new Map();
    for(const [,title,path] of s.body.matchAll(/\[([^\]]+)\]\((references\/[a-z-]+\.md)(?:#[^)]+)?\)/gi)) {
      if(!refs.has(path))refs.set(path,title);
    }
    // Follow one level of links within the same references directory.
    for(const path of [...refs.keys()]){
      const text=read(join(roots.get(s.id),path));
      for(const [,label,file] of text.matchAll(/\[([^\]]+)\]\((?:\.\/|references\/)?([a-z-]+\.md)(?:#[^)]+)?\)/gi)){
        if(!refs.has('references/'+file))refs.set('references/'+file,label);
      }
    }
    for(const [path,label] of refs) {
      const content=read(join(roots.get(s.id),path));
      if(!content)continue;
      const title=label.replace(/\b\w/,c=>c.toUpperCase()).slice(0,90);
      const id='guide-'+hash(s.id+path+content).slice(0,20);
      const room=/\/(frontend|ui-|interface-|design-)/.test(path)?'Frontend':/\/(backend|engineering)/.test(path)?'Backend':section;
      guides.push({id,body:content,name:a.name+' / '+title,providers:[a.provider],section:room,identical:false,guide:true});
      extras.push({...a,id:'person-'+id,name:title.replace(/^Ui /,'UI '),section:room,sourceName:path,skill:s.id,guide:id,variants:[s.id],parent:a.id,parentName:a.name,
        instructions:'Own the '+title+' check within '+a.name+'. Apply the attached field guide and give a concrete acceptance test, counterexample and evidence gap. '+discipline(room)});
    }
  }
  for(const a of extras){
    if(a.parent) continue;
    const parent=extras.find(b=>!b.parent && b!==a && a.sourceName.startsWith(b.sourceName+'-') && !b.guide);
    if(parent){a.parent=parent.id;a.parentName=parent.name;a.section=parent.section}
  }
  for(const p of profiles) {
    if(/correctness|diff |pr mapper|test gap/.test(p.name))p.section='Backend';
    if(/investigator|curator/.test(p.name))p.section='Research';
    if(/builder/.test(p.name))p.section='Frontend';
  }
  return {skills:skills.sort((a,b)=>a.name.localeCompare(b.name)),guides,agents:[...staff,...profiles,...extras]};
}
