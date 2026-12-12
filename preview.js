import {Workflow} from './workflow.js';
import {builtin,discipline} from './shared.js';
import {demoProvider,simulate} from './sample.js';

// Explicit fictional roster. The static build has no discovery or native adapters.
const studios={
  Frontend:['Design Systems','Mobile UI','3D Interaction','Accessibility','Motion Design','Typography','Web Performance','Design Tools'],
  Backend:['Storage','Payments','Identity','Data Pipelines','Dev Tools','Cloud Services','Reliability','Platform APIs'],
  Research:['Search','Experiments','Data Science','Evidence','Market Research','Survey Methods','Data Quality','Knowledge Systems'],
  General:['Production','Operations','Publishing','Planning','Delivery','Communications','Support','Documentation']
};
const specialties=['Planning','Prototyping','Integration','Quality','Automation','Testing','Review','Training'];
function sampleCatalog(){
  const agents=builtin.map(a=>({...a,instructions:discipline(a.section)})),skills=[],guides=[];
  function add(name,section,parent,guide=false){
    const id='sample-'+agents.length,provider=agents.length%2?'claude':'codex';
    const instructions=(parent?'Own '+name+' for '+parent.name+'. ':'Coordinate the '+name+' team. ')+discipline(section);
    const skill={id:id+'-method',name,body:instructions,providers:[provider],section,identical:false,guide};
    (guide?guides:skills).push(skill);
    const a={id,name,section,provider,instructions,skill:guide?parent.skill:skill.id,persona:true,imported:true,custom:false};
    if(guide)a.guide=skill.id;
    if(parent)Object.assign(a,{parent:parent.id,parentName:parent.name});
    agents.push(a);
    return a;
  }
  const proof=add('Task Proof','General');
  for(const [name,section] of [['Goldfish · Readiness & drift','General'],['Frontend','Frontend'],['Interface Depth','Frontend'],['Design Handoff','Frontend'],['UI Polish','Frontend'],['Frontend Effects','Frontend'],['Backend Depth','Backend'],['Engineering','Backend'],['Writing','General']])add(name,section,proof,true);
  for(const [section,names] of Object.entries(studios))for(const name of names){
    const lead=add(name,section);
    for(const activity of specialties)add(name+' · '+activity,section,lead);
  }
  return {agents,skills,guides};
}
class Preview extends Workflow {
  constructor(){
    super({catalog:sampleCatalog(),providers:{codex:demoProvider(),claude:demoProvider()},demo:true,call:simulate});
  }
  issue(route){
    this.pending={token:crypto.randomUUID(),body:JSON.stringify(route)};
    return this.pending.token;
  }
  valid(route,token){return token===this.pending?.token&&this.pending.body===JSON.stringify(route)}
  // The shared workflow already tracks state in memory. Never persist visitor input.
  insertAgent(){}
  deleteAgent(){}
  insertTask(){}
  writeTask(){}
  post(path,body){
    if(path==='preview')return this.preview(body);
    if(path==='tasks')return this.create(body);
    if(path==='agents')return this.addAgent(body);
    const [resource,id,action]=path.split('/');
    if(resource==='agents'&&action==='remove')return this.removeAgent(id);
    if(resource==='tasks'&&['approve','answer','cancel','retry'].includes(action))return this.action(id,action,body);
    throw Error('Unknown action.');
  }
}
export function createPreview(){return new Preview()}
